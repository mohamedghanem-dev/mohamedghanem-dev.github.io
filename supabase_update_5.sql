-- Run once in SQL Editor.

-- 1. Let a reply link back to the exact original message (for tap-to-jump).
alter table messages add column if not exists reply_to_id bigint references messages(id) on delete set null;

-- 2. Column to hold an image's public URL.
alter table messages add column if not exists image_url text;

-- 3. Storage bucket for chat photos (public read, so both of you can view without extra auth).
insert into storage.buckets (id, name, public)
values ('chat-images', 'chat-images', true)
on conflict (id) do nothing;

drop policy if exists "public read chat images" on storage.objects;
create policy "public read chat images" on storage.objects
  for select using (bucket_id = 'chat-images');

drop policy if exists "anon upload chat images" on storage.objects;
create policy "anon upload chat images" on storage.objects
  for insert to anon with check (bucket_id = 'chat-images');
