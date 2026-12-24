-- WeeklyCart initial schema.
-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Every table has row level security: a person can only see data that belongs
-- to a family they are a member of.

-- ───────────────────────── tables ─────────────────────────

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at   timestamptz not null default now()
);

create table public.families (
  id         uuid primary key default gen_random_uuid(),
  name       text not null default 'Our Family',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.family_members (
  family_id  uuid not null references public.families (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (family_id, user_id)
);
create index family_members_user_idx on public.family_members (user_id);

create table public.stores (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references public.families (id) on delete cascade,
  name       text not null check (char_length(trim(name)) > 0),
  created_at timestamptz not null default now()
);
create unique index stores_family_name_uidx on public.stores (family_id, lower(name));

create table public.products (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references public.families (id) on delete cascade,
  store_id   uuid not null references public.stores (id) on delete restrict,
  name       text not null check (char_length(trim(name)) > 0),
  category   text not null default 'Other',
  created_at timestamptz not null default now()
);
create index products_family_idx on public.products (family_id);

create table public.weeks (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references public.families (id) on delete cascade,
  week_start date not null,
  created_at timestamptz not null default now(),
  unique (family_id, week_start)
);

-- Items are snapshots (name/store/category copied in) so deleting a product
-- or store from the catalogue never changes shopping history.
create table public.week_items (
  id         uuid primary key default gen_random_uuid(),
  week_id    uuid not null references public.weeks (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name       text not null,
  store_name text not null,
  category   text not null default 'Other',
  done       boolean not null default false,
  created_at timestamptz not null default now()
);
create index week_items_week_idx on public.week_items (week_id);
create unique index week_items_week_product_uidx
  on public.week_items (week_id, product_id) where product_id is not null;

create table public.invites (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references public.families (id) on delete cascade,
  email      text not null,
  token      text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days')
);
create index invites_family_idx on public.invites (family_id);

-- ───────────────────────── helper functions ─────────────────────────

create or replace function public.is_family_member(fid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.family_members
    where family_id = fid and user_id = auth.uid()
  );
$$;

create or replace function public.is_family_owner(fid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.family_members
    where family_id = fid and user_id = auth.uid() and role = 'owner'
  );
$$;

create or replace function public.week_family_id(wid uuid)
returns uuid
language sql stable security definer set search_path = public
as $$
  select family_id from public.weeks where id = wid;
$$;

-- People who share at least one family (used to show family members' names).
create or replace function public.shares_family_with(other uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.family_members a
    join public.family_members b on a.family_id = b.family_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- ───────────────────────── new-user trigger ─────────────────────────
-- Creates a profile and the user's first family (with the user as owner).

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  fam_id uuid;
  fam_name text;
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(new.email, '@', 1)
    )
  );

  fam_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'family_name'), ''), 'Our Family');
  insert into public.families (name, created_by) values (fam_name, new.id) returning id into fam_id;
  insert into public.family_members (family_id, user_id, role) values (fam_id, new.id, 'owner');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── RPCs ─────────────────────────

-- Join a family from an invite link. The signed-in user's email must match
-- the invited email. Leaves the user's own empty family in place.
create or replace function public.accept_invite(invite_token text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  inv public.invites;
  my_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select * into inv from public.invites where token = invite_token for update;
  if not found or inv.status <> 'pending' or inv.expires_at < now() then
    raise exception 'This invitation is invalid or has expired';
  end if;
  if lower(inv.email) <> my_email then
    raise exception 'This invitation was sent to a different email address';
  end if;

  insert into public.family_members (family_id, user_id, role)
  values (inv.family_id, auth.uid(), 'member')
  on conflict do nothing;

  update public.invites set status = 'accepted' where id = inv.id;
  return inv.family_id;
end;
$$;

-- Permanently delete the signed-in user's account (required by the app stores).
-- Families that end up with no members are deleted with all their data.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;

  delete from public.family_members where user_id = uid;
  delete from public.families f
  where not exists (select 1 from public.family_members m where m.family_id = f.id);
  delete from auth.users where id = uid;
end;
$$;

-- ───────────────────────── row level security ─────────────────────────

alter table public.profiles       enable row level security;
alter table public.families       enable row level security;
alter table public.family_members enable row level security;
alter table public.stores         enable row level security;
alter table public.products       enable row level security;
alter table public.weeks          enable row level security;
alter table public.week_items     enable row level security;
alter table public.invites        enable row level security;

-- profiles: see yourself and people in your families; edit only yourself.
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.shares_family_with(id));
create policy profiles_update on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- families: members read; only the owner renames or deletes.
-- Creating families / joining happens through the trigger and RPCs above.
create policy families_select on public.families
  for select to authenticated using (public.is_family_member(id));
create policy families_update on public.families
  for update to authenticated
  using (public.is_family_owner(id)) with check (public.is_family_owner(id));
create policy families_delete on public.families
  for delete to authenticated using (public.is_family_owner(id));

-- family_members: members see each other; you can leave; owners can remove others.
create policy family_members_select on public.family_members
  for select to authenticated using (public.is_family_member(family_id));
create policy family_members_delete on public.family_members
  for delete to authenticated
  using (user_id = auth.uid() or public.is_family_owner(family_id));

-- Shared family data: any member can read and write.
create policy stores_all on public.stores
  for all to authenticated
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy products_all on public.products
  for all to authenticated
  using (public.is_family_member(family_id))
  with check (
    public.is_family_member(family_id)
    and exists (select 1 from public.stores s where s.id = store_id and s.family_id = products.family_id)
  );

create policy weeks_all on public.weeks
  for all to authenticated
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy week_items_all on public.week_items
  for all to authenticated
  using (public.is_family_member(public.week_family_id(week_id)))
  with check (public.is_family_member(public.week_family_id(week_id)));

-- invites: any member can see and create them; revoke by updating status.
create policy invites_select on public.invites
  for select to authenticated using (public.is_family_member(family_id));
create policy invites_insert on public.invites
  for insert to authenticated
  with check (public.is_family_member(family_id) and invited_by = auth.uid());
create policy invites_update on public.invites
  for update to authenticated
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));
create policy invites_delete on public.invites
  for delete to authenticated using (public.is_family_member(family_id));

-- ───────────────────────── privileges ─────────────────────────

revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.is_family_member(uuid) to authenticated;
grant execute on function public.is_family_owner(uuid) to authenticated;
grant execute on function public.week_family_id(uuid) to authenticated;
grant execute on function public.shares_family_with(uuid) to authenticated;

-- ───────────────────────── live sync ─────────────────────────

alter publication supabase_realtime add table
  public.week_items, public.weeks, public.products, public.stores, public.family_members;
