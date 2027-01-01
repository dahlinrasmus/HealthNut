-- Household recipes. Nutrition is calculated from the ingredients, never stored.

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  servings integer not null check (servings between 1 and 100),
  instructions text not null default '' check (length(instructions) <= 10000),
  created_at timestamptz not null default now(),
  unique (id, household_id)
);
create index recipes_household_idx on public.recipes (household_id);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  recipe_id uuid not null,
  ingredient_id uuid not null references public.ingredients (id),
  quantity numeric(12, 3) not null check (quantity > 0),
  unit text not null check (unit in ('g', 'ml', 'st')),
  created_at timestamptz not null default now(),
  -- A line always belongs to the same household as its recipe.
  foreign key (recipe_id, household_id) references public.recipes (id, household_id) on delete cascade
);
create index recipe_ingredients_recipe_idx on public.recipe_ingredients (recipe_id);

alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
revoke all on public.recipes, public.recipe_ingredients from anon, authenticated;
grant select, insert, update, delete on public.recipes, public.recipe_ingredients to authenticated;

create policy member_all on public.recipes for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy member_all on public.recipe_ingredients for all to authenticated
  using (public.is_household_member(household_id))
  with check (
    public.is_household_member(household_id)
    and exists (
      select 1 from public.ingredients i
      where i.id = ingredient_id and (i.household_id is null or i.household_id = recipe_ingredients.household_id)
    )
  );
