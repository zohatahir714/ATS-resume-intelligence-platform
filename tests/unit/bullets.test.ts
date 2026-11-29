import { describe, expect, it } from "vitest";

import { extractBullets } from "@/core/parsing/bullets";

describe("extractBullets", () => {
  it("extracts marked bullets and strips markers", () => {
    expect(extractBullets("- a\n- b\n- c")).toEqual(["a", "b", "c"]);
  });

  it("handles mixed markers", () => {
    expect(extractBullets("- a\n* b\n• c")).toEqual(["a", "b", "c"]);
  });

  it("handles numbered bullets", () => {
    expect(extractBullets("1. first\n2) second")).toEqual(["first", "second"]);
  });

  it("falls back to lines when no markers", () => {
    expect(extractBullets("line one\nline two")).toEqual([
      "line one",
      "line two",
    ]);
  });

  it("ignores empty lines when marked", () => {
    expect(extractBullets("- a\n\n- b")).toEqual(["a", "b"]);
  });

  it("returns empty for empty input", () => {
    expect(extractBullets("")).toEqual([]);
  });
});
