import { describe, expect, it } from "vitest";
import { baseUnitOf, convert, isUnit } from "../src";

const value = (amount: number) => ({ ok: true, amount });
const error = (code: string) => ({ ok: false, error: code });

describe("convert", () => {
  it("converts within mass", () => {
    expect(convert(1.5, "kg", "g")).toEqual(value(1500));
    expect(convert(3, "hg", "kg")).toEqual(value(0.3));
  });

  it("converts Swedish kitchen volumes", () => {
    expect(convert(1, "msk", "ml")).toEqual(value(15));
    expect(convert(3, "tsk", "msk")).toEqual(value(1));
    expect(convert(1, "l", "dl")).toEqual(value(10));
  });

  it("converts volume to mass with density", () => {
    expect(convert(2, "dl", "g", { densityGPerMl: 0.6 })).toEqual(value(120));
    expect(convert(120, "g", "dl", { densityGPerMl: 0.6 })).toEqual(value(2));
  });

  it("converts pieces to mass and volume", () => {
    expect(convert(3, "st", "g", { pieceWeightG: 60 })).toEqual(value(180));
    expect(convert(1, "st", "ml", { pieceWeightG: 60, densityGPerMl: 1.2 })).toEqual(value(50));
  });

  it("refuses to guess missing ingredient properties", () => {
    expect(convert(1, "dl", "g")).toEqual(error("missing-density"));
    expect(convert(1, "st", "g")).toEqual(error("missing-piece-weight"));
    expect(convert(1, "st", "ml", { pieceWeightG: 60 })).toEqual(error("missing-density"));
  });

  it("rejects invalid input", () => {
    expect(convert(-1, "g", "kg")).toEqual(error("invalid-amount"));
    expect(convert(Number.NaN, "g", "kg")).toEqual(error("invalid-amount"));
    expect(convert(1, "dl", "g", { densityGPerMl: 0 })).toEqual(error("invalid-property"));
  });

  it("keeps zero and survives a round trip", () => {
    expect(convert(0, "kg", "g")).toEqual(value(0));
    expect(convert(0.1 + 0.2, "g", "g")).toEqual(value(0.3));
    expect(convert(250, "g", "kg")).toEqual(value(0.25));
    expect(convert(0.25, "kg", "g")).toEqual(value(250));
  });
});

describe("unit helpers", () => {
  it("recognises known units only", () => {
    expect(isUnit("dl")).toBe(true);
    expect(isUnit("cup")).toBe(false);
    expect(isUnit("toString")).toBe(false);
  });

  it("names the base unit used for storage", () => {
    expect(baseUnitOf("kg")).toBe("g");
    expect(baseUnitOf("msk")).toBe("ml");
    expect(baseUnitOf("st")).toBe("st");
  });
});
