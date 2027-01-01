import type { IngredientProperties } from "@healthnut/domain";

/** Database columns to the domain's weights; unknown values are left out. */
export function toWeights(row: { density_g_per_ml?: unknown; piece_weight_g?: unknown } | undefined): IngredientProperties {
  const weights: IngredientProperties = {};
  if (row?.density_g_per_ml) weights.densityGPerMl = Number(row.density_g_per_ml);
  if (row?.piece_weight_g) weights.pieceWeightG = Number(row.piece_weight_g);
  return weights;
}
