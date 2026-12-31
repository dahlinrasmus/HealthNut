import { baseUnitOf, convert, isUnit } from "@healthnut/domain";

export const LOCATIONS = ["fridge", "freezer", "pantry"] as const;
export type Location = (typeof LOCATIONS)[number];

export interface NewItem {
  name: string;
  quantity: number;
  unit: "g" | "ml" | "st";
  location: Location;
  bestBefore: string | null;
}

/** Accepts Swedish decimal commas. Returns null unless the number is positive. */
export function parseAmount(text: string): number | null {
  const normalised = text.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalised)) return null;
  const value = Number(normalised);
  // The database keeps three decimals, so smaller amounts would become zero.
  return value >= 0.001 && value < 1e9 ? value : null;
}

/** Validates the add form and converts the amount to the storage unit. */
export function parseNewItem(form: FormData): NewItem | null {
  const text = (key: string) => String(form.get(key) ?? "").trim();
  const name = text("name");
  const amount = parseAmount(text("quantity"));
  const unit = text("unit");
  const location = LOCATIONS.find((l) => l === text("location"));
  const bestBefore = text("bestBefore");

  if (!name || name.length > 200 || amount === null || !isUnit(unit) || !location) return null;
  if (bestBefore && !/^\d{4}-\d{2}-\d{2}$/.test(bestBefore)) return null;

  const stored = baseUnitOf(unit);
  const converted = convert(amount, unit, stored);
  if (!converted.ok) return null;

  return { name, quantity: converted.amount, unit: stored, location, bestBefore: bestBefore || null };
}

/** Validates the edit form. Unlike a new item, the quantity may be zero. */
export function parseEdit(form: FormData) {
  const text = (key: string) => String(form.get(key) ?? "").trim();
  const name = text("name");
  const quantity = /^0([.,]0+)?$/.test(text("quantity")) ? 0 : parseAmount(text("quantity"));
  const location = LOCATIONS.find((l) => l === text("location"));
  const bestBefore = text("bestBefore");

  if (!name || name.length > 200 || quantity === null || !location) return null;
  if (bestBefore && !/^\d{4}-\d{2}-\d{2}$/.test(bestBefore)) return null;
  return { name, quantity, location, bestBefore: bestBefore || null };
}
