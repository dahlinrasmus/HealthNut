-- The household's shopping list.

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  quantity numeric(12, 3) check (quantity > 0),
  unit text check (unit in ('g', 'ml', 'st')),
  bought boolean not null default false,
  created_at timestamptz not null default now(),
  check ((quantity is null) = (unit is null))
);
create index shopping_items_household_idx on public.shopping_items (household_id);

alter table public.shopping_items enable row level security;
revoke all on public.shopping_items from anon, authenticated;
grant select, insert, update, delete on public.shopping_items to authenticated;

create policy member_all on public.shopping_items for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
