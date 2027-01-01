import { NUTRIENTS, perServing, type Nutrient, type RecipeLine } from "./recipe";

/**
 * Nutrition for what was eaten. A value that is not known for every ingredient
 * is null: a day's sum must not present a partial amount as the whole.
 */
export function eaten(lines: RecipeLine[], servings: number, portions: number): Record<Nutrient, number | null> {
  const sums = perServing(lines, servings);
  const result = {} as Record<Nutrient, number | null>;
  for (const key of NUTRIENTS) {
    result[key] = sums[key].complete ? Math.round(sums[key].amount * portions * 10) / 10 : null;
  }
  return result;
}

/** Sum of the logged values. "complete" is false when an entry lacks the value. */
export function dayTotal(entries: Partial<Record<Nutrient, number | null>>[]) {
  const result = {} as Record<Nutrient, { amount: number; complete: boolean }>;
  for (const key of NUTRIENTS) {
    result[key] = {
      amount: entries.reduce((sum, entry) => sum + (entry[key] ?? 0), 0),
      complete: entries.every((entry) => entry[key] !== null && entry[key] !== undefined),
    };
  }
  return result;
}
