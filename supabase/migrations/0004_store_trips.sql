-- WeeklyCart: more than one trip to the same store in a week.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run.
-- Needs 0001, 0002 and 0003. Safe to run more than once. Keeps all existing data.

-- When an item was put away with "Finish trip". Empty means it is still on the list.
-- Items of one store with the same time belong to the same trip.
alter table public.week_items add column if not exists trip_at timestamptz;

-- An item can be on a week's list once, plus once in each finished trip.
create unique index if not exists week_items_open_product_uidx
  on public.week_items (week_id, product_id) where product_id is not null and trip_at is null;
drop index if exists public.week_items_week_product_uidx;

notify pgrst, 'reload schema';
