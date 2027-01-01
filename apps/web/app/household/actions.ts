"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase";

const KNOWN = ["invalid_code", "has_members", "already_member"];

function fail(message: string): never {
  console.error("household change failed", message);
  redirect(`/household?error=${KNOWN.includes(message) ? message : "save"}`);
}

export async function createInvite() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_invite");
  if (error) fail(error.message);
  redirect(`/household?code=${encodeURIComponent(data as string)}`);
}

export async function joinHousehold(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("join_household", { p_code: String(form.get("code") ?? "").slice(0, 40) });
  if (error) fail(error.message);
  // Everything shown elsewhere now belongs to another household.
  revalidatePath("/", "layout");
  redirect("/household");
}

export async function removeMember(form: FormData) {
  const supabase = await createClient();
  const user = String(form.get("userId") ?? "");
  const { error } = await supabase.rpc("remove_member", user ? { p_user: user } : {});
  if (error) fail(error.message);
  revalidatePath("/", "layout");
  redirect("/household");
}
