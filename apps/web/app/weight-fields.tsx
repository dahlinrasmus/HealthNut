import type { IngredientProperties } from "@healthnut/domain";
import sv from "../messages/sv.json";

const text = (value: number) => String(Math.round(value * 100) / 100).replace(".", ",");

export function WeightFields({ weights = {}, density, piece }: { weights?: IngredientProperties; density: boolean; piece: boolean }) {
  return (
    <>
      {density && (
        <label>
          {sv.weights.perDl}
          <input name="gramsPerDl" inputMode="decimal" defaultValue={weights.densityGPerMl && text(weights.densityGPerMl * 100)} />
        </label>
      )}
      {piece && (
        <label>
          {sv.weights.perPiece}
          <input name="gramsPerPiece" inputMode="decimal" defaultValue={weights.pieceWeightG && text(weights.pieceWeightG)} />
        </label>
      )}
    </>
  );
}
