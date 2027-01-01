"use server";

import { applyRemembered, parseReceipt, type Receipt, type RememberedName } from "@healthnut/domain";
import { revalidatePath } from "next/cache";
import { householdId } from "../../lib/household";
import { parseNewItem } from "../../lib/item-input";
import { fingerprint } from "../../lib/receipt-fingerprint";
import { receiptText } from "../../lib/receipt-text";
import { createClient } from "../../lib/supabase";

export type ReadState = {
  receipt?: Receipt;
  fingerprint?: string;
  /** Date of an earlier import of the same receipt. */
  importedAt?: string;
  error?: "file" | "unknown";
};

export async function readReceipt(_previous: ReadState, form: FormData): Promise<ReadState> {
  // Server actions can be called directly, so the sign-in is checked here too.
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const file = form.get("file");
  if (!data.user || !(file instanceof File) || file.size === 0 || file.size > 4_000_000) return { error: "file" };
  try {
    const receipt = parseReceipt(await receiptText(new Uint8Array(await file.arrayBuffer())));
    if (!receipt || receipt.items.length === 0) return { error: "unknown" };

    // Memory is a convenience: without it the receipt is still shown as read.
    const known = await supabase
      .from("receipt_names")
      .select("printed, name, per_count, unit, location")
      .eq("store", receipt.store);
    if (known.error) console.error("reading receipt names failed", known.error.message);
    const names = (known.data ?? []).map((row) => ({
      printed: row.printed as string,
      name: row.name as string,
      perCount: row.per_count === null ? null : Number(row.per_count),
      unit: row.unit as RememberedName["unit"],
      location: row.location as RememberedName["location"],
    }));
    const id = fingerprint(receipt);
    const earlier = await supabase.from("receipt_imports").select("imported_at").eq("fingerprint", id).limit(1);
    if (earlier.error) console.error("reading receipt imports failed", earlier.error.message);
    const importedAt = earlier.data?.[0]?.imported_at as string | undefined;

    return {
      receipt: { ...receipt, items: applyRemembered(receipt.items, names) },
      fingerprint: id,
      ...(importedAt && { importedAt }),
    };
  } catch (error) {
    console.error("reading receipt failed", error instanceof Error ? error.message : "unknown");
    return { error: "file" };
  }
}

export type SaveState = { added?: number; failed?: string[]; duplicate?: boolean };

export async function addReceiptItems(_previous: SaveState, form: FormData): Promise<SaveState> {
  const supabase = await createClient();
  const household = await householdId(supabase);
  const existing = await supabase.from("ingredients").select("id, name");
  const rows = Math.min(Number(form.get("rows")) || 0, 300);
  const date = String(form.get("date") ?? "");
  const purchasedOn = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  const known = new Map((existing.data ?? []).map((i) => [String(i.name).toLocaleLowerCase("sv"), i.id as string]));

  // Claimed before anything is added: of two members importing at the same
  // moment, only one gets through without confirming.
  const id = String(form.get("fingerprint") ?? "");
  let claimed = false;
  if (household && id) {
    const claim = await supabase.from("receipt_imports").insert({ household_id: household, fingerprint: id });
    claimed = !claim.error;
    if (claim.error?.code === "23505" && form.get("again") !== "on") return { duplicate: true };
    if (claim.error && claim.error.code !== "23505") console.error("saving receipt import failed", claim.error.message);
  }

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
    if (result.error) {
      failed.push(label);
      continue;
    }
    added++;

    const store = String(form.get("store") ?? "");
    const printed = String(form.get(`printed-${row}`) ?? "");
    const count = Number(form.get(`count-${row}`));
    if (printed && count > 0) {
      const weighed = form.get(`weighed-${row}`) === "1";
      const saved = await supabase.from("receipt_names").upsert(
        {
          household_id: household,
          store,
          printed,
          name: item.name,
          per_count: weighed ? null : Math.round((item.quantity / count) * 1000) / 1000,
          unit: weighed ? null : item.unit,
          location: item.location,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "household_id,store,printed" },
      );
      // Best effort: the item is already in the pantry.
      if (saved.error) console.error("saving receipt name failed", saved.error.message);
    }
  }
  // Nothing was added, so the receipt is free to be tried again.
  if (claimed && added === 0) await supabase.from("receipt_imports").delete().eq("fingerprint", id);
  revalidatePath("/");
  return { added, failed };
}
