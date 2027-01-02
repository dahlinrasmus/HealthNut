"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cookingPlan } from "../../lib/cooking";
import { shiftDay, today } from "../../lib/day";
import { householdId, ingredientId } from "../../lib/household";
import { parseMeasure, parseRecipe } from "../../lib/item-input";
import { getFood } from "../../lib/livsmedel";
import { recipeNutrition } from "../../lib/recipe-nutrition";
import { createClient } from "../../lib/supabase";
import { saveNutrition } from "../../lib/nutrition";

export async function createRecipe(form: FormData) {
  const recipe = parseRecipe(form);
  if (!recipe) redirect("/recipes?error=invalid");
  const supabase = await createClient();
  const household = await householdId(supabase);
  if (!household) redirect("/recipes?error=save");
  const created = await supabase
    .from("recipes")
    .insert({ household_id: household, ...recipe })
    .select("id")
    .single();
  if (created.error) redirect("/recipes?error=save");
  redirect(`/recipes/${created.data.id}`);
}

export async function updateRecipe(form: FormData) {
  const id = String(form.get("recipeId") ?? "");
  const back = `/recipes/${encodeURIComponent(id)}`;
  const recipe = parseRecipe(form);
  if (!recipe) redirect(`${back}?error=invalid`);
  const supabase = await createClient();
  const { error } = await supabase.from("recipes").update(recipe).eq("id", id);
  if (error) redirect(`${back}?error=save`);
  revalidatePath(back);
  redirect(back);
}

export async function deleteRecipe(form: FormData) {
  const id = String(form.get("recipeId") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.from("recipes").delete().eq("id", id);
  if (error) redirect(`/recipes/${encodeURIComponent(id)}?error=save`);
  redirect("/recipes");
}

/** Adds an ingredient the household already has, or a generic food by number. */
export async function addLine(form: FormData) {
  const recipeId = String(form.get("recipeId") ?? "");
  const back = `/recipes/${encodeURIComponent(recipeId)}`;
  const measure = parseMeasure(form);
  if (!measure) redirect(`${back}?error=invalid`);

  const supabase = await createClient();
  const recipe = await supabase.from("recipes").select("household_id").eq("id", recipeId).single();
  if (recipe.error) redirect(`${back}?error=save`);
  const household = recipe.data.household_id as string;

  let ingredient: string | null = String(form.get("ingredientId") ?? "") || null;
  const foodNumber = Number(form.get("foodNumber") ?? "");
  if (Number.isInteger(foodNumber) && foodNumber > 0) {
    const food = await getFood(foodNumber);
    if (!food) redirect(`${back}?error=save`);
    ingredient = await ingredientId(supabase, household, food.name);
    if (ingredient) {
      // Values the household already has, such as from a scanned package, are kept.
      const known = await supabase.from("ingredient_nutrition").select("ingredient_id").eq("ingredient_id", ingredient);
      if (!known.error && known.data.length === 0) {
        await saveNutrition(supabase, household, ingredient, {
          per_100: food.per100,
          per_unit: "g",
          source: "livsmedelsverket",
          source_ref: String(food.number),
          source_version: food.version,
        });
      }
    }
  }
  if (!ingredient) redirect(`${back}?error=invalid`);

  const { error } = await supabase
    .from("recipe_ingredients")
    .insert({ household_id: household, recipe_id: recipeId, ingredient_id: ingredient, ...measure });
  if (error) redirect(`${back}?error=save`);
  revalidatePath(back);
  redirect(back);
}

export async function removeLine(form: FormData) {
  const back = `/recipes/${encodeURIComponent(String(form.get("recipeId") ?? ""))}`;
  const supabase = await createClient();
  const { error } = await supabase.from("recipe_ingredients").delete().eq("id", String(form.get("lineId") ?? ""));
  if (error) redirect(`${back}?error=save`);
  revalidatePath(back);
  redirect(back);
}

export async function cookRecipe(form: FormData) {
  const id = String(form.get("recipeId") ?? "");
  const back = `/recipes/${encodeURIComponent(id)}`;
  const supabase = await createClient();
  // Planned again here, so the amounts come from the database and not the browser.
  const plan = await cookingPlan(supabase, id);
  if (!plan || plan.takes.length === 0) redirect(`${back}?error=save`);
  const { error } = await supabase.rpc("cook_items", {
    p_changes: plan.takes.map((take) => ({ item_id: take.lotId, amount: take.amount })),
  });
  if (error) {
    console.error("cooking failed", error.message);
    redirect(`${back}/cook?error=${encodeURIComponent(error.code)}`);
  }
  revalidatePath("/");
  revalidatePath(back);
  redirect(`${back}?cooked=1`);
}

export async function saveBoxes(form: FormData) {
  const id = String(form.get("recipeId") ?? "");
  const back = `/recipes/${encodeURIComponent(id)}`;
  const fridge = Number(form.get("fridge") || 0);
  const freezer = Number(form.get("freezer") || 0);
  const valid = (n: number) => Number.isInteger(n) && n >= 0 && n <= 100;
  if (!valid(fridge) || !valid(freezer)) redirect(`${back}?cooked=1&error=invalid`);
  if (fridge + freezer === 0) redirect(back);

  const supabase = await createClient();
  // One box is one portion.
  const recipe = await recipeNutrition(supabase, id, 1);
  if (!recipe) redirect(`${back}?cooked=1&error=save`);
  const day = today((await headers()).get("x-vercel-ip-timezone"));
  const { error } = await supabase.rpc("add_meal_boxes", {
    p_recipe_id: id,
    p_fridge: fridge,
    p_freezer: freezer,
    p_fridge_best_before: shiftDay(day, 3),
    p_kcal: recipe.values.kcal,
    p_protein: recipe.values.protein,
    p_carbs: recipe.values.carbs,
    p_fat: recipe.values.fat,
  });
  if (error) {
    console.error("saving meal boxes failed", error.message);
    redirect(`${back}?cooked=1&error=save`);
  }
  revalidatePath("/");
  redirect(`${back}?boxes=1`);
}
