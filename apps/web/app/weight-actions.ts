"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseWeights } from "../lib/item-input";
import { createClient } from "../lib/supabase";

export async function saveWeights(form: FormData) {
  const id = (key: string) => encodeURIComponent(String(form.get(key) ?? ""));
  const back = form.get("recipeId") ? `/recipes/${id("recipeId")}` : `/item/${id("itemId")}`;
  const weights = parseWeights(form);
  if (!weights) redirect(`${back}?error=invalid`);

  const supabase = await createClient();
  // Row Level Security only lets a household change its own ingredients.
  const { data, error } = await supabase
    .from("ingredients")
    .update(weights)
    .eq("id", String(form.get("ingredientId") ?? ""))
    .select("id");
  if (error || data.length === 0) redirect(`${back}?error=save`);
  revalidatePath(back);
  redirect(back);
}
