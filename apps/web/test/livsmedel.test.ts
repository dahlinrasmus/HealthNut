import { describe, expect, it } from "vitest";
import { matchFoods, toFoods, toPer100 } from "../lib/livsmedel";

const foods = toFoods({
  livsmedel: [
    { nummer: 1, namn: "Sötpotatis rå", version: "2026-06-29T00:19:12" },
    { nummer: 2, namn: "Potatis kokt m. salt" },
    { nummer: 3, namn: "Potatis rå" },
    { namn: "utan nummer" },
  ],
});

describe("Livsmedelsverket", () => {
  it("reads the list", () => {
    expect(foods).toHaveLength(3);
    expect(foods[0]).toEqual({ number: 1, name: "Sötpotatis rå", version: "2026-06-29" });
  });

  it("ranks names that start with the word first", () => {
    expect(matchFoods(foods, "potatis").map((f) => f.number)).toEqual([3, 2, 1]);
    expect(matchFoods(foods, "rå potatis").map((f) => f.number)).toContain(3);
    expect(matchFoods(foods, "  ")).toEqual([]);
  });

  it("picks kilocalories, not kilojoules", () => {
    expect(
      toPer100([
        { euroFIRkod: "ENERC", enhet: "kJ", varde: 300 },
        { euroFIRkod: "ENERC", enhet: "kcal", varde: 72 },
        { euroFIRkod: "PROT", enhet: "g", varde: 1.8 },
      ]),
    ).toEqual({ kcal: 72, protein: 1.8 });
  });
});
