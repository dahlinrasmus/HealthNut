import { parseReceipt } from "@healthnut/domain";
import { describe, expect, it } from "vitest";
import { fingerprint } from "../lib/receipt-fingerprint";

const receipt = (date: string) =>
  parseReceipt(`ICA Supermarket
${date}
Beskrivning Artikelnummer Pris Mängd Summa(SEK)
Mellanmjölk 1487070 23,95 2,00 st 47,90
Betalat 47,90`)!;

describe("fingerprint", () => {
  it("is stable for a receipt and differs between purchases", () => {
    expect(fingerprint(receipt("2026-12-04"))).toBe(fingerprint(receipt("2026-12-04")));
    expect(fingerprint(receipt("2026-12-04"))).not.toBe(fingerprint(receipt("2026-12-05")));
  });
});
