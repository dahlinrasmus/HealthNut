/** Keeps only the origin, so a pasted ".../rest/v1/" address still works. */
export function projectUrl(value: string): string {
  return new URL(value.trim()).origin;
}

export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  return { url: projectUrl(url), key: key.trim() };
}
