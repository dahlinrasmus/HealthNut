"use server";

import { isValidBarcode } from "@healthnut/domain";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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
  // One household per user for now; choosing one comes with invitations.
  const household = await supabase.from("households").select("id").order("created_at").limit(1).single();
  if (household.error) redirect("/?error=save");
  const householdId: string = household.data.id;

  const existing = await supabase.from("ingredients").select("id, name");
  if (existing.error) redirect("/?error=save");
  const wanted = item.name.toLocaleLowerCase("sv");
  let ingredientId: string | undefined = existing.data.find(
    (row) => String(row.name).toLocaleLowerCase("sv") === wanted,
  )?.id;

  if (!ingredientId) {
    const created = await supabase
      .from("ingredients")
      .insert({ household_id: householdId, name: item.name })
      .select("id")
      .single();
    if (created.error) redirect("/?error=save");
    ingredientId = created.data.id as string;
  }

  const added = await supabase.rpc("add_inventory_item", {
    p_household_id: householdId,
    p_ingredient_id: ingredientId,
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
    const per100 = await remember(supabase, householdId, barcode, item);
    if (per100) {
      await saveNutrition(supabase, householdId, ingredientId, {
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
      await saveNutrition(supabase, householdId, ingredientId, {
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
    .select("quantity, ingredient_id")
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
    .update({ location: edit.location, best_before: edit.bestBefore })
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
