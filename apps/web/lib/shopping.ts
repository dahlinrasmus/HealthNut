import { mergeIntoList, type Need, type Unit } from "@healthnut/domain";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Adds needs to the unbought part of the list. Returns false if anything failed. */
export async function addToList(supabase: SupabaseClient, household: string, needs: Need[]): Promise<boolean> {
  const current = await supabase.from("shopping_items").select("id, name, quantity, unit").eq("bought", false);
  if (current.error) return false;
  const list = current.data.map((item) => ({
    id: item.id as string,
    name: item.name as string,
    quantity: item.quantity === null ? null : Number(item.quantity),
    unit: item.unit as Unit | null,
  }));
  const { insert, raise } = mergeIntoList(list, needs);

  const results = await Promise.all([
    ...(insert.length ? [supabase.from("shopping_items").insert(insert.map((need) => ({ household_id: household, ...need })))] : []),
    ...raise.map(({ id, quantity }) => supabase.from("shopping_items").update({ quantity }).eq("id", id)),
  ]);
  return results.every((result) => !result.error);
}
