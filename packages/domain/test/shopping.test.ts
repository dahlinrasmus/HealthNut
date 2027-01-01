import { describe, expect, it } from "vitest";
import { mergeIntoList } from "../src/shopping";

const need = (name: string, quantity: number) => ({ name, quantity, unit: "g" as const });

describe("mergeIntoList", () => {
  it("sums repeated needs and inserts what is new", () => {
    expect(mergeIntoList([], [need("Mjöl", 100), need("mjöl", 50)])).toEqual({ insert: [need("Mjöl", 150)], raise: [] });
  });

  it("raises an existing amount but never stacks it", () => {
    const list = [{ id: "1", ...need("Mjöl", 150) }];
    expect(mergeIntoList(list, [need("Mjöl", 150)])).toEqual({ insert: [], raise: [] });
    expect(mergeIntoList(list, [need("Mjöl", 200)])).toEqual({ insert: [], raise: [{ id: "1", quantity: 200 }] });
  });

  it("keeps different units apart", () => {
    const list = [{ id: "1", ...need("Ägg", 100) }];
    expect(mergeIntoList(list, [{ name: "Ägg", quantity: 2, unit: "st" }]).insert).toHaveLength(1);
  });
});
