import type { SupabaseClient } from "@supabase/supabase-js";
import type { Product } from "./product";

export interface Nutrition {
  per_100: Product["per100"];
  per_unit: "g" | "ml";
  source: "openfoodfacts" | "livsmedelsverket";
  source_ref: string;
  source_version?: string | null;
}

/** Best effort: the item is already in the pantry, so a failure is only logged. */
export async function saveNutrition(
  supabase: SupabaseClient,
  householdId: string,
  ingredientId: string,
  nutrition: Nutrition,
) {
  if (Object.keys(nutrition.per_100).length === 0) return;
  const { error } = await supabase.from("ingredient_nutrition").upsert(
    { household_id: householdId, ingredient_id: ingredientId, ...nutrition, updated_at: new Date().toISOString() },
    { onConflict: "household_id,ingredient_id" },
  );
  if (error) console.error("saving nutrition failed", error.message);
}
