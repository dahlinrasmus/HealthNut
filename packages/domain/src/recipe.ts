import { convert, dimensionOf, type IngredientProperties, type Unit } from "./units";

export const NUTRIENTS = ["kcal", "protein", "carbs", "fat"] as const;
export type Nutrient = (typeof NUTRIENTS)[number];
export type Nutrients = Partial<Record<Nutrient, number>>;

export interface RecipeLine {
  quantity: number;
  unit: Unit;
  nutrition?: { per100: Nutrients; perUnit: "g" | "ml" } | undefined;
  /** Weights for this ingredient, needed to cross between g, ml and pieces. */
  weights?: IngredientProperties | undefined;
}

/** Which weights are still needed to compare a unit with the other units. */
export function missingWeights(unit: Unit, others: Unit[], weights: IngredientProperties = {}) {
  const crossing = others.filter((other) => dimensionOf(other) !== dimensionOf(unit));
  const involved = new Set(crossing.flatMap((other) => [dimensionOf(unit), dimensionOf(other)]));
  return {
    density: involved.has("volume") && weights.densityGPerMl === undefined,
    piece: involved.has("count") && weights.pieceWeightG === undefined,
  };
}

export interface NutrientSum {
  /** Total of the lines that could be counted. */
  amount: number;
  /** False when a line is missing, so the true total is higher. */
  complete: boolean;
}

/**
 * Nutrition per serving. A line without a value, or in a unit that cannot be
 * converted to the unit of its value, is left out and marks the sum incomplete.
 */
export function perServing(lines: RecipeLine[], servings: number): Record<Nutrient, NutrientSum> {
  const result = {} as Record<Nutrient, NutrientSum>;
  for (const nutrient of NUTRIENTS) {
    let total = 0;
    let complete = lines.length > 0;
    for (const line of lines) {
      const value = line.nutrition?.per100[nutrient];
      const amount = line.nutrition && convert(line.quantity, line.unit, line.nutrition.perUnit, line.weights);
      if (value === undefined || !amount?.ok) complete = false;
      else total += (amount.amount * value) / 100;
    }
    result[nutrient] = { amount: total / servings, complete };
  }
  return result;
}

export type Stock = "enough" | "short" | "missing" | "unknown";

/** Whether the pantry covers a line. Amounts in another dimension give "unknown". */
export function stockOf(
  needed: { quantity: number; unit: Unit },
  lots: { quantity: number; unit: Unit }[],
  weights: IngredientProperties = {},
): Stock {
  let available = 0;
  let unknown = false;
  for (const lot of lots) {
    if (lot.quantity <= 0) continue;
    const converted = convert(lot.quantity, lot.unit, needed.unit, weights);
    if (converted.ok) available += converted.amount;
    else unknown = true;
  }
  if (available >= needed.quantity) return "enough";
  if (unknown) return "unknown";
  return available > 0 ? "short" : "missing";
}
