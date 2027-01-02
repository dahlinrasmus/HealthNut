"use server";

import { isValidBarcode } from "@healthnut/domain";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { householdId, ingredientId } from "../lib/household";
import { parseAmount, parseEdit, parseNewItem } from "../lib/item-input";
import { getFood } from "../lib/livsmedel";
import { saveNutrition } from "../lib/nutrition";
import { remember } from "../lib/remembered";
import { createClient } from "../lib/supabase";

/** Logs the cause and shows its code, which is safe to display. */
function authFailed(message: string, error: { code?: string | undefined; status?: number | undefined; message: string }): never {
  console.error("auth failed", error.status, error.code, error.message);
  const code = error.code ?? String(error.status ?? "unknown");
  redirect(`/login?message=${message}&code=${encodeURIComponent(code)}`);
}

export async function signIn(form: FormData) {
  const supabase = await createClient();
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");

  if (form.get("intent") === "signup") {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) authFailed("signupFailed", error);
    if (!data.session) redirect("/login?message=confirmEmail");
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) authFailed("signInFailed", error);
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function addItem(form: FormData) {
  const item = parseNewItem(form);
  const source = form.get("source") === "barcode" ? "barcode" : "manual";
  if (!item) redirect("/?error=invalid");

  const supabase = await createClient();
  const household = await householdId(supabase);
  const ingredient = household && (await ingredientId(supabase, household, item.name));
  if (!household || !ingredient) redirect("/?error=save");

  const added = await supabase.rpc("add_inventory_item", {
    p_household_id: household,
    p_ingredient_id: ingredient,
    p_quantity: item.quantity,
    p_unit: item.unit,
    p_location: item.location,
    p_source: source,
    p_best_before: item.bestBefore,
  });
  if (added.error) redirect("/?error=save");

  const barcode = String(form.get("barcode") ?? "");
  const foodNumber = Number(form.get("foodNumber") ?? "");
  if (isValidBarcode(barcode)) {
    const per100 = await remember(supabase, household, barcode, item);
    if (per100) {
      await saveNutrition(supabase, household, ingredient, {
        per_100: per100,
        per_unit: item.unit === "ml" ? "ml" : "g",
        source: "openfoodfacts",
        source_ref: barcode,
      });
    }
  } else if (Number.isInteger(foodNumber) && foodNumber > 0) {
    // Fetched again here so the stored values cannot be edited in the browser.
    const food = await getFood(foodNumber);
    if (food) {
      await saveNutrition(supabase, household, ingredient, {
        per_100: food.per100,
        per_unit: "g",
        source: "livsmedelsverket",
        source_ref: String(food.number),
        source_version: food.version,
      });
    }
  }
  revalidatePath("/");
  // Back to the camera, so a bag of groceries can be scanned in one go.
  redirect(source === "barcode" ? "/scan?added=1" : "/");
}

/** Removes some or all of a lot, as used up or thrown away. */
export async function removeFromItem(form: FormData) {
  const itemId = String(form.get("itemId") ?? "");
  const type = form.get("intent") === "discarded" ? "discarded" : "consumed";
  const typed = String(form.get("amount") ?? "").trim();
  // An empty amount means everything that is left.
  const amount = typed ? parseAmount(typed) : parseAmount(String(form.get("remaining") ?? ""));
  if (amount === null) redirect("/?error=invalid");

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_inventory_change", {
    p_item_id: itemId,
    p_delta: -amount,
    p_type: type,
  });
  if (error) redirect(error.message.includes("insufficient_quantity") ? "/?error=tooMuch" : "/?error=save");
  revalidatePath("/");
  redirect("/");
}

/** Corrects a lot. A changed quantity is recorded in the history. */
export async function updateItem(form: FormData) {
  const itemId = String(form.get("itemId") ?? "");
  const back = `/item/${encodeURIComponent(itemId)}`;
  const edit = parseEdit(form);
  if (!edit) redirect(`${back}?error=invalid`);

  const supabase = await createClient();
  const current = await supabase
    .from("inventory_items")
    .select("quantity, ingredient_id, best_before")
    .eq("id", itemId)
    .single();
  if (current.error) redirect(`${back}?error=save`);

  const delta = Math.round((edit.quantity - Number(current.data.quantity)) * 1000) / 1000;
  if (delta !== 0) {
    const corrected = await supabase.rpc("record_inventory_change", {
      p_item_id: itemId,
      p_delta: delta,
      p_type: "correction",
    });
    if (corrected.error) redirect(`${back}?error=save`);
  }

  const placed = await supabase
    .from("inventory_items")
    .update({
      location: edit.location,
      best_before: edit.bestBefore,
      // A date typed by the user is no longer an estimate.
      ...(edit.bestBefore !== current.data.best_before && { best_before_estimated: false }),
    })
    .eq("id", itemId);
  // Shared catalog names are protected by Row Level Security and stay unchanged.
  const renamed = await supabase
    .from("ingredients")
    .update({ name: edit.name })
    .eq("id", current.data.ingredient_id);
  if (placed.error || renamed.error) redirect(`${back}?error=save`);

  revalidatePath("/");
  redirect("/");
}
