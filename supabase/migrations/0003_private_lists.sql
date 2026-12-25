-- WeeklyCart: a private list for everyone who shares a family.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run.
-- Needs 0001 and 0002. Safe to run more than once. Keeps all existing data.

-- A private list is a family that has only its owner in it.
alter table public.families add column if not exists personal boolean not null default false;

-- Makes sure a person has a private list: reuses a family only they are in, or adds one.
create or replace function public.ensure_private_list(uid uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  fam_id uuid;
begin
  if exists (select 1 from public.families f join public.family_members m on m.family_id = f.id
             where m.user_id = uid and f.personal) then
    return;
  end if;

  select f.id into fam_id
  from public.families f
  join public.family_members m on m.family_id = f.id and m.user_id = uid and m.role = 'owner'
  where not exists (select 1 from public.family_members o where o.family_id = f.id and o.user_id <> uid)
  order by f.created_at
  limit 1;

  if fam_id is not null then
    update public.families set personal = true where id = fam_id;
    return;
  end if;

  insert into public.families (created_by, personal) values (uid, true) returning id into fam_id;
  -- Dated before the person's other families, so the shared one stays the list that opens first.
  insert into public.family_members (family_id, user_id, role, created_at)
  select fam_id, uid, 'owner', coalesce(min(created_at), now()) - interval '1 second'
  from public.family_members where user_id = uid;
end;
$$;

-- When someone joins a family it is shared, and everyone in it gets a private list.
create or replace function public.handle_member_joined()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.families set personal = false where id = new.family_id and personal;
  perform public.ensure_private_list(m.user_id)
  from public.family_members m where m.family_id = new.family_id;
  return new;
end;
$$;

drop trigger if exists on_family_member_joined on public.family_members;
create trigger on_family_member_joined
  after insert on public.family_members
  for each row when (new.role = 'member') execute function public.handle_member_joined();

revoke all on function public.ensure_private_list(uuid) from public, anon, authenticated;
revoke all on function public.handle_member_joined() from public, anon, authenticated;

-- People who already share a family.
select count(public.ensure_private_list(u.user_id)) from (
  select distinct m.user_id from public.family_members m
  where exists (select 1 from public.family_members o where o.family_id = m.family_id and o.user_id <> m.user_id)
) u;

notify pgrst, 'reload schema';

select 'Update complete' as result;
