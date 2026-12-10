-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Plane chat v2: WhatsApp-style message features.

-- ---------- messages: delete-for-everyone, view limits, reactions ----------
alter table messages add column if not exists deleted_for_everyone boolean not null default false;
alter table messages add column if not exists deleted_at timestamptz;
alter table messages add column if not exists view_limit integer;
alter table messages add column if not exists views integer not null default 0;
alter table messages add column if not exists reactions jsonb not null default '{}'::jsonb;

-- ---------- profiles (profile pictures) ----------
create table if not exists profiles (
  username text primary key check (username in ('lion', 'cat')),
  avatar_url text,
  updated_at timestamptz not null default now()
);

alter table profiles enable row level security;

drop policy if exists "read profiles" on profiles;
create policy "read profiles" on profiles for select to authenticated using (true);

drop policy if exists "upsert own profile" on profiles;
create policy "upsert own profile" on profiles for insert to authenticated
  with check (username = split_part(auth.jwt() ->> 'email', '@', 1));

drop policy if exists "update own profile" on profiles;
create policy "update own profile" on profiles for update to authenticated
  using (username = split_part(auth.jwt() ->> 'email', '@', 1))
  with check (username = split_part(auth.jwt() ->> 'email', '@', 1));

-- ---------- message permissions for signed-in users ----------
drop policy if exists "authenticated read messages" on messages;
create policy "authenticated read messages" on messages for select to authenticated using (true);

drop policy if exists "authenticated send messages" on messages;
create policy "authenticated send messages" on messages for insert to authenticated with check (true);

-- both of you may edit/delete the other's messages, as decided on Dec 6
drop policy if exists "authenticated update messages" on messages;
create policy "authenticated update messages" on messages for update to authenticated using (true) with check (true);

drop policy if exists "authenticated delete messages" on messages;
create policy "authenticated delete messages" on messages for delete to authenticated using (true);

alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table profiles;

-- ---------- storage: photos and avatars ----------
insert into storage.buckets (id, name, public)
values ('chat-images', 'chat-images', true)
on conflict (id) do update set public = true;

drop policy if exists "public read chat images" on storage.objects;
create policy "public read chat images" on storage.objects
  for select using (bucket_id = 'chat-images');

drop policy if exists "anon upload chat images" on storage.objects;
drop policy if exists "authenticated upload chat images" on storage.objects;
create policy "authenticated upload chat images" on storage.objects
  for insert to authenticated with check (bucket_id = 'chat-images');

drop policy if exists "authenticated update chat images" on storage.objects;
create policy "authenticated update chat images" on storage.objects
  for update to authenticated using (bucket_id = 'chat-images') with check (bucket_id = 'chat-images');

drop policy if exists "authenticated delete chat images" on storage.objects;
create policy "authenticated delete chat images" on storage.objects
  for delete to authenticated using (bucket_id = 'chat-images');

-- ---------- view-limited photos ----------
-- Counts an open server-side so the limit can't be reset from the client, and
-- only hands back the URL while opens are left.
create or replace function open_limited_photo(p_id bigint)
returns table (allowed boolean, remaining integer, image_url text)
language plpgsql
security definer
set search_path = public
as $$
declare
  m messages;
begin
  select * into m from messages where id = p_id;
  if not found or m.deleted_for_everyone then
    return query select false, 0, null::text;
    return;
  end if;

  if m.view_limit is null then
    return query select true, null::integer, m.image_url;
    return;
  end if;

  if m.views >= m.view_limit then
    return query select false, 0, m.image_url;
    return;
  end if;

  update messages set views = m.views + 1 where id = p_id;
  return query select true, greatest(m.view_limit - m.views - 1, 0), m.image_url;
end;
$$;

revoke all on function open_limited_photo(bigint) from anon;
grant execute on function open_limited_photo(bigint) to authenticated;

-- ---------- stickers ----------
alter table messages add column if not exists sticker_url text;

create table if not exists stickers (
  id bigint generated always as identity primary key,
  owner text not null check (owner in ('lion', 'cat')),
  url text not null,
  created_at timestamptz not null default now()
);

create index if not exists stickers_owner_idx on stickers (owner, created_at desc);

alter table stickers enable row level security;

