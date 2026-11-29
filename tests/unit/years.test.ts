import { describe, expect, it } from "vitest";

import { extractYears, mergeDateRanges } from "@/core/parsing/years";

describe("extractYears", () => {
  it("handles a Present range with injected now", () => {
    const now = new Date(2026, 0, 1);
    expect(extractYears("2021 - Present", now)).toBeCloseTo(5, 1);
  });

  it("merges overlapping ranges", () => {
    const text = "2019-2021\n2020-2022";
    expect(extractYears(text)).toBeCloseTo(3, 1);
  });

  it("sums disjoint ranges", () => {
    const text = "2018-2019\n2021-2022";
    expect(extractYears(text)).toBeCloseTo(2, 1);
  });

  it("handles month precision", () => {
    const now = new Date(2022, 5, 15);
    expect(extractYears("Jan 2020 - Jun 2022", now)).toBeCloseTo(2.42, 1);
  });

  it("returns 0 for no ranges", () => {
    expect(extractYears("no dates here")).toBe(0);
  });
});

describe("mergeDateRanges", () => {
  it("merges overlapping", () => {
    const r = mergeDateRanges([
      { start: new Date(2019, 0, 1), end: new Date(2021, 0, 1) },
      { start: new Date(2020, 0, 1), end: new Date(2022, 0, 1) },
    ]);
    expect(r).toHaveLength(1);
  });
});
