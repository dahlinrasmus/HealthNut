"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookingPlan } from "../../lib/cooking";
import { householdId } from "../../lib/household";
import { parseMeasure } from "../../lib/item-input";
import { addToList } from "../../lib/shopping";
import { createClient } from "../../lib/supabase";

function done(ok: boolean): never {
  revalidatePath("/shopping");
  redirect(ok ? "/shopping" : "/shopping?error=save");
}

export async function addShoppingItem(form: FormData) {
  const name = String(form.get("name") ?? "").trim();
  const typed = String(form.get("quantity") ?? "").trim();
  // The amount is optional; "milk" is a fine line on a list.
  const measure = typed ? parseMeasure(form) : { quantity: null, unit: null };
  if (!name || name.length > 200 || !measure) redirect("/shopping?error=invalid");
  const supabase = await createClient();
  const household = await householdId(supabase);
  done(household !== null && (await addToList(supabase, household, [{ name, ...measure }])));
}

export async function addMissing(form: FormData) {
  const supabase = await createClient();
  const plan = await cookingPlan(supabase, String(form.get("recipeId") ?? ""));
  const household = await householdId(supabase);
  if (!plan || !household) done(false);
  const needs = plan.shortfalls.map((short) => {
    const line = plan.lines[short.line]!;
    return { name: line.name, quantity: short.missing, unit: line.unit };
  });
  done(await addToList(supabase, household, needs));
}

export async function setBought(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("shopping_items")
    .update({ bought: form.get("bought") === "1" })
    .eq("id", String(form.get("id") ?? ""));
  done(!error);
}

export async function removeShoppingItem(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("shopping_items").delete().eq("id", String(form.get("id") ?? ""));
  done(!error);
}

export async function clearBought() {
  const supabase = await createClient();
  const { error } = await supabase.from("shopping_items").delete().eq("bought", true);
  done(!error);
}
