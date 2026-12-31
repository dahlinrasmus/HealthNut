/**
 * Unit handling for pantry quantities.
 *
 * Every amount belongs to one dimension and is stored in that dimension's base
 * unit: grams (mass), millilitres (volume) or pieces (count). Crossing
 * dimensions needs a property of the specific ingredient. When that property is
 * unknown the conversion fails; it is never guessed.
 */

const UNITS = {
  mg: { dimension: "mass", factor: 0.001 },
  g: { dimension: "mass", factor: 1 },
  hg: { dimension: "mass", factor: 100 },
  kg: { dimension: "mass", factor: 1000 },
  krm: { dimension: "volume", factor: 1 },
  tsk: { dimension: "volume", factor: 5 },
  msk: { dimension: "volume", factor: 15 },
  ml: { dimension: "volume", factor: 1 },
  cl: { dimension: "volume", factor: 10 },
  dl: { dimension: "volume", factor: 100 },
  l: { dimension: "volume", factor: 1000 },
  st: { dimension: "count", factor: 1 },
} as const;

export type Unit = keyof typeof UNITS;
export type Dimension = (typeof UNITS)[Unit]["dimension"];

export interface IngredientProperties {
  /** Grams per millilitre. */
  densityGPerMl?: number;
  /** Average weight of one piece, in grams. */
  pieceWeightG?: number;
}

export type ConversionError =
  | "invalid-amount"
  | "invalid-property"
  | "missing-density"
  | "missing-piece-weight";

export type Conversion =
  | { ok: true; amount: number }
  | { ok: false; error: ConversionError };

export function isUnit(value: string): value is Unit {
  return Object.hasOwn(UNITS, value);
}

export function dimensionOf(unit: Unit): Dimension {
  return UNITS[unit].dimension;
}

export function baseUnitOf(unit: Unit): "g" | "ml" | "st" {
  const base = { mass: "g", volume: "ml", count: "st" } as const;
  return base[dimensionOf(unit)];
}

/** Removes binary floating point noise, e.g. 0.30000000000000004 -> 0.3. */
function clean(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

const isPositive = (value: number) => Number.isFinite(value) && value > 0;

export function convert(
  amount: number,
  from: Unit,
  to: Unit,
  ingredient: IngredientProperties = {},
): Conversion {
  if (!Number.isFinite(amount) || amount < 0) return fail("invalid-amount");

  const source = UNITS[from];
  const target = UNITS[to];
  const base = amount * source.factor;

  if (source.dimension === target.dimension) {
    return { ok: true, amount: clean(base / target.factor) };
  }

  // Go through grams: source dimension -> grams -> target dimension.
  const sourceRatio = gramsPerBaseUnit(source.dimension, ingredient);
  if (!sourceRatio.ok) return sourceRatio;
  const targetRatio = gramsPerBaseUnit(target.dimension, ingredient);
  if (!targetRatio.ok) return targetRatio;

  const grams = base * sourceRatio.amount;
  return { ok: true, amount: clean(grams / targetRatio.amount / target.factor) };
}

function gramsPerBaseUnit(
  dimension: Dimension,
  { densityGPerMl, pieceWeightG }: IngredientProperties,
): Conversion {
  if (dimension === "mass") return { ok: true, amount: 1 };
  const value = dimension === "volume" ? densityGPerMl : pieceWeightG;
  if (value === undefined) {
    return fail(dimension === "volume" ? "missing-density" : "missing-piece-weight");
  }
  return isPositive(value) ? { ok: true, amount: value } : fail("invalid-property");
}

function fail(error: ConversionError): Conversion {
  return { ok: false, error };
}
