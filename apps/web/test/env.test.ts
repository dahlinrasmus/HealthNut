import { describe, expect, it } from "vitest";
import { projectUrl } from "../lib/env";

describe("projectUrl", () => {
  it.each([
    "https://abc.supabase.co",
    "https://abc.supabase.co/",
    " https://abc.supabase.co/rest/v1/ ",
  ])("normalises %j", (input) => {
    expect(projectUrl(input)).toBe("https://abc.supabase.co");
  });
});
