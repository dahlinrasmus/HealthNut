import { describe, expect, it } from "vitest";
import { applyRemembered, parseReceipt } from "../src/receipt";

// Shortened from real receipts; no card or member numbers.
const ica = `ICA Supermarket Perstorp
2026-12-04
Beskrivning Artikelnummer Pris Mängd Summa(SEK)
*Blandade Bönor 1358613 14,00 1,00 st 15,05
Gröna linser 2f28kr -2,10
Gul lök ICA 1282116 11,30 0,52 kg 5,88
Mellanmjölk lf 1487070 23,95 2,00 st 47,90
*Pant 3,00 2 6,00
Betalat 72,73
Moms % Moms Netto Brutto`;

const willys = `========== Start Självscanning ===========
ÄPPLE GRANNY SMITH 22,54
PAPPKASSE BRUN 3,90
VISPGRÄDDE L/FR 2st*32,50 65,00
MELLANMJÖLK L/FR1,5L 20,90
BACON 3P 420G 39,90
2 * Willys Plus:JUICE -12,14
+PANT ENG PET <=1L 2st*2,00 4,00
Rabatt:PÅLÄGG -9,80
========== Slut Självscanning ===========
Totalt 6 varor
Totalt 134,30 SEK
2026-09-13 12:04`;

describe("parseReceipt", () => {
  it("reads ICA lines, weights and counts", () => {
    const receipt = parseReceipt(ica)!;
    expect(receipt).toMatchObject({ store: "ica", date: "2026-12-04", matchesTotal: true });
    expect(receipt.items.map((i) => [i.name, i.quantity, i.unit, i.location])).toEqual([
      ["Blandade Bönor", 1, "st", "pantry"],
      ["Gul lök ICA", 520, "g", "pantry"],
      ["Mellanmjölk lf", 2, "st", "fridge"],
    ]);
  });

  it("reads Willys lines and package sizes, and marks non-food", () => {
    const receipt = parseReceipt(willys)!;
    expect(receipt).toMatchObject({ store: "willys", date: "2026-09-13", matchesTotal: true });
    expect(receipt.items.map((i) => [i.name, i.quantity, i.unit, i.food])).toEqual([
      ["Äpple granny smith", 1, "st", true],
      ["Pappkasse brun", 1, "st", false],
      ["Vispgrädde l/fr", 2, "st", true],
      ["Mellanmjölk l/fr1,5l", 1500, "ml", true],
      ["Bacon 3p 420g", 420, "g", true],
    ]);
  });

  it("reports a total that does not add up, and refuses other text", () => {
    expect(parseReceipt(ica.replace("Betalat 72,73", "Betalat 99,00"))!.matchesTotal).toBe(false);
    expect(parseReceipt("Hej\nDetta är inget kvitto 12,00")).toBeNull();
  });
});

describe("applyRemembered", () => {
  it("uses the confirmed size per package, but keeps a printed weight", () => {
    const items = applyRemembered(parseReceipt(ica)!.items, [
      { printed: "Mellanmjölk lf", name: "Mellanmjölk", perCount: 1500, unit: "ml", location: "fridge" },
      { printed: "Gul lök ICA", name: "Gul lök", perCount: null, unit: null, location: "pantry" },
    ]);
    expect(items.map((i) => [i.name, i.quantity, i.unit, i.remembered ?? false])).toEqual([
      ["Blandade Bönor", 1, "st", false],
      ["Gul lök", 520, "g", true],
      ["Mellanmjölk", 3000, "ml", true],
    ]);
  });
});
