begin;
select set_config('gym.a',(select id::text from auth.users order by id limit 1),true) is not null;
select set_config('gym.b',(select id::text from auth.users order by id offset 1 limit 1),true) is not null;
set local role authenticated;
do $$
declare s jsonb; rev bigint; gen uuid; change jsonb := '{"sessions":{"check-id":{"items":[{"id":"squat","done":[{"kg":10,"reps":8,"time":1800000000000}]}]}}}';
begin
perform set_config('request.jwt.claim.sub',current_setting('gym.a'),true);
s:=public.gym_snapshot(); rev:=(s->>'revision')::bigint; gen:=(s->>'generation')::uuid;
if not public.gym_commit(gen,rev,change) or public.gym_commit(gen,rev,change) then raise exception 'revision';end if;
if (select count(*) from public.gym_workout_sets where session_id='check-id')<>1 then raise exception 'double';end if;
perform set_config('request.jwt.claim.sub',current_setting('gym.b'),true);
if exists(select from public.gym_sessions where id='check-id') or exists(select from public.gym_workout_sets where session_id='check-id') then raise exception 'read leak';end if;
begin
insert into public.gym_goals(user_id,id,data) values(current_setting('gym.a')::uuid,'x','{}');
raise exception 'write leak';
exception when insufficient_privilege then null;
end;
end $$;
select 'OK' as isolation_and_replay, (select count(*) from pg_tables where schemaname='public' and tablename like 'gym\_%' and rowsecurity) as secured, (select count(*) from public.workspaces where jsonb_typeof(data->'events')='array') as readable;
rollback;
