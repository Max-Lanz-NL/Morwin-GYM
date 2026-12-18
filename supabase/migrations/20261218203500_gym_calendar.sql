-- One owner, one transaction. No Gym payload is stored in the workspace.
create schema gym_internal;
revoke all on schema gym_internal from public, anon, authenticated;
create table gym_internal.blocks (
  user_id uuid not null references public.gym_profiles(user_id) on delete cascade,
  day date not null, event jsonb not null,
  primary key(user_id,day), check(event->>'title'='Gym')
);
alter table gym_internal.blocks enable row level security;
revoke all on gym_internal.blocks from public,anon,authenticated;

create function gym_internal.m(v text) returns integer language sql immutable strict set search_path='' as $$
  select case when v ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    then left(v,2)::int*60 + right(v,2)::int else null end
$$;
create function gym_internal.hm(m integer) returns text language sql immutable strict set search_path='' as $$
  select lpad((m/60)::text,2,'0')||':'||lpad((m%60)::text,2,'0')
$$;
create function gym_internal.length_of(p jsonb) returns int language sql immutable set search_path='' as $$
  select coalesce(nullif((p->>'minutes')::int,0),nullif((p->>'estimate')::int,0),
    (select ceil((180+sum((x->>'sets')::int*45+((x->>'sets')::int-1)*(x->>'rest')::int)
                  +75*(count(*)-1))/60.0)::int from jsonb_array_elements(p->'items') x))
$$;

-- Test the old start first. Scan the merged busy intervals only if a change is needed.
create function gym_internal.free_slot(busy jsonb, d date, lo int, hi int, size int, prior int)
returns int language plpgsql stable set search_path='' as $$
declare b record; candidate int:=lo; preserve boolean:=prior>=lo and prior+size<=hi;
begin
  if lo is null or hi is null or size is null or size<=0 or lo<0 or hi>1439 then return null; end if;
  for b in select gym_internal.m(e->>'start') a,gym_internal.m(e->>'end') z
    from jsonb_array_elements(busy) e where e->>'day'=d::text order by 1
  loop
    if b.a is null or b.z is null or b.z<=b.a then return null; end if;
    if prior<b.z and prior+size>b.a then preserve:=false; end if;
    if candidate<b.z and candidate+size>b.a then candidate:=b.z; end if;
  end loop;
  if preserve then return prior; end if;
  if candidate+size<=hi then return candidate; end if;
  return null;
end $$;

create function gym_internal.plan(u uuid, moment timestamptz)
returns jsonb language plpgsql set search_path='' set timezone='Europe/Amsterdam' as $$
declare
  today date:=moment::date; mon date:=date_trunc('week',moment)::date;
  cur int:=extract(hour from moment)::int*60+extract(minute from moment)::int;
  cfg jsonb; ws jsonb; before_ws jsonb; rev bigint; wk date; template jsonb; changed int;
  r record; d date; pref jsonb; lo int; hi int; size int; overhead int; old_start int; chosen int;
  original jsonb; actual jsonb; booked jsonb; eid text; busy jsonb; notes jsonb:='{}'; msg text;
  automatic boolean; last_school int; cal text:='morwin-gym'; delta int;
