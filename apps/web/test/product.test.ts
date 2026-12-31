import { describe, expect, it } from "vitest";
import { parsePackageSize, searchTerms, toProduct, toSearchHits } from "../lib/product";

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

describe("toSearchHits", () => {
  it("drops unusable results and lists those with calories first", () => {
    const hits = toSearchHits({
      hits: [
        { code: "4006381333931", product_name: "Utan kalorier" },
        { code: "73513537", product_name: "Med kalorier", nutriments: { "energy-kcal_100g": 40 } },
        { code: "123", product_name: "Ogiltig kod" },
        { code: "036000291452" },
        null,
      ],
    });
    expect(hits.map((hit) => hit.name)).toEqual(["Med kalorier", "Utan kalorier"]);
  });

  it("handles an unexpected response", () => {
    expect(toSearchHits({})).toEqual([]);
    expect(toSearchHits(null)).toEqual([]);
  });
});

describe("search input and hits", () => {
  it("removes query operators", () => {
    expect(searchTerms('mjölk: "3%" (eko) OR countries:x')).toBe("mjölk 3% eko or countries x");
    expect(searchTerms("+-()")).toBe("");
  });

  it("reads brands given as a list", () => {
    expect(toProduct({ product: { product_name: "Mellanmjölk", brands: ["Skånemejerier"] } })?.name)
      .toBe("Skånemejerier Mellanmjölk");
  });
});
