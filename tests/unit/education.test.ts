import { describe, expect, it } from "vitest";

import { extractEducation } from "@/core/parsing/education";

describe("extractEducation", () => {
  it("parses a degree + institution + years", () => {
    const text = "BSc Computer Science\nUniversity of Example, 2018-2022";
    const res = extractEducation(text);
    expect(res).toHaveLength(1);
    expect(res[0].degree).toBe("Bachelor");
    expect(res[0].institution).toContain("University");
    expect(res[0].startYear).toBe(2018);
    expect(res[0].endYear).toBe(2022);
  });

  it("parses multiple entries", () => {
    const text = "BSc CS\nUni A, 2015-2019\n\nMSc DS\nUni B, 2019-2021";
    const res = extractEducation(text);
    expect(res).toHaveLength(2);
  });

  it("returns empty for no education", () => {
    expect(extractEducation("no education here")).toEqual([]);
  });
});
