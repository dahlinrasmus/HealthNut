/** Today's date where the visitor is. Falls back to Swedish time. */
export function today(timeZone: string | null, now = new Date()): string {
  const format = (zone: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(now);
  try {
    return format(timeZone || "Europe/Stockholm");
  } catch {
    return format("Europe/Stockholm");
  }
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
