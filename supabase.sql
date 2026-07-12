-- Run this whole file once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run

-- 1. Needed for password hashing
create extension if not exists pgcrypto;

-- 2. Users table (just the two accounts)
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  password_hash text not null
);

-- Replace 'CHANGE_ME_1' and 'CHANGE_ME_2' with real passwords before running.
insert into users (username, password_hash) values
  ('lion', crypt('CHANGE_ME_1', gen_salt('bf'))),
  ('cat',  crypt('CHANGE_ME_2', gen_salt('bf')))
on conflict (username) do nothing;

-- 3. Login function: checks username + password, returns the username if correct.
-- SECURITY DEFINER lets it read the users table even though RLS below locks that table down.
create or replace function login(p_username text, p_password text)
returns table(username text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
    select u.username from users u
    where u.username = p_username
      and u.password_hash = crypt(p_password, u.password_hash);
end;
$$;

-- Lock the users table itself: nobody can read it directly, only via login().
alter table users enable row level security;
revoke all on users from anon, authenticated;
grant execute on function login(text, text) to anon;

-- 4. Messages table
create table if not exists messages (
  id bigint generated always as identity primary key,
  sender text not null check (sender in ('lion', 'cat')),
  content text not null,
  created_at timestamptz not null default now()
);

alter table messages enable row level security;

-- Note: the anon key ships inside the built app and is visible to anyone who
-- inspects it, so these policies don't provide real per-person security -
-- they only stop random strangers who never loaded the app. The actual
-- gate is the login screen. That's an acceptable tradeoff for a small
-- personal app between two people, but don't reuse this pattern for
-- anything sensitive.
create policy "read messages" on messages for select to anon using (true);
create policy "send messages" on messages for insert to anon with check (true);

-- Needed for realtime INSERT events to broadcast
alter publication supabase_realtime add table messages;

-- 5. Push subscriptions (only used if you set up real push notifications later)
create table if not exists push_subscriptions (
  username text primary key check (username in ('lion', 'cat')),
  subscription jsonb not null,
  updated_at timestamptz not null default now()
);

alter table push_subscriptions enable row level security;
create policy "upsert own subscription" on push_subscriptions for all to anon using (true) with check (true);
