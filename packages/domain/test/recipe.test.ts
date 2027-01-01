import { describe, expect, it } from "vitest";
import { missingWeights, perServing, stockOf } from "../src/recipe";

const potato = { per100: { kcal: 80, protein: 2 }, perUnit: "g" as const };

describe("perServing", () => {
  it("adds up the lines and divides by servings", () => {
    const sum = perServing(
      [
        { quantity: 500, unit: "g", nutrition: potato },
        { quantity: 200, unit: "ml", nutrition: { per100: { kcal: 50, protein: 3 }, perUnit: "ml" } },
      ],
      2,
    );
    expect(sum.kcal).toEqual({ amount: 250, complete: true });
    expect(sum.protein).toEqual({ amount: 8, complete: true });
    expect(sum.fat.complete).toBe(false);
  });

  it("does not guess across units or for unknown foods", () => {
    const sum = perServing(
      [
        { quantity: 100, unit: "g", nutrition: potato },
        { quantity: 2, unit: "st", nutrition: potato },
        { quantity: 100, unit: "g" },
      ],
      1,
    );
    expect(sum.kcal).toEqual({ amount: 80, complete: false });
  });

  it("is incomplete without ingredients", () => {
    expect(perServing([], 4).kcal.complete).toBe(false);
  });
});

describe("stockOf", () => {
  const need = { quantity: 300, unit: "g" as const };

  it("compares the total of all lots", () => {
    expect(stockOf(need, [{ quantity: 200, unit: "g" }, { quantity: 100, unit: "g" }])).toBe("enough");
    expect(stockOf(need, [{ quantity: 200, unit: "g" }])).toBe("short");
    expect(stockOf(need, [{ quantity: 0, unit: "g" }])).toBe("missing");
    expect(stockOf(need, [{ quantity: 2, unit: "st" }])).toBe("unknown");
  });
});

describe("ingredient weights", () => {
  it("let volumes and pieces count", () => {
    const sum = perServing(
      [
        { quantity: 200, unit: "ml", nutrition: potato, weights: { densityGPerMl: 0.6 } },
        { quantity: 2, unit: "st", nutrition: potato, weights: { pieceWeightG: 90 } },
      ],
      1,
    );
    expect(sum.kcal).toEqual({ amount: 240, complete: true });
    expect(stockOf({ quantity: 2, unit: "st" }, [{ quantity: 200, unit: "g" }], { pieceWeightG: 90 })).toBe("enough");
  });

  it("are asked for only when units differ", () => {
    expect(missingWeights("g", ["g"])).toEqual({ density: false, piece: false });
    expect(missingWeights("ml", ["g"])).toEqual({ density: true, piece: false });
    expect(missingWeights("ml", ["st"])).toEqual({ density: true, piece: true });
    expect(missingWeights("st", ["g"], { pieceWeightG: 60 })).toEqual({ density: false, piece: false });
  });
});
