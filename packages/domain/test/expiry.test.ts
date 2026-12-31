import { describe, expect, it } from "vitest";
import { expiryOf } from "../src";

describe("expiryOf", () => {
  it.each([
    ["2026-12-30", "passed"],
    ["2026-12-31", "soon"],
    ["2027-01-03", "soon"],
    ["2027-01-04", "ok"],
    [null, "none"],
    ["nonsense", "none"],
  ] as const)("classifies %s as %s", (date, expected) => {
    expect(expiryOf(date, "2026-12-31")).toBe(expected);
  });
});
