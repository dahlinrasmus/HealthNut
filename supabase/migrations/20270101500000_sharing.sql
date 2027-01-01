-- Shared households. A person works in exactly one household at a time: the
-- active one. Every existing policy and function goes through
-- is_household_member, so pantry, recipes, list and receipts all follow it.

alter table public.household_members add column active boolean not null default true;
create unique index household_members_one_active on public.household_members (user_id) where active;

create or replace function public.is_household_member(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.household_members
    where household_id = target and user_id = auth.uid() and active
  );
$$;

-- No direct access: invitations are only reached through the functions below.
create table public.household_invites (
  code text primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '48 hours'
);
alter table public.household_invites enable row level security;
revoke all on public.household_invites from anon, authenticated;

/* A new single-use code for the caller's own household. */
create function public.create_invite()
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  home uuid;
  new_code text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
begin
  select household_id into home from public.household_members
  where user_id = auth.uid() and active and role = 'owner';
  if home is null then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  -- Only the latest code works.
  delete from public.household_invites where household_id = home;
  insert into public.household_invites (code, household_id) values (new_code, home);
  return new_code;
end;
$$;

create function public.join_household(p_code text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  target uuid;
  current_home uuid;
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  -- Deleting first makes the code single-use even if two people try at once.
  delete from public.household_invites
  where code = upper(trim(p_code)) and expires_at > now()
  returning household_id into target;
  if target is null then
    raise exception 'invalid_code' using errcode = '22023';
  end if;

  select household_id into current_home from public.household_members
  where user_id = auth.uid() and active;
  if current_home = target then
    raise exception 'already_member' using errcode = '22023';
  end if;
  -- Leaving others behind in a household without its owner is not allowed.
  if exists (
    select 1 from public.household_members
    where household_id = current_home and user_id <> auth.uid() and active
  ) then
    raise exception 'has_members' using errcode = '22023';
  end if;

  update public.household_members set active = false where user_id = auth.uid();
  insert into public.household_members (household_id, user_id, role, active)
  values (target, auth.uid(), 'member', true)
  on conflict (household_id, user_id) do update set active = true;
end;
$$;

/* Ends a membership and puts the person back in their own household. */
create function public.remove_member(p_user uuid default auth.uid())
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  home uuid;
begin
  -- The owner may remove a member; a member may remove themselves.
  select m.household_id into home from public.household_members m
  where m.user_id = p_user and m.active and m.role = 'member'
    and (
      p_user = auth.uid()
      or exists (
        select 1 from public.household_members o
        where o.household_id = m.household_id and o.user_id = auth.uid() and o.active and o.role = 'owner'
      )
    );
  if home is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  delete from public.household_members where household_id = home and user_id = p_user;
  update public.household_members set active = true
  where user_id = p_user and role = 'owner'
    and household_id = (
      select household_id from public.household_members
      where user_id = p_user and role = 'owner' order by created_at limit 1
    );
end;
$$;

create function public.household_overview()
returns table (user_id uuid, email text, role text, is_me boolean)
language sql stable security definer set search_path = ''
as $$
  select m.user_id, u.email::text, m.role, m.user_id = auth.uid()
  from public.household_members m
  join auth.users u on u.id = m.user_id
  where m.active and public.is_household_member(m.household_id)
  order by m.role desc, u.email;
$$;

revoke execute on function public.create_invite(), public.join_household(text),
  public.remove_member(uuid), public.household_overview()
  from public, anon, authenticated;
grant execute on function public.create_invite(), public.join_household(text),
  public.remove_member(uuid), public.household_overview()
  to authenticated;