drop policy if exists "read stickers" on stickers;
create policy "read stickers" on stickers for select to authenticated using (true);

drop policy if exists "add own stickers" on stickers;
create policy "add own stickers" on stickers for insert to authenticated
  with check (owner = split_part(auth.jwt() ->> 'email', '@', 1));

drop policy if exists "remove own stickers" on stickers;
create policy "remove own stickers" on stickers for delete to authenticated
  using (owner = split_part(auth.jwt() ->> 'email', '@', 1));

alter publication supabase_realtime add table stickers;

-- ---------- stars and pins (per account, synced) ----------
alter table messages add column if not exists starred_by text[] not null default '{}';
alter table messages add column if not exists pinned_by text[] not null default '{}';

-- ---------- per-contact notes ----------
create table if not exists contact_notes (
  owner text not null check (owner in ('lion', 'cat')),
  contact text not null check (contact in ('lion', 'cat')),
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (owner, contact)
);

alter table contact_notes enable row level security;

drop policy if exists "read own notes" on contact_notes;
create policy "read own notes" on contact_notes for select to authenticated
  using (owner = split_part(auth.jwt() ->> 'email', '@', 1));

drop policy if exists "add own notes" on contact_notes;
create policy "add own notes" on contact_notes for insert to authenticated
  with check (owner = split_part(auth.jwt() ->> 'email', '@', 1));

drop policy if exists "update own notes" on contact_notes;
create policy "update own notes" on contact_notes for update to authenticated
  using (owner = split_part(auth.jwt() ->> 'email', '@', 1))
  with check (owner = split_part(auth.jwt() ->> 'email', '@', 1));

alter publication supabase_realtime add table contact_notes;

-- ---------- shared story card per conversation ----------
create table if not exists story_fields (
  id bigint generated always as identity primary key,
  conversation text not null,
  label text not null,
  value text not null default '',
  created_by text not null check (created_by in ('lion', 'cat')),
  position integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists story_notes (
  id bigint generated always as identity primary key,
  conversation text not null,
  body text not null,
  author text not null check (author in ('lion', 'cat')),
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create index if not exists story_fields_conv_idx on story_fields (conversation, position);
create index if not exists story_notes_conv_idx on story_notes (conversation, created_at);

alter table story_fields enable row level security;
alter table story_notes enable row level security;

drop policy if exists "read story fields" on story_fields;
create policy "read story fields" on story_fields for select to authenticated using (true);
drop policy if exists "add story fields" on story_fields;
create policy "add story fields" on story_fields for insert to authenticated with check (true);
drop policy if exists "edit story fields" on story_fields;
create policy "edit story fields" on story_fields for update to authenticated using (true) with check (true);
drop policy if exists "remove story fields" on story_fields;
create policy "remove story fields" on story_fields for delete to authenticated using (true);

drop policy if exists "read story notes" on story_notes;
create policy "read story notes" on story_notes for select to authenticated using (true);
drop policy if exists "add story notes" on story_notes;
create policy "add story notes" on story_notes for insert to authenticated with check (true);
drop policy if exists "edit own story notes" on story_notes;
create policy "edit own story notes" on story_notes for update to authenticated
  using (author = split_part(auth.jwt() ->> 'email', '@', 1))
  with check (author = split_part(auth.jwt() ->> 'email', '@', 1));
drop policy if exists "remove own story notes" on story_notes;
create policy "remove own story notes" on story_notes for delete to authenticated
  using (author = split_part(auth.jwt() ->> 'email', '@', 1));

alter publication supabase_realtime add table story_fields;
alter publication supabase_realtime add table story_notes;

-- ---------- names shown on the shared card ----------
create table if not exists story_names (
  conversation text not null,
  owner text not null check (owner in ('lion', 'cat')),
  name text not null,
  updated_at timestamptz not null default now(),
  primary key (conversation, owner)
);

alter table story_names enable row level security;

drop policy if exists "read story names" on story_names;
create policy "read story names" on story_names for select to authenticated using (true);
drop policy if exists "add story names" on story_names;
create policy "add story names" on story_names for insert to authenticated with check (true);
drop policy if exists "edit story names" on story_names;
create policy "edit story names" on story_names for update to authenticated using (true) with check (true);

alter publication supabase_realtime add table story_names;
