-- Takes several amounts out of the pantry at once: all of them or none.
-- Runs as the caller; record_inventory_change checks membership and stock.

create function public.cook_items(p_changes jsonb)
returns void
language plpgsql set search_path = ''
as $$
declare
  change record;
begin
  if jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) = 0 then
    raise exception 'nothing_to_cook' using errcode = '22023';
  end if;
  -- A fixed order, so two people cooking at once cannot deadlock.
  for change in
    select item_id, amount
    from jsonb_to_recordset(p_changes) as x(item_id uuid, amount numeric)
    order by item_id
  loop
    if change.amount is null or change.amount <= 0 then
      raise exception 'invalid_amount' using errcode = '22023';
    end if;
    perform public.record_inventory_change(change.item_id, -change.amount, 'cooked', 'recipe');
  end loop;
end;
$$;

revoke execute on function public.cook_items(jsonb) from public, anon, authenticated;
grant execute on function public.cook_items(jsonb) to authenticated;
