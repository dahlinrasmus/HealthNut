import { describe, expect, it } from "vitest";
import { parseAmount, parseNewItem } from "../lib/item-input";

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
