-- What a person has eaten. Personal: not shared with the household.
-- Nutrition is stored as it was when logged, so later edits do not rewrite history.

create table public.food_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_on date not null,
  label text not null check (length(trim(label)) between 1 and 200),
  amount numeric(12, 3) not null check (amount > 0),
  unit text not null check (unit in ('portion', 'g', 'ml', 'st')),
  kcal numeric check (kcal >= 0),
  protein numeric check (protein >= 0),
  carbs numeric check (carbs >= 0),
  fat numeric check (fat >= 0),
  created_at timestamptz not null default now()
);
create index food_log_user_day_idx on public.food_log (user_id, eaten_on);

alter table public.food_log enable row level security;
revoke all on public.food_log from anon, authenticated;
grant select, insert, delete on public.food_log to authenticated;

create policy own_rows on public.food_log for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
