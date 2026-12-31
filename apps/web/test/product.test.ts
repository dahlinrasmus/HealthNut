import { describe, expect, it } from "vitest";
import { parsePackageSize, toProduct } from "../lib/product";

describe("parsePackageSize", () => {
  it.each([
    ["500 g", { amount: 500, unit: "g" }],
    ["1,5 L", { amount: 1500, unit: "ml" }],
    ["6 x 33 cl", { amount: 1980, unit: "ml" }],
    ["400g ℮", { amount: 400, unit: "g" }],
  ])("reads %s", (input, expected) => {
    expect(parsePackageSize(input)).toEqual(expected);
  });

  it.each(["", "ca 2 portioner", "12 st", "0 g"])("gives up on %j", (input) => {
    expect(parsePackageSize(input)).toBeNull();
  });
});

describe("toProduct", () => {
  it("prefers the Swedish name and adds the brand", () => {
    expect(
      toProduct({
        product: {
          product_name: "Milk",
          product_name_sv: "Mellanmjölk",
          brands: "Arla,Arla Ko",
          product_quantity: "1000",
          product_quantity_unit: "ml",
          nutriments: { "energy-kcal_100g": 46, proteins_100g: "3.5" },
        },
      }),
    ).toEqual({ name: "Arla Mellanmjölk", size: { amount: 1000, unit: "ml" }, per100: { kcal: 46, protein: 3.5 } });
  });

  it("leaves unknown values out", () => {
    expect(toProduct({ product: { product_name: "Ris" } })).toEqual({ name: "Ris", size: null, per100: {} });
  });

  it("returns null without a name or product", () => {
    expect(toProduct({ status: 0 })).toBeNull();
    expect(toProduct({ product: { brands: "X" } })).toBeNull();
  });
});
