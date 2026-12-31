import { describe, expect, it } from "vitest";
import { isValidBarcode } from "../src";

describe("isValidBarcode", () => {
  it.each(["4006381333931", "73513537", "036000291452"])("accepts %s", (code) => {
    expect(isValidBarcode(code)).toBe(true);
  });

  it.each(["4006381333932", "1234", "400638133393a", "", "../../etc"])("rejects %j", (code) => {
    expect(isValidBarcode(code)).toBe(false);
  });
});
