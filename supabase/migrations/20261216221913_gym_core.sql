-- Gym data belongs to the existing auth identity. A new generation fences off
-- devices returning from offline mode after a privacy reset.
create table public.gym_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  generation uuid not null default gen_random_uuid(),
  revision bigint not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);
create table public.gym_settings (
  user_id uuid not null default auth.uid() references public.gym_profiles(user_id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text) < 500000),
  updated_at timestamptz not null default now(),
  primary key(user_id,id)
);
create table public.gym_templates (
  user_id uuid not null default auth.uid() references public.gym_profiles(user_id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text) < 500000),
  updated_at timestamptz not null default now(),
  primary key(user_id,id)
);
create table public.gym_weeks (
  user_id uuid not null default auth.uid() references public.gym_profiles(user_id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text) < 500000),
  updated_at timestamptz not null default now(),
  primary key(user_id,id), check (jsonb_array_length(data->'days')=7)
);
create table public.gym_sessions (
  user_id uuid not null default auth.uid() references public.gym_profiles(user_id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text) < 500000),
  updated_at timestamptz not null default now(),
  primary key(user_id,id)
);
create table public.gym_measurements (
  user_id uuid not null default auth.uid() references public.gym_profiles(user_id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text) < 500000),
  updated_at timestamptz not null default now(),
  primary key(user_id,id), check ((data->>'kg')::numeric between 1 and 700)
);
create table public.gym_goals (
  user_id uuid not null default auth.uid() references public.gym_profiles(user_id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text) < 500000),
  updated_at timestamptz not null default now(),
  primary key(user_id,id)
);
create table public.gym_exercises (
  user_id uuid not null default auth.uid() references public.gym_profiles(user_id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text) < 500000),
  updated_at timestamptz not null default now(),
  primary key(user_id,id)
);
create table public.gym_decisions (
  user_id uuid not null default auth.uid() references public.gym_profiles(user_id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text) < 500000),
  updated_at timestamptz not null default now(),
  primary key(user_id,id)
);
-- Rebuild the set index in the same transaction as its session snapshot.
create table public.gym_workout_sets (
  user_id uuid not null default auth.uid(),
  session_id text not null,
  exercise_id text not null,
  slot integer not null check (slot >= 0),
  ordinal integer not null check (ordinal > 0),
  kg numeric not null check (kg between 0 and 1500),
  reps integer not null check (reps between 0 and 999),
  performed_at timestamptz not null,
  primary key(user_id,session_id,slot,ordinal),
  foreign key(user_id,session_id) references public.gym_sessions(user_id,id) on delete cascade
);
create index gym_sets_by_exercise on public.gym_workout_sets(user_id,exercise_id,performed_at);
do $$
declare t text;
begin
  foreach t in array array['gym_profiles','gym_settings','gym_templates','gym_weeks','gym_sessions','gym_measurements','gym_goals','gym_exercises','gym_decisions','gym_workout_sets'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('create policy gym_owner on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',t);
  end loop;
end $$;

create function public.gym_snapshot() returns jsonb language plpgsql security invoker set search_path='' as $$
declare p public.gym_profiles;
begin
  insert into public.gym_profiles default values on conflict do nothing;
  select * into strict p from public.gym_profiles where user_id=auth.uid() for share;
  return jsonb_build_object('generation',p.generation,'revision',p.revision,'data',jsonb_build_object(
    'settings',coalesce((select jsonb_object_agg(id,data) from public.gym_settings where user_id=p.user_id),'{}'),
    'templates',coalesce((select jsonb_object_agg(id,data) from public.gym_templates where user_id=p.user_id),'{}'),
    'weeks',coalesce((select jsonb_object_agg(id,data) from public.gym_weeks where user_id=p.user_id),'{}'),
    'sessions',coalesce((select jsonb_object_agg(id,data) from public.gym_sessions where user_id=p.user_id),'{}'),
    'measurements',coalesce((select jsonb_object_agg(id,data) from public.gym_measurements where user_id=p.user_id),'{}'),
    'goals',coalesce((select jsonb_object_agg(id,data) from public.gym_goals where user_id=p.user_id),'{}'),
    'exercises',coalesce((select jsonb_object_agg(id,data) from public.gym_exercises where user_id=p.user_id),'{}'),
    'decisions',coalesce((select jsonb_object_agg(id,data) from public.gym_decisions where user_id=p.user_id),'{}')
  ));
end $$;

create function public.gym_commit(expected_generation uuid, expected_revision bigint, changes jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare u uuid := auth.uid(); section text; item record;
begin
  update public.gym_profiles set revision=revision+1,updated_at=now()
    where user_id=u and generation=expected_generation and revision=expected_revision;
  if not found then return false; end if;
  foreach section in array array['settings','templates','weeks','sessions','measurements','goals','exercises','decisions'] loop
    for item in select key,value from jsonb_each(changes->section) loop
      if item.value='null'::jsonb then
        execute format('delete from public.%I where user_id=$1 and id=$2','gym_'||section) using u,item.key;
      else
        execute format('insert into public.%I(user_id,id,data) values ($1,$2,$3)
          on conflict (user_id,id) do update set data=excluded.data,updated_at=now()','gym_'||section)
          using u,item.key,item.value;
        if section='sessions' then
          delete from public.gym_workout_sets where user_id=u and session_id=item.key;
          insert into public.gym_workout_sets(user_id,session_id,exercise_id,slot,ordinal,kg,reps,performed_at)
            select u,item.key,ex->>'id',idx-1,num,(s->>'kg')::numeric,(s->>'reps')::integer,
              to_timestamp((s->>'time')::double precision / 1000)
            from jsonb_array_elements(item.value->'items') with ordinality as e(ex,idx),
                 jsonb_array_elements(ex->'done') with ordinality as sets(s,num);
        end if;
      end if;
    end loop;
  end loop;
  return true;
end $$;
revoke all on function public.gym_snapshot(), public.gym_commit(uuid,bigint,jsonb) from public,anon;
grant execute on function public.gym_snapshot(), public.gym_commit(uuid,bigint,jsonb) to authenticated;
