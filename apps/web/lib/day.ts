/** Today's date where the visitor is. Falls back to Swedish time. */
export function today(timeZone: string | null, now = new Date()): string {
  const format = (zone: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(now);
  try {
    return format(timeZone || "Europe/Stockholm");
  } catch {
    return format("Europe/Stockholm");
  }
}

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];

/** The meal suggested in the form, from the visitor's local hour. */
export function mealNow(timeZone: string | null, now = new Date()): Meal {
  const hourIn = (zone: string) =>
    Number(new Intl.DateTimeFormat("sv-SE", { timeZone: zone, hour: "2-digit", hourCycle: "h23" }).format(now));
  let hour: number;
  try {
    hour = hourIn(timeZone || "Europe/Stockholm");
  } catch {
    hour = hourIn("Europe/Stockholm");
  }
  if (hour >= 5 && hour < 10) return "breakfast";
  if (hour >= 11 && hour < 14) return "lunch";
  if (hour >= 17 && hour < 21) return "dinner";
  return "snack";
}

export function isDay(value: string): boolean {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // Rejects days such as 31 February, which would otherwise roll over.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function shiftDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
