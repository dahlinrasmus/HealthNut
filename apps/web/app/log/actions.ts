"use server";

import { eaten, weightsFor, type Nutrients, type RecipeLine } from "@healthnut/domain";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDay, MEALS } from "../../lib/day";
import { parseAmount, parseMeasure } from "../../lib/item-input";
import { getFood } from "../../lib/livsmedel";
import { recipeNutrition } from "../../lib/recipe-nutrition";
import { createClient } from "../../lib/supabase";

function dayOf(form: FormData): string {
  const day = String(form.get("date") ?? "");
  if (!isDay(day)) redirect("/log?error=invalid");
  return day;
}

function mealOf(form: FormData) {
  return MEALS.find((m) => m === form.get("meal")) ?? null;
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
  const recipe = await recipeNutrition(supabase, String(form.get("recipeId") ?? ""), portions);
  if (!recipe) done(day, false);
  const { error } = await supabase.from("food_log").insert({
    eaten_on: day,
    meal: mealOf(form),
    label: recipe.name,
    amount: portions,
    unit: "portion",
    ...recipe.values,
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
    meal: mealOf(form),
    label,
    amount: measure.quantity,
    unit: measure.unit,
    ...eaten([{ ...measure, nutrition, weights: weightsFor(label) }], 1, 1),
  });
  done(day, !error);
}

export async function eatBox(form: FormData) {
  const day = dayOf(form);
  const count = Number(form.get("count") ?? "");
  if (!Number.isInteger(count) || count < 1 || count > 100) redirect(`/log?date=${day}&error=invalid`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("eat_meal_box", {
    p_item_id: String(form.get("itemId") ?? ""),
    p_count: count,
    p_date: day,
    p_meal: mealOf(form),
  });
  if (error?.message.includes("insufficient_quantity")) redirect(`/log?date=${day}&error=tooMuch`);
  revalidatePath("/");
  done(day, !error);
}

export async function removeEntry(form: FormData) {
  const day = dayOf(form);
  const supabase = await createClient();
  const { error } = await supabase.from("food_log").delete().eq("id", String(form.get("id") ?? ""));
  done(day, !error);
}
