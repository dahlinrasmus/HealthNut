-- Nutrition for the things in a household's pantry, with its source.
-- Values are stored exactly as the source gives them.

create table public.ingredient_nutrition (
  household_id uuid not null references public.households (id) on delete cascade,
  ingredient_id uuid not null references public.ingredients (id) on delete cascade,
  per_100 jsonb not null check (jsonb_typeof(per_100) = 'object'),
  per_unit text not null check (per_unit in ('g', 'ml')),
  source text not null check (source in ('openfoodfacts', 'livsmedelsverket')),
  source_ref text not null,
  source_version text,
  updated_at timestamptz not null default now(),
  primary key (household_id, ingredient_id)
);

alter table public.ingredient_nutrition enable row level security;
revoke all on public.ingredient_nutrition from anon, authenticated;
grant select, insert, update, delete on public.ingredient_nutrition to authenticated;

create policy member_all on public.ingredient_nutrition for all to authenticated
  using (public.is_household_member(household_id))
  with check (
    public.is_household_member(household_id)
    and exists (
      select 1 from public.ingredients i
      where i.id = ingredient_id and (i.household_id is null or i.household_id = ingredient_nutrition.household_id)
    )
  );

-- Items scanned before this table existed get their values too.
insert into public.ingredient_nutrition (household_id, ingredient_id, per_100, per_unit, source, source_ref)
select distinct on (p.household_id, i.id)
  p.household_id, i.id, p.nutrition_per_100,
  case when p.unit = 'ml' then 'ml' else 'g' end,
  p.nutrition_source, p.barcode
from public.household_products p
join public.ingredients i
  on i.household_id = p.household_id and lower(i.name) = lower(p.name)
where p.nutrition_per_100 is not null
order by p.household_id, i.id, p.updated_at desc;
