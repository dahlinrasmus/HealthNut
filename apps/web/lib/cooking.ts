import { planCooking, weightsFor, type Unit } from "@healthnut/domain";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Reads a recipe and the pantry and plans what to take. Used for preview and for cooking. */
export async function cookingPlan(supabase: SupabaseClient, recipeId: string) {
  const [recipe, lines, lots] = await Promise.all([
    supabase.from("recipes").select("name").eq("id", recipeId).maybeSingle(),
    supabase
      .from("recipe_ingredients")
      .select("ingredient_id, quantity, unit, ingredients(name)")
      .eq("recipe_id", recipeId)
      .order("created_at"),
    supabase.from("inventory_items").select("id, ingredient_id, quantity, unit, best_before").gt("quantity", 0),
  ]);
  if (recipe.error || lines.error || lots.error) throw new Error((recipe.error ?? lines.error ?? lots.error)!.message);
  if (!recipe.data) return null;

  const wanted = (lines.data as unknown as { ingredient_id: string; quantity: number; unit: Unit; ingredients: { name: string } | null }[]).map(
    (line) => ({
      ingredientId: line.ingredient_id,
      name: line.ingredients?.name ?? "",
      quantity: Number(line.quantity),
      unit: line.unit,
      weights: weightsFor(line.ingredients?.name ?? ""),
    }),
  );
  const pantry = lots.data.map((lot) => ({
    id: lot.id as string,
    ingredientId: lot.ingredient_id as string,
    quantity: Number(lot.quantity),
    unit: lot.unit as Unit,
    bestBefore: lot.best_before as string | null,
  }));
  return { name: recipe.data.name as string, lines: wanted, lots: pantry, ...planCooking(wanted, pantry) };
}
