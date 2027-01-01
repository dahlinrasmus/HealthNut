import type { SupabaseClient } from "@supabase/supabase-js";
import type { Location, NewItem } from "./item-input";
import { lookupBarcode, type Product } from "./product";

export interface Remembered {
  name: string;
  quantity: number;
  unit: "g" | "ml" | "st";
  location: Location;
  nutrition_per_100: Product["per100"] | null;
}

/** Returns null if unknown, or if the table is not there yet. */
export async function findRemembered(supabase: SupabaseClient, barcode: string): Promise<Remembered | null> {
  const { data, error } = await supabase
    .from("household_products")
    .select("name, quantity, unit, location, nutrition_per_100")
    .eq("barcode", barcode)
    .limit(1)
    .maybeSingle();
  if (error) console.error("reading remembered product failed", error.message);
  return data as Remembered | null;
}

/**
 * Best effort: the item is already in the pantry, so a failure is only logged.
 * Returns the product's nutrition when it is known.
 */
export async function remember(supabase: SupabaseClient, householdId: string, barcode: string, item: NewItem): Promise<Product["per100"] | null> {
  const known = await findRemembered(supabase, barcode);
  let nutrition: { nutrition_per_100?: Product["per100"]; nutrition_source?: "openfoodfacts" } = {};
  if (!known?.nutrition_per_100) {
    const lookup = await lookupBarcode(barcode);
    if (lookup.status === "found" && Object.keys(lookup.product.per100).length > 0) {
      nutrition = { nutrition_per_100: lookup.product.per100, nutrition_source: "openfoodfacts" };
    }
  }

  const { error } = await supabase.from("household_products").upsert(
    {
      household_id: householdId,
      barcode,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      location: item.location,
      updated_at: new Date().toISOString(),
      ...nutrition,
    },
    { onConflict: "household_id,barcode" },
  );
  if (error) console.error("remembering product failed", error.message);
  return known?.nutrition_per_100 ?? nutrition.nutrition_per_100 ?? null;
}
