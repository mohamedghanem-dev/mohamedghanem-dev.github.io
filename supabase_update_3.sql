-- Run once in SQL Editor: adds the "let's meet in" countdown feature.
alter table messages add column if not exists meet_at timestamptz;
