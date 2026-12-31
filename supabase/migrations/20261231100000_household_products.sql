-- What a household confirmed for a barcode, so the next scan is prefilled.
-- Nutrition here comes from Open Food Facts (ODbL) and is deliberately kept
-- apart from the shared ingredient catalog.

create table public.household_products (
  household_id uuid not null references public.households (id) on delete cascade,
  barcode text not null check (barcode ~ '^([0-9]{8}|[0-9]{12,14})$'),
  name text not null check (length(trim(name)) between 1 and 200),
  quantity numeric(12, 3) not null check (quantity > 0),
  unit text not null check (unit in ('g', 'ml', 'st')),
  location text not null check (location in ('fridge', 'freezer', 'pantry')),
  nutrition_per_100 jsonb check (jsonb_typeof(nutrition_per_100) = 'object'),
  nutrition_source text check (nutrition_source in ('openfoodfacts')),
  updated_at timestamptz not null default now(),
  primary key (household_id, barcode),
  check ((nutrition_per_100 is null) = (nutrition_source is null))
);

alter table public.household_products enable row level security;
revoke all on public.household_products from anon, authenticated;
grant select, insert, update, delete on public.household_products to authenticated;

create policy member_all on public.household_products for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
