import { eaten, weightsFor, type Nutrients, type RecipeLine, type Unit } from "@healthnut/domain";
import type { createClient } from "./supabase";

/** Name and nutrition for a number of portions of a saved recipe, or null if unreadable. */
export async function recipeNutrition(supabase: Awaited<ReturnType<typeof createClient>>, id: string, portions: number) {
  const [recipe, lines, nutrition] = await Promise.all([
    supabase.from("recipes").select("name, servings").eq("id", id).single(),
    supabase.from("recipe_ingredients").select("ingredient_id, quantity, unit, ingredients(name)").eq("recipe_id", id),
    supabase.from("ingredient_nutrition").select("ingredient_id, per_100, per_unit"),
  ]);
  if (recipe.error || lines.error || nutrition.error) return null;

  const values = new Map(
    nutrition.data.map((n) => [n.ingredient_id as string, { per100: n.per_100 as Nutrients, perUnit: n.per_unit as "g" | "ml" }]),
  );
  const rows = (lines.data as unknown as { ingredient_id: string; quantity: number; unit: Unit; ingredients: { name: string } | null }[]).map(
    (line): RecipeLine => ({
      quantity: Number(line.quantity),
      unit: line.unit,
      nutrition: values.get(line.ingredient_id),
      weights: weightsFor(line.ingredients?.name ?? ""),
    }),
  );
  return { name: recipe.data.name as string, values: eaten(rows, recipe.data.servings as number, portions) };
}
