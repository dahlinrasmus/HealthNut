import { describe, expect, it } from "vitest";
import { planCooking, type Lot } from "../src/cook";

const lot = (id: string, quantity: number, bestBefore: string | null, unit: Lot["unit"] = "g"): Lot => ({
  id,
  ingredientId: "a",
  quantity,
  unit,
  bestBefore,
});

describe("planCooking", () => {
  it("uses what expires first and spills over to the next lot", () => {
    const plan = planCooking(
      [{ ingredientId: "a", quantity: 300, unit: "g" }],
      [lot("later", 500, null), lot("soon", 200, "2027-01-03")],
    );
    expect(plan).toEqual({ takes: [{ lotId: "soon", amount: 200 }, { lotId: "later", amount: 100 }], shortfalls: [] });
  });

  it("converts with fixed weights and shares a lot between lines", () => {
    const line = { ingredientId: "a", quantity: 2, unit: "st" as const, weights: { pieceWeightG: 50 } };
    const plan = planCooking([line, line], [lot("x", 150, null)]);
    expect(plan.takes).toEqual([{ lotId: "x", amount: 150 }]);
    expect(plan.shortfalls).toEqual([{ line: 1, missing: 1 }]);
  });

  it("leaves other foods and unconvertible units alone", () => {
    const plan = planCooking(
      [{ ingredientId: "a", quantity: 100, unit: "g" }],
      [lot("pieces", 3, null, "st"), { ...lot("other", 900, null), ingredientId: "b" }],
    );
    expect(plan).toEqual({ takes: [], shortfalls: [{ line: 0, missing: 100 }] });
  });
});
