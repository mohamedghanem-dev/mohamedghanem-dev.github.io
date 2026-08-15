-- Run this whole file once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run

create extension if not exists pgcrypto with schema extensions;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  password_hash text not null
);

-- Replace 'CHANGE_ME_1' and 'CHANGE_ME_2' with real passwords before running.
insert into users (username, password_hash) values
  ('lion', extensions.crypt('CHANGE_ME_1', extensions.gen_salt('bf'))),
  ('cat',  extensions.crypt('CHANGE_ME_2', extensions.gen_salt('bf')))
on conflict (username) do nothing;

create or replace function login(p_username text, p_password text)
returns table(username text)
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  return query
    select u.username from users u
    where u.username = p_username
      and u.password_hash = extensions.crypt(p_password, u.password_hash);
end;
$$;

alter table users enable row level security;
revoke all on users from anon, authenticated;
grant execute on function login(text, text) to anon;

create table if not exists messages (
  id bigint generated always as identity primary key,
  sender text not null check (sender in ('lion', 'cat')),
  content text not null,
  created_at timestamptz not null default now()
);

alter table messages enable row level security;

create policy "read messages" on messages for select to anon using (true);
create policy "send messages" on messages for insert to anon with check (true);

alter publication supabase_realtime add table messages;

create table if not exists push_subscriptions (
  username text primary key check (username in ('lion', 'cat')),
  subscription jsonb not null,
  updated_at timestamptz not null default now()
);

alter table push_subscriptions enable row level security;
create policy "upsert own subscription" on push_subscriptions for all to anon using (true) with check (true);
