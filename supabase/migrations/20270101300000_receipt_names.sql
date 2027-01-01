-- What the household confirmed for a name printed on a receipt.

create table public.receipt_names (
  household_id uuid not null references public.households (id) on delete cascade,
  store text not null check (store in ('ica', 'willys')),
  printed text not null check (length(printed) between 1 and 200),
  name text not null check (length(trim(name)) between 1 and 200),
  -- Per package. Null for goods sold by weight, where the receipt gives the amount.
  per_count numeric(12, 3) check (per_count > 0),
  unit text check (unit in ('g', 'ml', 'st')),
  location text not null check (location in ('fridge', 'freezer', 'pantry')),
  updated_at timestamptz not null default now(),
  primary key (household_id, store, printed),
  check ((per_count is null) = (unit is null))
);

alter table public.receipt_names enable row level security;
revoke all on public.receipt_names from anon, authenticated;
grant select, insert, update, delete on public.receipt_names to authenticated;

create policy member_all on public.receipt_names for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
