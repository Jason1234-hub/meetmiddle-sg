-- Short-lived meetups for meetmiddle-sg.
-- Run this once in the Supabase SQL editor (or with `supabase db push`).
-- Start points are rounded to about 110 m by the app before they're stored,
-- and rows are deleted after 6 hours.

create table if not exists public.meetups (
  id             text primary key,
  host_name      text,
  host_lat       double precision not null,
  host_lng       double precision not null,
  guest_name     text,
  guest_lat      double precision,
  guest_lng      double precision,
  host_key_hash  text not null,
  guest_key_hash text,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null
);

create index if not exists meetups_expires_at_idx on public.meetups (expires_at);

-- Only the server (service role key) reads or writes this table. With RLS on
-- and no policies, the public anon key can't touch it.
alter table public.meetups enable row level security;

-- Some newer Supabase projects don't give the service role access to tables
-- made in the SQL editor. Without this line, saving a meetup fails.
grant all on table public.meetups to service_role;

-- Optional: delete expired rows every 15 minutes even when nobody uses the app.
-- Needs the pg_cron extension (Database > Extensions in Supabase).
-- select cron.schedule('purge-expired-meetups', '*/15 * * * *',
--   $$delete from public.meetups where expires_at < now()$$);
