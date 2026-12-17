-- Requires pg_cron, pg_net, vault and an independent gym_push_hook secret.
-- No data is sent until the user opts in on a device and enables a reminder.
create table public.gym_push_subscriptions (
 user_id uuid not null default auth.uid() references public.gym_profiles(user_id) on delete cascade,
 endpoint text not null check(length(endpoint) between 25 and 2048 and endpoint like 'https://%'),
 keys jsonb not null check(jsonb_typeof(keys)='object' and keys ?& array['p256dh','auth'] and length(keys::text)<512),
 created_at timestamptz not null default now(),
 primary key(user_id,endpoint)
);
alter table public.gym_push_subscriptions enable row level security;
revoke all on public.gym_push_subscriptions from public,anon,authenticated;
grant select,insert,update,delete on public.gym_push_subscriptions to authenticated;
create policy gym_owner on public.gym_push_subscriptions for all to authenticated
 using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

-- Run at both possible UTC hours. Exactly one run matches 08:00 in Amsterdam.
-- Only this cron command needs access to Vault. No privileged function in the Data API.
select cron.schedule('gym_daily','0 6,7 * * *',$job$
 with clock as (
   select (now() at time zone 'Europe/Amsterdam')::date as d,
     extract(isodow from now() at time zone 'Europe/Amsterdam')::integer-1 as n
   where extract(hour from now() at time zone 'Europe/Amsterdam')=8
 ), due as (
   select sub.endpoint,sub.keys,
     coalesce(opt.data->>'trainingReminder'='true' and week.data->>'pause'='false'
       and jsonb_typeof(week.data->'days'->c.n)='object'
       and not exists(select 1 from public.gym_sessions log where log.user_id=sub.user_id
         and log.data->>'day'=c.d::text and log.data->>'planned'='true' and log.data->>'end'<>'0'),false) as workout,
     coalesce(opt.data->>'weightReminder'='true' and opt.data->>'weighDay'=c.n::text
       and not exists(select 1 from public.gym_measurements m where m.user_id=sub.user_id and m.data->>'day'=c.d::text),false) as weigh,
     coalesce(opt.data->>'weekReminder'='true' and c.n=5
       and exists(select 1 from public.gym_weeks n where n.user_id=sub.user_id and n.id=(c.d-c.n+7)::text),false) as upcoming
   from public.gym_push_subscriptions sub cross join clock c
   join public.gym_settings opt on opt.user_id=sub.user_id and opt.id='me'
   left join public.gym_weeks week on week.user_id=sub.user_id and week.id=(c.d-c.n)::text
 )
 select net.http_post(
   url:='https://morwin-gym.vercel.app/api/reminders',
   headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||
     (select decrypted_secret from vault.decrypted_secrets where name='gym_push_hook')),
   body:=to_jsonb(due),timeout_milliseconds:=15000)
 from due where workout or weigh or upcoming;
$job$);
