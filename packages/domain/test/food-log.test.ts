import { describe, expect, it } from "vitest";
import { dayTotal, eaten } from "../src/food-log";

const rice = { per100: { kcal: 350, protein: 7 }, perUnit: "g" as const };

describe("eaten", () => {
  it("scales by portions and leaves unknown values empty", () => {
    expect(eaten([{ quantity: 200, unit: "g", nutrition: rice }], 4, 2)).toEqual({ kcal: 350, protein: 7, carbs: null, fat: null });
    expect(eaten([{ quantity: 2, unit: "st", nutrition: rice }], 1, 1).kcal).toBeNull();
  });
});

describe("dayTotal", () => {
  it("says when the sum is only a minimum", () => {
    expect(dayTotal([{ kcal: 300 }, { kcal: null }]).kcal).toEqual({ amount: 300, complete: false });
    expect(dayTotal([{ kcal: 300 }, { kcal: 200 }]).kcal).toEqual({ amount: 500, complete: true });
  });
});
