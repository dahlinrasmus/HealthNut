-- Meals in the food log, and lunch boxes saved from cooking.

alter table public.food_log
  add column meal text check (meal in ('breakfast', 'lunch', 'dinner', 'snack'));

-- Nutrition for one box of a lot, stored as it was when cooked.
create table public.meal_boxes (
  item_id uuid primary key references public.inventory_items (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  kcal numeric check (kcal >= 0),
  protein numeric check (protein >= 0),
  carbs numeric check (carbs >= 0),
  fat numeric check (fat >= 0)
);

alter table public.meal_boxes enable row level security;
revoke all on public.meal_boxes from anon, authenticated;
grant select on public.meal_boxes to authenticated;

create policy member_read on public.meal_boxes for select to authenticated
  using (public.is_household_member(household_id));

create function public.add_meal_boxes(
  p_recipe_id uuid,
  p_fridge integer,
  p_freezer integer,
  p_fridge_best_before date,
  p_kcal numeric default null,
  p_protein numeric default null,
  p_carbs numeric default null,
  p_fat numeric default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  recipe public.recipes;
  box_name text;
  ingredient uuid;
  new_item uuid;
  place record;
begin
  select * into recipe from public.recipes where id = p_recipe_id;
  if not found or not public.is_household_member(recipe.household_id) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  if p_fridge is null or p_freezer is null
    or p_fridge not between 0 and 100 or p_freezer not between 0 and 100
    or p_fridge + p_freezer = 0 then
    raise exception 'invalid_count' using errcode = '22023';
  end if;

  box_name := left('Matlåda: ' || recipe.name, 200);
  select id into ingredient from public.ingredients
    where household_id = recipe.household_id and name = box_name limit 1;
  if ingredient is null then
    insert into public.ingredients (household_id, name)
    values (recipe.household_id, box_name) returning id into ingredient;
  end if;

  for place in
    select * from (values ('fridge', p_fridge), ('freezer', p_freezer)) as v (location, boxes)
    where boxes > 0
  loop
    insert into public.inventory_items
      (household_id, ingredient_id, quantity, unit, location, best_before, best_before_estimated)
    values (
      recipe.household_id, ingredient, place.boxes, 'st', place.location,
      case when place.location = 'fridge' then p_fridge_best_before end,
      place.location = 'fridge' and p_fridge_best_before is not null
    )
    returning id into new_item;

    insert into public.inventory_transactions (household_id, item_id, delta, type, source, actor)
    values (recipe.household_id, new_item, place.boxes, 'leftover', 'recipe', auth.uid());

    insert into public.meal_boxes (item_id, household_id, kcal, protein, carbs, fat)
    values (new_item, recipe.household_id, p_kcal, p_protein, p_carbs, p_fat);
  end loop;
end;
$$;

-- Takes boxes from stock and logs them, both or neither.
create function public.eat_meal_box(p_item_id uuid, p_count integer, p_date date, p_meal text)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  box record;
begin
  if p_count is null or p_count < 1 then
    raise exception 'invalid_count' using errcode = '22023';
  end if;
  select b.kcal, b.protein, b.carbs, b.fat, n.name into box
    from public.meal_boxes b
    join public.inventory_items i on i.id = b.item_id
    join public.ingredients n on n.id = i.ingredient_id
    where b.item_id = p_item_id;
  if not found then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  perform public.record_inventory_change(p_item_id, -p_count, 'consumed', 'recipe');
  insert into public.food_log (eaten_on, meal, label, amount, unit, kcal, protein, carbs, fat)
  values (p_date, p_meal, box.name, p_count, 'portion',
    box.kcal * p_count, box.protein * p_count, box.carbs * p_count, box.fat * p_count);
end;
$$;

revoke execute on function
  public.add_meal_boxes(uuid, integer, integer, date, numeric, numeric, numeric, numeric),
  public.eat_meal_box(uuid, integer, date, text)
  from public, anon, authenticated;
grant execute on function
  public.add_meal_boxes(uuid, integer, integer, date, numeric, numeric, numeric, numeric),
  public.eat_meal_box(uuid, integer, date, text)
  to authenticated;