begin
  perform 1 from public.gym_profiles where user_id=u for update;
  if not found then raise exception 'Missing profile'; end if;
  select data into cfg from public.gym_settings where user_id=u and id='me';
  if not coalesce(cfg @> '{"calendar":true}',false) then return jsonb_build_object('lines',notes); end if;
  automatic:=cfg @> '{"auto":true}' and not (cfg @> '{"sync":false}');
  select data,revision into ws,rev from public.workspaces where user_id=u for update;
  if ws is null or jsonb_typeof(ws->'events') is distinct from 'array' or
     jsonb_typeof(ws->'calendars') is distinct from 'array' then raise exception 'No Calendar workspace'; end if;
  before_ws:=ws;
  overhead:=coalesce((cfg->>'there')::int,5)+coalesce((cfg->>'before')::int,5)
           +coalesce((cfg->>'after')::int,5)+coalesce((cfg->>'back')::int,5);
  if overhead not between 0 and 720 then raise exception 'Invalid overhead'; end if;
  if automatic then
    -- Fill new weeks even during a long offline period. Existing exceptions always win.
    -- The client applies its deterministic exercise rotation to seed weeks on reconnect.
    select jsonb_agg(t.data order by idx) into template from generate_series(0,6) idx
      left join public.gym_templates t on t.user_id=u and t.id=idx::text;
    insert into public.gym_weeks(user_id,id,data)
      select u,k::text,jsonb_build_object('days',template,'pause',false,'seed',true)
      from (values(mon),(mon+7)) v(k) on conflict do nothing;
    get diagnostics changed=row_count;
    if changed>0 then update public.gym_profiles set revision=revision+1,updated_at=now() where user_id=u; end if;
  end if;
  -- Include explicitly saved future weeks, and orphan links after week deletion.
  for r in
    with plans as (
      select w.id::date+idx as dt, case when w.data @> '{"pause":true}' then null
          else nullif(w.data->'days'->idx,'null') end as p
        from public.gym_weeks w cross join generate_series(0,6) idx
        where w.user_id=u and w.id>=mon::text and w.id ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    ), links as (select day,event from gym_internal.blocks where user_id=u and day>=today)
    select coalesce(dt,day) as dt,p,event from plans full join links on day=dt
      where coalesce(dt,day)>=today and (p is not null or event is not null) order by 1
  loop
    d:=r.dt; original:=r.event; chosen:=null; booked:=null; old_start:=null; msg:=null;
    eid:=original->>'id';
    select e into actual from jsonb_array_elements(ws->'events') e where e->>'id'=eid limit 1;
    if actual is not null and (actual<>original or
      (select count(*) from jsonb_array_elements(ws->'events') e where e->>'id'=eid)>1) then
      notes:=notes||jsonb_build_object(d::text,'Afspraak aangepast in Calendar · controleer zelf'); continue;
    end if;
    -- The old, explicitly confirmed manual flow owns its own time and is never moved.
    if actual is null then
      select e into actual from jsonb_array_elements(ws->'events') e
        where e->>'calendar'=cal and e->>'id'='morwin-gym-'||d::text limit 1;
      if actual is not null then
        notes:=notes||jsonb_build_object(d::text,'In agenda · handmatig · '||(actual->>'start')||'–'||(actual->>'end')); continue;
      end if;
    end if;
    old_start:=gym_internal.m(actual->>'start');
    if not automatic or (d=today and old_start<=cur) then
      if actual is not null then notes:=notes||jsonb_build_object(d::text,'In agenda · '||(actual->>'start')||'–'||(actual->>'end')); end if;
      continue;
    end if;
    busy:=ws->'events';
    if actual is not null then
      select coalesce(jsonb_agg(e order by pos),'[]') into busy
        from jsonb_array_elements(busy) with ordinality as a(e,pos) where e<>original;
    end if;
    if r.p is not null and jsonb_array_length(r.p->'items')>0 then
      pref:=cfg->'windows'->((extract(isodow from d)::int-1)::text);
      lo:=gym_internal.m(coalesce(pref->>'from',cfg->>'from','16:00'));
      hi:=gym_internal.m(coalesce(pref->>'until',cfg->>'until','22:00'));
      if lo is null or hi is null or lo>=hi then
        notes:=notes||jsonb_build_object(d::text,'Controleer je tijdvenster'); continue;
      end if;
      if pref @> '{"school":true}' then
        select max(gym_internal.m(e->>'end')) into last_school from jsonb_array_elements(busy) e
          where e->>'day'=d::text and e->>'calendar'='school';
        lo:=greatest(lo,last_school);
      end if;
      if d=today then lo:=greatest(lo,cur+1); end if;
      -- Calendar represents local wall time. Avoid ambiguous and skipped hours on DST Sundays.
      delta:=extract(epoch from ((d+1)::timestamptz-d::timestamptz))::int;
      if delta<>86400 then
        busy:=busy||jsonb_build_object('day',d,'start','02:00','end','03:00');
      end if;
      size:=gym_internal.length_of(r.p)+overhead;
      if size is null or size<=0 then raise exception 'Invalid duration'; end if;
      chosen:=gym_internal.free_slot(busy,d,lo,hi,size,old_start);
      if chosen is null then msg:='Geen geschikt tijdstip gevonden · '||size||' min nodig';
      else
        booked:=jsonb_build_object('id',coalesce(eid,'mg-auto-'||gen_random_uuid()::text),
          'day',d,'calendar',cal,'title','Gym','start',gym_internal.hm(chosen),'end',gym_internal.hm(chosen+size));
        msg:='In agenda · '||(booked->>'start')||'–'||(booked->>'end');
      end if;
    end if;
    if msg is not null then notes:=notes||jsonb_build_object(d::text,msg); end if;
    if booked is distinct from actual then
      if booked is not null then
        if not exists(select 1 from jsonb_array_elements(ws->'calendars') c where c->>'id'=cal) then
          ws:=jsonb_set(ws,'{calendars}',(ws->'calendars')||jsonb_build_object(
            'id',cal,'title','Gym','icon','sport','color','#dc2626','background','#fee2e2','visible',true));
        end if;
        -- Recreate the list without the exact old copy. The synthetic DST interval is never persisted.
        select coalesce(jsonb_agg(e order by pos),'[]')||booked into busy
          from jsonb_array_elements(ws->'events') with ordinality as a(e,pos) where e is distinct from original;
        insert into gym_internal.blocks values(u,d,booked)
          on conflict (user_id,day) do update set event=excluded.event;
      else
        delete from gym_internal.blocks where user_id=u and day=d;
        select coalesce(jsonb_agg(e order by pos),'[]') into busy
          from jsonb_array_elements(ws->'events') with ordinality as a(e,pos) where e is distinct from original;
      end if;
      ws:=jsonb_set(ws,'{events}',busy);
    end if;
  end loop;
  if ws<>before_ws then
    update public.workspaces set data=ws where user_id=u and revision=rev;
    if not found then raise exception 'Calendar changed' using errcode='40001'; end if;
  end if;
  return jsonb_build_object('lines',notes,'syncedAt',moment);
