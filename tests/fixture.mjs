import { PGlite } from '@electric-sql/pglite'
import fs from 'node:fs/promises'
export const user = '11111111-1111-4111-8111-111111111111',
  other = '22222222-2222-4222-8222-222222222222'
export async function fixture(legacy = false) {
  const db = await PGlite.create()
  await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key);insert into auth.users values('${user}'),('${other}');
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('fixture.uid')::uuid $$;
 grant usage on schema auth to authenticated;
 set fixture.uid='${user}';
 create table public.workspaces(user_id uuid primary key references auth.users(id),data jsonb not null,revision bigint not null default 1,updated_at timestamptz not null default now());
 create function public.agenda_workspace_revision() returns trigger language plpgsql set search_path='' as $$begin new.revision:=old.revision+1;new.updated_at:=now();return new;end$$;
 create trigger workspace_revision before update on public.workspaces for each row execute function public.agenda_workspace_revision();
 insert into public.workspaces(user_id,data) select id,'{"events":[],"calendars":[],"preferences":{"dark":false,"group":true},"tasks":[]}'::jsonb from auth.users;
 create schema cron;
 create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;`)
  for (const f of [
    '20261216221913_gym_core.sql',
    '20261218203500_gym_calendar.sql',
    ...(legacy ? [] : ['20261218211000_gym_sport_titles.sql']),
  ])
    await db.exec(await fs.readFile(new URL('../supabase/migrations/' + f, import.meta.url), 'utf8'))
  return db
}
