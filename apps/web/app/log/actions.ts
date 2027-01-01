"use server";

import { eaten, weightsFor, type Nutrients, type RecipeLine, type Unit } from "@healthnut/domain";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDay } from "../../lib/day";
import { parseAmount, parseMeasure } from "../../lib/item-input";
import { getFood } from "../../lib/livsmedel";
import { createClient } from "../../lib/supabase";

function dayOf(form: FormData): string {
  const day = String(form.get("date") ?? "");
  if (!isDay(day)) redirect("/log?error=invalid");
  return day;
}

function done(day: string, ok: boolean): never {
  revalidatePath("/log");
  redirect(`/log?date=${day}${ok ? "" : "&error=save"}`);
}

export async function logRecipe(form: FormData) {
  const day = dayOf(form);
  const portions = parseAmount(String(form.get("portions") ?? ""));
  if (portions === null || portions > 100) redirect(`/log?date=${day}&error=invalid`);

  const supabase = await createClient();
  const id = String(form.get("recipeId") ?? "");
  const [recipe, lines, nutrition] = await Promise.all([
    supabase.from("recipes").select("name, servings").eq("id", id).single(),
    supabase.from("recipe_ingredients").select("ingredient_id, quantity, unit, ingredients(name)").eq("recipe_id", id),
    supabase.from("ingredient_nutrition").select("ingredient_id, per_100, per_unit"),
  ]);
  if (recipe.error || lines.error || nutrition.error) done(day, false);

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
  const { error } = await supabase.from("food_log").insert({
    eaten_on: day,
    label: recipe.data.name,
    amount: portions,
    unit: "portion",
    ...eaten(rows, recipe.data.servings as number, portions),
  });
  done(day, !error);
}

/** Logs an ingredient the household has, or a generic food by number. */
export async function logFood(form: FormData) {
  const day = dayOf(form);
  const measure = parseMeasure(form);
  if (!measure) redirect(`/log?date=${day}&error=invalid`);
  const supabase = await createClient();

  let label: string;
  let nutrition: RecipeLine["nutrition"];
  const number = Number(form.get("foodNumber") ?? "");
  if (Number.isInteger(number) && number > 0) {
    const food = await getFood(number);
    if (!food) done(day, false);
    label = food.name;
    nutrition = { per100: food.per100, perUnit: "g" };
  } else {
    const id = String(form.get("ingredientId") ?? "");
    const [ingredient, known] = await Promise.all([
      supabase.from("ingredients").select("name").eq("id", id).single(),
      supabase.from("ingredient_nutrition").select("per_100, per_unit").eq("ingredient_id", id).maybeSingle(),
    ]);
    if (ingredient.error || known.error) done(day, false);
    label = ingredient.data.name as string;
    nutrition = known.data
      ? { per100: known.data.per_100 as Nutrients, perUnit: known.data.per_unit as "g" | "ml" }
      : undefined;
  }

  const { error } = await supabase.from("food_log").insert({
    eaten_on: day,
    label,
    amount: measure.quantity,
    unit: measure.unit,
    ...eaten([{ ...measure, nutrition, weights: weightsFor(label) }], 1, 1),
  });
  done(day, !error);
}

export async function removeEntry(form: FormData) {
  const day = dayOf(form);
  const supabase = await createClient();
  const { error } = await supabase.from("food_log").delete().eq("id", String(form.get("id") ?? ""));
  done(day, !error);
}
