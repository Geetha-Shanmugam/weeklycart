-- WeeklyCart: family categories and aisle order per store.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run.
-- Needs 0001_init.sql. Safe to run more than once. Keeps all existing data.

-- Categories a family adds itself. The default ones live in the app (src/config.ts).
create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references public.families (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);
create unique index if not exists categories_family_name_uidx on public.categories (family_id, lower(name));

-- Category names in the order the family walks through this store.
alter table public.stores
  add column if not exists category_order jsonb not null default '[]'::jsonb
  check (jsonb_typeof(category_order) = 'array');

alter table public.categories enable row level security;
drop policy if exists categories_all on public.categories;
create policy categories_all on public.categories
  for all to authenticated
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

revoke all on public.categories from anon;
grant select, insert, update, delete on public.categories to authenticated;

-- Moves everything in a family from one category name to another.
-- Runs with the caller's own rights, so row level security still applies.
create or replace function public.replace_category(fid uuid, old_name text, new_name text)
returns void
language sql security invoker set search_path = public
as $$
  update public.products set category = new_name where family_id = fid and category = old_name;
  update public.week_items set category = new_name
    where category = old_name and week_id in (select id from public.weeks where family_id = fid);
$$;

create or replace function public.rename_category(category_id uuid, new_name text)
returns void
language plpgsql security invoker set search_path = public
as $$
declare
  cat public.categories;
begin
  select * into cat from public.categories where id = category_id for update;
  if not found then
    raise exception 'Category not found';
  end if;
  update public.categories set name = trim(new_name) where id = cat.id;
  perform public.replace_category(cat.family_id, cat.name, trim(new_name));
  update public.stores s
    set category_order = (
      select jsonb_agg(case when e.value = to_jsonb(cat.name) then to_jsonb(trim(new_name)) else e.value end order by e.n)
      from jsonb_array_elements(s.category_order) with ordinality as e (value, n)
    )
    where s.family_id = cat.family_id and s.category_order ? cat.name;
end;
$$;

-- Items of a deleted category move to 'Other'.
create or replace function public.delete_category(category_id uuid)
returns void
language plpgsql security invoker set search_path = public
as $$
declare
  cat public.categories;
begin
  select * into cat from public.categories where id = category_id for update;
  if not found then
    return;
  end if;
  perform public.replace_category(cat.family_id, cat.name, 'Other');
  update public.stores set category_order = category_order - cat.name
    where family_id = cat.family_id and category_order ? cat.name;
  delete from public.categories where id = cat.id;
end;
$$;

revoke all on function public.replace_category(uuid, text, text) from public, anon;
revoke all on function public.rename_category(uuid, text) from public, anon;
revoke all on function public.delete_category(uuid) from public, anon;
grant execute on function public.replace_category(uuid, text, text) to authenticated;
grant execute on function public.rename_category(uuid, text) to authenticated;
grant execute on function public.delete_category(uuid) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'categories'
  ) then
    alter publication supabase_realtime add table public.categories;
  end if;
end;
$$;

notify pgrst, 'reload schema';

select 'Update complete' as result;
