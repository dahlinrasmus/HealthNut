import { convert, type IngredientProperties, type Unit } from "./units";

export interface CookLine {
  ingredientId: string;
  quantity: number;
  unit: Unit;
  weights?: IngredientProperties | undefined;
}

export interface Lot {
  id: string;
  ingredientId: string;
  quantity: number;
  unit: Unit;
  bestBefore: string | null;
}

export interface CookPlan {
  /** What to take from each lot, in the lot's own unit. */
  takes: { lotId: string; amount: number }[];
  /** What the pantry cannot cover, per recipe line. */
  shortfalls: { line: number; missing: number }[];
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/** Uses the lots that expire first. Lots in a unit that cannot be converted are left alone. */
export function planCooking(lines: CookLine[], lots: Lot[]): CookPlan {
  const left = new Map(lots.map((lot) => [lot.id, lot.quantity]));
  const taken = new Map<string, number>();
  const shortfalls: CookPlan["shortfalls"] = [];
  const ordered = [...lots].sort((a, b) => (a.bestBefore ?? "9999").localeCompare(b.bestBefore ?? "9999"));

  lines.forEach((line, index) => {
    let need = line.quantity;
    for (const lot of ordered) {
      if (need <= 0.001) break;
      const remaining = left.get(lot.id)!;
      if (lot.ingredientId !== line.ingredientId || remaining <= 0) continue;
      const available = convert(remaining, lot.unit, line.unit, line.weights);
      if (!available.ok) continue;

      let amount = remaining;
      if (available.amount > need) {
        const part = convert(need, line.unit, lot.unit, line.weights);
        if (!part.ok) continue;
        amount = Math.min(round(part.amount), remaining);
      }
      need -= Math.min(need, available.amount);
      if (amount <= 0) continue;
      left.set(lot.id, round(remaining - amount));
      taken.set(lot.id, round((taken.get(lot.id) ?? 0) + amount));
    }
    if (need > 0.001) shortfalls.push({ line: index, missing: round(need) });
  });

  return { takes: [...taken].map(([lotId, amount]) => ({ lotId, amount })), shortfalls };
}
