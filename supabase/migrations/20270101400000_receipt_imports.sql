-- Which receipts have been added, so a second import can be pointed out.
-- Only a hash of store, date and rows is kept, not the receipt.

create table public.receipt_imports (
  household_id uuid not null references public.households (id) on delete cascade,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  imported_at timestamptz not null default now(),
  primary key (household_id, fingerprint)
);

alter table public.receipt_imports enable row level security;
revoke all on public.receipt_imports from anon, authenticated;
grant select, insert, update, delete on public.receipt_imports to authenticated;

create policy member_all on public.receipt_imports for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
