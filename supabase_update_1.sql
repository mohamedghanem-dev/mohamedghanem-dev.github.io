-- Run this in SQL Editor (New query) once — adds delete permission needed for
-- "delete for everyone" / unsend.

drop policy if exists "delete own messages" on messages;
create policy "delete own messages" on messages
  for delete to anon using (true);
