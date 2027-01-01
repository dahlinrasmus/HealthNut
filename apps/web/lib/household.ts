import type { SupabaseClient } from "@supabase/supabase-js";

/** One household per user for now; choosing one comes with invitations. */
export async function householdId(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase.from("households").select("id").order("created_at").limit(1).single();
  if (error) console.error("reading household failed", error.message);
  return (data?.id as string | undefined) ?? null;
}

/** Finds an ingredient by name, ignoring case, or creates it for the household. */
export async function ingredientId(supabase: SupabaseClient, household: string, name: string): Promise<string | null> {
  const existing = await supabase.from("ingredients").select("id, name");
  if (existing.error) return null;
  const wanted = name.toLocaleLowerCase("sv");
  const match = existing.data.find((row) => String(row.name).toLocaleLowerCase("sv") === wanted);
  if (match) return match.id as string;

  const created = await supabase.from("ingredients").insert({ household_id: household, name }).select("id").single();
  return created.error ? null : (created.data.id as string);
}