end $$;

-- The only public entry point has no user parameter. The elevated bridge is outside the API schema.
create function gym_internal.mine() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Login required' using errcode='42501'; end if;
  return gym_internal.plan(auth.uid(),clock_timestamp());
end $$;
create function public.gym_calendar_sync() returns jsonb language sql security invoker set search_path='' as $$
  select gym_internal.mine()
$$;

create function gym_internal.tick() returns void language plpgsql set search_path='' as $$
declare person uuid;
begin
  for person in select user_id from public.gym_settings where id='me' and data @> '{"calendar":true,"auto":true}'
    and not (data @> '{"sync":false}') order by user_id
  loop
    begin
      perform gym_internal.plan(person,clock_timestamp());
    exception when others then
      raise warning 'Gym sync failed, retry next tick: %',sqlstate;
    end;
  end loop;
end $$;
revoke all on all functions in schema gym_internal from public,anon,authenticated;
grant usage on schema gym_internal to authenticated;
grant execute on function gym_internal.mine() to authenticated;
revoke all on function public.gym_calendar_sync() from public,anon;
grant execute on function public.gym_calendar_sync() to authenticated;

-- pg_cron is already enabled on the existing Agenda project.
select cron.schedule('morwin-gym-calendar','* * * * *','select gym_internal.tick()');
