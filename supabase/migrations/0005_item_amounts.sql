-- WeeklyCart: how much of an item to buy, such as 10 apples or 10 g of green chilli.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run.
-- Needs 0001 to 0004. Safe to run more than once. Keeps all existing data.

-- The usual amount of a saved grocery. No qty means no amount; an empty unit means pieces.
alter table public.products
  add column if not exists qty numeric(9, 3) check (qty > 0),
  add column if not exists unit text not null default '' check (char_length(unit) <= 20);

-- The amount on one week's list, copied from the grocery and changed freely after that.
alter table public.week_items
  add column if not exists qty numeric(9, 3) check (qty > 0),
  add column if not exists unit text not null default '' check (char_length(unit) <= 20);

notify pgrst, 'reload schema';
