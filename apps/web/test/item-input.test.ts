import { describe, expect, it } from "vitest";
import { parseAmount, parseEdit, parseNewItem, parseWeights } from "../lib/item-input";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  const base = { name: "Mjölk", quantity: "1,5", unit: "l", location: "fridge" };
  for (const [key, value] of Object.entries({ ...base, ...values })) data.set(key, value);
  return data;
};

describe("parseAmount", () => {
  it("accepts decimal commas and points", () => {
    expect(parseAmount("1,5")).toBe(1.5);
    expect(parseAmount(" 2.25 ")).toBe(2.25);
  });

  it.each(["", "0", "-1", "abc", "1,2,3", "0,0001", "1e3"])("rejects %j", (input) => {
    expect(parseAmount(input)).toBeNull();
  });
});

describe("parseNewItem", () => {
  it("converts to the storage unit", () => {
    expect(parseNewItem(form({}))).toEqual({
      name: "Mjölk", quantity: 1500, unit: "ml", location: "fridge", bestBefore: null,
    });
  });

  it("rejects bad input", () => {
    expect(parseNewItem(form({ name: "  " }))).toBeNull();
    expect(parseNewItem(form({ unit: "cup" }))).toBeNull();
    expect(parseNewItem(form({ location: "garage" }))).toBeNull();
    expect(parseNewItem(form({ bestBefore: "imorgon" }))).toBeNull();
  });
});

describe("parseEdit", () => {
  it("allows zero but not negative or empty quantities", () => {
    expect(parseEdit(form({ quantity: "0" }))?.quantity).toBe(0);
    expect(parseEdit(form({ quantity: "0,5" }))?.quantity).toBe(0.5);
    expect(parseEdit(form({ quantity: "-1" }))).toBeNull();
    expect(parseEdit(form({ quantity: "" }))).toBeNull();
  });
});

describe("parseWeights", () => {
  const form = (gramsPerDl: string, gramsPerPiece: string) => {
    const data = new FormData();
    data.set("gramsPerDl", gramsPerDl);
    data.set("gramsPerPiece", gramsPerPiece);
    return data;
  };

  it("stores grams per dl as grams per ml", () => {
    expect(parseWeights(form("56", ""))).toEqual({ density_g_per_ml: 0.56 });
    expect(parseWeights(form("", "62,5"))).toEqual({ piece_weight_g: 62.5 });
  });

  it("refuses empty or unreasonable values", () => {
    expect(parseWeights(form("", ""))).toBeNull();
    expect(parseWeights(form("5000", ""))).toBeNull();
    expect(parseWeights(form("", "-1"))).toBeNull();
  });
});
