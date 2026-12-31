export type Expiry = "passed" | "soon" | "ok" | "none";

/** Compares calendar dates given as YYYY-MM-DD. "soon" includes today. */
export function expiryOf(bestBefore: string | null, today: string, soonDays = 3): Expiry {
  if (!bestBefore) return "none";
  const days = (Date.parse(bestBefore) - Date.parse(today)) / 86_400_000;
  if (Number.isNaN(days)) return "none";
  if (days < 0) return "passed";
  return days <= soonDays ? "soon" : "ok";
}
