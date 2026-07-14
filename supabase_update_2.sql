-- Run once in SQL Editor: adds swipe-to-reply support.
alter table messages add column if not exists reply_sender text;
alter table messages add column if not exists reply_content text;
