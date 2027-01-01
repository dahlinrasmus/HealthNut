import { describe, expect, it } from "vitest";
import { isDay, shiftDay, today } from "../lib/day";

describe("day", () => {
  const evening = new Date("2027-01-01T20:00:00Z");

  it("follows the visitor's time zone", () => {
    expect(today("Asia/Bangkok", evening)).toBe("2027-01-02");
    expect(today(null, evening)).toBe("2027-01-01");
    expect(today("nonsense", evening)).toBe("2027-01-01");
  });

  it("checks and moves dates", () => {
    expect(isDay("2027-02-28")).toBe(true);
    expect(isDay("2027-02-31")).toBe(false);
    expect(isDay("2027-13-01")).toBe(false);
    expect(shiftDay("2027-01-01", -1)).toBe("2026-12-31");
  });
});
