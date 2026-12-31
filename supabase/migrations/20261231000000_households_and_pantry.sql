-- Households and the core pantry model.
-- Supabase grants anon and authenticated broad rights on new public objects by
-- default, so every object here revokes first and then grants only what is needed.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user_idx on public.household_members (user_id);

-- household_id null means a shared catalog entry.
create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  category text,
  density_g_per_ml numeric check (density_g_per_ml > 0),
  piece_weight_g numeric check (piece_weight_g > 0),
  created_at timestamptz not null default now()
);
create index ingredients_household_idx on public.ingredients (household_id);

-- One lot of an ingredient. Quantity changes only through the functions below.
create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  ingredient_id uuid not null references public.ingredients (id),
  quantity numeric(12, 3) not null check (quantity >= 0),
  unit text not null check (unit in ('g', 'ml', 'st')),
  location text not null check (location in ('fridge', 'freezer', 'pantry')),
  purchased_on date,
  best_before date,
  best_before_estimated boolean not null default false,
  created_at timestamptz not null default now()
);
create index inventory_items_household_expiry_idx
  on public.inventory_items (household_id, best_before);

create table public.inventory_transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  item_id uuid not null references public.inventory_items (id) on delete cascade,
  delta numeric(12, 3) not null,
  type text not null check (type in ('added', 'consumed', 'discarded', 'cooked', 'leftover', 'correction')),
  source text not null check (source in ('manual', 'barcode', 'receipt', 'recipe')),
  actor uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (
    (type in ('added', 'leftover') and delta > 0)
    or (type in ('consumed', 'discarded', 'cooked') and delta < 0)
    or (type = 'correction' and delta <> 0)
  )
);
create index inventory_transactions_item_idx on public.inventory_transactions (item_id, created_at);
create index inventory_transactions_household_idx on public.inventory_transactions (household_id, created_at);

create function public.is_household_member(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.household_members
    where household_id = target and user_id = auth.uid()
  );
$$;

-- Every new user gets a profile and a personal household.
create function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  new_household uuid;
begin
  insert into public.profiles (id) values (new.id);
  insert into public.households (name) values ('Mitt hushåll') returning id into new_household;
  insert into public.household_members (household_id, user_id, role)
  values (new_household, new.id, 'owner');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.add_inventory_item(
  p_household_id uuid,
  p_ingredient_id uuid,
  p_quantity numeric,
  p_unit text,
  p_location text,
  p_source text default 'manual',
  p_purchased_on date default null,
  p_best_before date default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_item uuid;
  stored numeric(12, 3);
begin
  if not public.is_household_member(p_household_id) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.ingredients
    where id = p_ingredient_id and (household_id is null or household_id = p_household_id)
  ) then
    raise exception 'unknown_ingredient' using errcode = '22023';
  end if;

  insert into public.inventory_items
    (household_id, ingredient_id, quantity, unit, location, purchased_on, best_before)
  values
    (p_household_id, p_ingredient_id, p_quantity, p_unit, p_location, p_purchased_on, p_best_before)
  returning id, quantity into new_item, stored;

  insert into public.inventory_transactions (household_id, item_id, delta, type, source, actor)
  values (p_household_id, new_item, stored, 'added', p_source, auth.uid());

  return new_item;
end;
$$;

create function public.record_inventory_change(
  p_item_id uuid,
  p_delta numeric,
  p_type text,
  p_source text default 'manual'
)
returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  item public.inventory_items;
  change numeric(12, 3) := p_delta;
begin
  -- The row lock serialises concurrent changes to the same lot.
  select * into item from public.inventory_items where id = p_item_id for update;
  if not found or not public.is_household_member(item.household_id) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  if item.quantity + change < 0 then
    raise exception 'insufficient_quantity' using errcode = '22023';
  end if;

  insert into public.inventory_transactions (household_id, item_id, delta, type, source, actor)
  values (item.household_id, item.id, change, p_type, p_source, auth.uid());

  update public.inventory_items set quantity = quantity + change where id = item.id;
  return item.quantity + change;
end;
$$;

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.ingredients enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_transactions enable row level security;

revoke all on public.profiles, public.households, public.household_members,
  public.ingredients, public.inventory_items, public.inventory_transactions
  from anon, authenticated;

grant select on public.profiles, public.households, public.household_members,
  public.ingredients, public.inventory_items, public.inventory_transactions
  to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert, update, delete on public.ingredients to authenticated;
grant update (location, best_before, best_before_estimated) on public.inventory_items to authenticated;

create policy own_profile_read on public.profiles for select to authenticated
  using (id = auth.uid());
create policy own_profile_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy member_read on public.households for select to authenticated
  using (public.is_household_member(id));
create policy member_read on public.household_members for select to authenticated
  using (public.is_household_member(household_id));
create policy catalog_read on public.ingredients for select to authenticated
  using (household_id is null or public.is_household_member(household_id));
create policy member_insert on public.ingredients for insert to authenticated
  with check (public.is_household_member(household_id));
create policy member_update on public.ingredients for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy member_delete on public.ingredients for delete to authenticated
  using (public.is_household_member(household_id));
create policy member_read on public.inventory_items for select to authenticated
  using (public.is_household_member(household_id));
create policy member_update on public.inventory_items for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy member_read on public.inventory_transactions for select to authenticated
  using (public.is_household_member(household_id));

revoke execute on function public.is_household_member(uuid),
  public.handle_new_user(),
  public.add_inventory_item(uuid, uuid, numeric, text, text, text, date, date),
  public.record_inventory_change(uuid, numeric, text, text)
  from public, anon, authenticated;
grant execute on function public.is_household_member(uuid),
  public.add_inventory_item(uuid, uuid, numeric, text, text, text, date, date),
  public.record_inventory_change(uuid, numeric, text, text)
  to authenticated;
