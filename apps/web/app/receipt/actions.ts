"use server";

import { parseReceipt, type Receipt } from "@healthnut/domain";
import { revalidatePath } from "next/cache";
import { householdId } from "../../lib/household";
import { parseNewItem } from "../../lib/item-input";
import { receiptText } from "../../lib/receipt-text";
import { createClient } from "../../lib/supabase";

export type ReadState = { receipt?: Receipt; error?: "file" | "unknown" };

export async function readReceipt(_previous: ReadState, form: FormData): Promise<ReadState> {
  // Server actions can be called directly, so the sign-in is checked here too.
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const file = form.get("file");
  if (!data.user || !(file instanceof File) || file.size === 0 || file.size > 4_000_000) return { error: "file" };
  try {
    const receipt = parseReceipt(await receiptText(new Uint8Array(await file.arrayBuffer())));
    return receipt && receipt.items.length > 0 ? { receipt } : { error: "unknown" };
  } catch (error) {
    console.error("reading receipt failed", error instanceof Error ? error.message : "unknown");
    return { error: "file" };
  }
}

export type SaveState = { added?: number; failed?: string[] };

export async function addReceiptItems(_previous: SaveState, form: FormData): Promise<SaveState> {
  const supabase = await createClient();
  const household = await householdId(supabase);
  const existing = await supabase.from("ingredients").select("id, name");
  const rows = Math.min(Number(form.get("rows")) || 0, 300);
  const date = String(form.get("date") ?? "");
  const purchasedOn = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  const known = new Map((existing.data ?? []).map((i) => [String(i.name).toLocaleLowerCase("sv"), i.id as string]));

  let added = 0;
  const failed: string[] = [];
  for (let row = 0; row < rows; row++) {
    if (form.get(`include-${row}`) !== "on") continue;
    const fields = new FormData();
    for (const key of ["name", "quantity", "unit", "location"]) fields.set(key, String(form.get(`${key}-${row}`) ?? ""));
    const item = parseNewItem(fields);
    const label = String(fields.get("name"));
    if (!item || !household || existing.error) {
      failed.push(label);
      continue;
    }

    const key = item.name.toLocaleLowerCase("sv");
    let ingredient = known.get(key);
    if (!ingredient) {
      const created = await supabase.from("ingredients").insert({ household_id: household, name: item.name }).select("id").single();
      if (created.error) {
        failed.push(label);
        continue;
      }
      ingredient = created.data.id as string;
      known.set(key, ingredient);
    }
    const result = await supabase.rpc("add_inventory_item", {
      p_household_id: household,
      p_ingredient_id: ingredient,
      p_quantity: item.quantity,
      p_unit: item.unit,
      p_location: item.location,
      p_source: "receipt",
      p_purchased_on: purchasedOn,
    });
    if (result.error) failed.push(label);
    else added++;
  }
  revalidatePath("/");
  return { added, failed };
}
