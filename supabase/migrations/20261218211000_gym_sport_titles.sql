-- Retain the private registry and its owner checks. Title disclosure is opt-in per Gym profile.
alter table gym_internal.blocks
  drop constraint blocks_event_check,
  add constraint blocks_event_title check (
    jsonb_typeof(event->'title') is not distinct from 'string' and length(btrim(event->>'title'))>0
  );

create or replace function gym_internal.plan(u uuid, moment timestamptz)
returns jsonb language plpgsql set search_path='' set timezone='Europe/Amsterdam' as $$
declare
  today date:=moment::date; mon date:=date_trunc('week',moment)::date;
  cur int:=extract(hour from moment)::int*60+extract(minute from moment)::int;
  cfg jsonb; ws jsonb; before_ws jsonb; rev bigint; wk date; template jsonb; changed int;
  r record; d date; pref jsonb; lo int; hi int; size int; overhead int; old_start int; chosen int;
  original jsonb; actual jsonb; booked jsonb; eid text; busy jsonb; notes jsonb:='{}'; msg text;
  automatic boolean; last_school int; cal text:='sport'; delta int;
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
        where e->>'calendar' in ('morwin-gym','sport') and e->>'id'='morwin-gym-'||d::text limit 1;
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
          'day',d,'calendar',cal,'title',case when cfg->>'calendarTitle'='training' and jsonb_typeof(r.p->'name')='string'
            then coalesce(nullif(btrim(r.p->>'name'),''),'Gym') else 'Gym' end,
          'start',gym_internal.hm(chosen),'end',gym_internal.hm(chosen+size));
        msg:='In agenda · '||(booked->>'start')||'–'||(booked->>'end');
      end if;
    end if;
    if msg is not null then notes:=notes||jsonb_build_object(d::text,msg); end if;
    if booked is distinct from actual then
      if booked is not null then
        if not exists(select 1 from jsonb_array_elements(ws->'calendars') c where c->>'id'=cal) then
          ws:=jsonb_set(ws,'{calendars}',(ws->'calendars')||jsonb_build_object(
            'id',cal,'title','Sport','color','#3e9d22','background','#e6f8df','visible',true));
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
