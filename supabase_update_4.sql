-- Run once in SQL Editor: adds "last seen" tracking.
create table if not exists last_seen (
  username text primary key check (username in ('lion', 'cat')),
  last_active timestamptz not null default now()
);

alter table last_seen enable row level security;
drop policy if exists "read last_seen" on last_seen;
create policy "read last_seen" on last_seen for select to anon using (true);
drop policy if exists "upsert last_seen" on last_seen;
create policy "upsert last_seen" on last_seen for insert to anon with check (true);
drop policy if exists "update last_seen" on last_seen;
create policy "update last_seen" on last_seen for update to anon using (true);

alter publication supabase_realtime add table last_seen;
