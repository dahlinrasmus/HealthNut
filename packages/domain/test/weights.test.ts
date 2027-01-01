import { describe, expect, it } from "vitest";
import { pieceWeightOf, volumeWeightOf, weightsFor } from "../src/weights";

describe("volumeWeightOf", () => {
  it("finds listed foods by the start of their name", () => {
    expect(volumeWeightOf("Vetemjöl")).toEqual({ gPerDl: 56, source: "pm" });
    expect(volumeWeightOf("Mellanmjölk 1,5%")?.gPerDl).toBe(99);
    expect(volumeWeightOf("Crème fraiche lätt 13%")?.gPerDl).toBe(98);
    expect(weightsFor("Havregryn fullkorn")).toEqual({ densityGPerMl: 0.39 });
  });

  it("gives nothing rather than a look-alike", () => {
    for (const name of ["Mjölkchoklad", "Mjölkpulver", "Vetemjöl fullkorn", "Vispgrädde vispad", "Farinsocker", "Ris kokt", "Saltgurka", "Paprikapulver"]) {
      expect(volumeWeightOf(name), name).toBeUndefined();
    }
  });
});

describe("USDA weights", () => {
  it("fill the gaps in volume and pieces", () => {
    expect(volumeWeightOf("Strösocker")).toEqual({ gPerDl: 85, source: "usda" });
    expect(volumeWeightOf("Ris långkornigt okokt")?.gPerDl).toBe(78);
    expect(pieceWeightOf("Ägg")?.gPerPiece).toBe(50);
    expect(pieceWeightOf("Lök gul")?.gPerPiece).toBe(110);
  });

  it("does not give pieces of processed food", () => {
    for (const name of ["Tomat krossad konserv", "Äppelmos", "Lök frysvara hackad", "Banan torkad", "Äggnudlar", "Vitlök"]) {
      expect(pieceWeightOf(name), name).toBeUndefined();
    }
  });
});
