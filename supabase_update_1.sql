drop policy if exists "delete own messages" on messages;
create policy "delete own messages" on messages
  for delete to anon using (true);
