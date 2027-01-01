import { describe, expect, it } from "vitest";
import { volumeWeightOf, weightsFor } from "../src/weights";

describe("volumeWeightOf", () => {
  it("finds listed foods by the start of their name", () => {
    expect(volumeWeightOf("Vetemjöl")).toEqual({ gPerDl: 56, source: "pm" });
    expect(volumeWeightOf("Mellanmjölk 1,5%")?.gPerDl).toBe(99);
    expect(volumeWeightOf("Crème fraiche lätt 13%")?.gPerDl).toBe(98);
    expect(weightsFor("Havregryn fullkorn")).toEqual({ densityGPerMl: 0.39 });
  });

  it("gives nothing rather than a look-alike", () => {
    for (const name of ["Smörgåsrån", "Mjölkchoklad", "Mjölkpulver", "Vetemjöl fullkorn", "Vispgrädde vispad", "Strösocker", "Ägg"]) {
      expect(volumeWeightOf(name), name).toBeUndefined();
    }
  });
});
