import { describe, expect, it } from "vitest";

import {
  matchSectionHeading,
  OTHER_HEADINGS,
  SECTION_HEADINGS,
  sectionize,
  type OtherSection,
  type SectionizeResult,
} from "@/core/parsing/sections";
import type { ParsedSection, ResumeSectionId } from "@/types/db-payloads";

/** Synthetic resume of a made-up person: no real name, employer or contact detail. */
const RESUME = [
  "JORDAN AVERY",
  "jordan.avery@example.com | +1 555 0100 | Manchester, UK",
  "",
  "SUMMARY",
  "Analyst with four years of experience turning messy operational data into decisions.",
  "",
  "EXPERIENCE",
  "Analyst, Northwind Logistics, 2021 - Present",
  "- Automated a weekly stock report in Python, saving the team six hours a week",
  "- Built dashboards in SQL and Power BI for the warehouse managers",
  "",
  "PROJECTS",
  "Inventory forecast, 2022",
  "- Predicted weekly demand with a small regression model",
  "",
  "SKILLS",
  "Python, SQL, Power BI",
  "",
  "EDUCATION",
  "BSc Computer Science, University of Leeds, 2015 - 2018",
  "",
  "CERTIFICATIONS",
  "- Google Data Analytics Certificate, 2023",
].join("\n");

function section(result: SectionizeResult, id: ResumeSectionId): ParsedSection {
  const found = result.sections.find((entry) => entry.id === id);
  if (!found) {
    throw new Error(
      `no ${id} section in ${result.sections.map((entry) => entry.id).join(", ")}`,
    );
  }
  return found;
}

function otherSection(result: SectionizeResult, heading: string): OtherSection {
  const found = result.otherSections.find((entry) => entry.heading === heading);
  if (!found) {
    throw new Error(
      `no "${heading}" block in ${result.otherSections.map((e) => e.heading).join(", ")}`,
    );
  }
  return found;
}

const HEADING_VARIANTS: [string, ResumeSectionId][] = [
  ["SUMMARY", "summary"],
  ["Summary", "summary"],
  ["PROFESSIONAL SUMMARY", "summary"],
  ["Executive Summary", "summary"],
  ["PROFILE", "summary"],
  ["Career Objective", "summary"],
  ["Objective", "summary"],
  ["About Me", "summary"],
  ["Summary of Qualifications", "summary"],
  ["Professional Statement", "summary"],
  ["EXPERIENCE", "experience"],
  ["Work Experience", "experience"],
  ["PROFESSIONAL EXPERIENCE", "experience"],
  ["Employment History", "experience"],
  ["WORK HISTORY", "experience"],
  ["Relevant Experience", "experience"],
  ["Internships", "experience"],
  ["Volunteer Experience", "experience"],
  ["Career History", "experience"],
  ["Professional Background", "experience"],
  ["PROJECTS", "projects"],
  ["Personal Projects", "projects"],
  ["ACADEMIC PROJECTS", "projects"],
  ["Portfolio", "projects"],
  ["Selected Projects", "projects"],
  ["Side Projects", "projects"],
  ["Technical Projects", "projects"],
  ["SKILLS", "skills"],
  ["Technical Skills", "skills"],
  ["Core Competencies", "skills"],
  ["SKILLS & TOOLS", "skills"],
  ["Technologies", "skills"],
  ["Areas of Expertise", "skills"],
  ["PROGRAMMING LANGUAGES", "skills"],
  ["Tech Stack", "skills"],
  ["Tools and Technologies", "skills"],
  ["Hard Skills", "skills"],
  ["EDUCATION", "education"],
  ["Academic Background", "education"],
  ["Education and Training", "education"],
  ["Qualifications", "education"],
  ["Educational Background", "education"],
  ["ACADEMIC QUALIFICATIONS", "education"],
  ["Education History", "education"],
];

const OTHER_VARIANTS = [
  "CERTIFICATIONS",
  "Certifications and Licenses",
  "AWARDS",
  "Honors and Awards",
  "Publications",
  "Languages",
  "Interests",
  "References",
  "Professional Memberships",
  "Relevant Coursework",
  "Additional Information",
];

const NOT_HEADINGS = [
  "Experienced software engineer with six years of building web applications.",
  "Skills that I bring to a team",
  "My experience",
  "Education is the foundation of my work",
  "Python, SQL, Docker",
  "Managed a team of five engineers across two products",
];

describe("matchSectionHeading", () => {
  it.each(HEADING_VARIANTS)("reads %s as the %s heading", (heading, id) => {
    expect(matchSectionHeading(heading), heading).toBe(id);
  });

  it.each(OTHER_VARIANTS)(
    "reads %s as a recognised but unscored heading",
    (heading) => {
      expect(matchSectionHeading(heading), heading).toBe("other");
    },
  );

  it.each(NOT_HEADINGS)("does not read %s as a heading", (line) => {
    expect(matchSectionHeading(line), line).toBeNull();
  });

  it("ignores case, surrounding decoration and section numbering", () => {
    for (const line of [
      "experience",
      "ExperienCe",
      "   EXPERIENCE   ",
      "EXPERIENCE:",
      "---- EXPERIENCE ----",
      "**SKILLS**",
      "1. EXPERIENCE",
      "2) EDUCATION",
      "EDUCATION —",
    ]) {
      expect(matchSectionHeading(line), line).not.toBeNull();
    }

    expect(matchSectionHeading("1. EXPERIENCE")).toBe("experience");
    expect(matchSectionHeading("2) EDUCATION")).toBe("education");
  });

  it("treats a bulleted line as body text even when it starts with a heading word", () => {
    expect(matchSectionHeading("- Skills: Python, SQL")).toBeNull();
    expect(matchSectionHeading("* Education: BSc Computer Science")).toBeNull();
  });

  it("finds the heading at the start of a line that carries body text after a colon", () => {
    expect(matchSectionHeading("SKILLS: Python, SQL")).toBe("skills");
    expect(matchSectionHeading("Languages: English, French")).toBe("other");
  });
});

describe("heading dictionary", () => {
  it("maps every phrase to the section it is listed under", () => {
    for (const [id, phrases] of Object.entries(SECTION_HEADINGS)) {
      for (const phrase of phrases) {
        expect(matchSectionHeading(phrase), `${id}: ${phrase}`).toBe(id);
      }
    }
  });

  it("maps every other-heading phrase to an unscored block", () => {
    for (const phrase of OTHER_HEADINGS) {
      expect(matchSectionHeading(phrase), phrase).toBe("other");
    }
  });

  it("lists more than one spelling for every scored section", () => {
    for (const id of [
      "summary",
      "experience",
      "projects",
      "skills",
      "education",
    ] as const) {
      expect(SECTION_HEADINGS[id].length, id).toBeGreaterThan(3);
    }
  });
});

describe("sectionize", () => {
  it("finds the five standard sections in document order", () => {
    expect(sectionize(RESUME).sections.map((entry) => entry.id)).toEqual([
      "summary",
      "experience",
      "projects",
      "skills",
      "education",
    ]);
  });

  it("keeps the heading as written and leaves it out of the body text", () => {
    const experience = section(sectionize(RESUME), "experience");

    expect(experience.heading).toBe("EXPERIENCE");
    expect(experience.text.startsWith("Analyst, Northwind Logistics")).toBe(
      true,
    );
    expect(experience.text).not.toContain("EXPERIENCE");
  });

  it("keeps the body of a section, bullets included", () => {
    expect(section(sectionize(RESUME), "experience").text).toBe(
      [
        "Analyst, Northwind Logistics, 2021 - Present",
        "- Automated a weekly stock report in Python, saving the team six hours a week",
        "- Built dashboards in SQL and Power BI for the warehouse managers",
      ].join("\n"),
    );
  });

  it("puts the name and contact block before the first heading into the preamble", () => {
    const { preamble } = sectionize(RESUME);

    expect(preamble).toBe(
      "JORDAN AVERY\njordan.avery@example.com | +1 555 0100 | Manchester, UK",
    );
  });

  it("keeps a recognised but unscored heading out of the scored sections", () => {
    const result = sectionize(RESUME);

    expect(otherSection(result, "CERTIFICATIONS").text).toBe(
      "- Google Data Analytics Certificate, 2023",
    );
    expect(section(result, "education").text).toBe(
      "BSc Computer Science, University of Leeds, 2015 - 2018",
    );
  });

  it("merges a section that appears twice, in document order", () => {
    const result = sectionize(
      [
        "EXPERIENCE",
        "Analyst, Northwind",
        "",
        "WORK HISTORY",
        "Engineer, Contoso",
      ].join("\n"),
    );

    expect(result.sections).toHaveLength(1);
    expect(result.sections[0]).toMatchObject({
      id: "experience",
      heading: "EXPERIENCE",
    });
    expect(result.sections[0]?.text).toBe(
      "Analyst, Northwind\n\nEngineer, Contoso",
    );
  });

  it("reads body text written on the heading line", () => {
    const result = sectionize(
      [
        "SUMMARY: Analyst with four years of experience.",
        "",
        "SKILLS: Python, SQL",
      ].join("\n"),
    );

    expect(section(result, "summary")).toMatchObject({
      heading: "SUMMARY",
      text: "Analyst with four years of experience.",
    });
    expect(section(result, "skills").text).toBe("Python, SQL");
  });

  it("keeps a bulleted heading word inside the section it belongs to", () => {
    const result = sectionize(
      ["SKILLS", "Python, SQL", "- Education: BSc Computer Science"].join("\n"),
    );

    expect(result.sections.map((entry) => entry.id)).toEqual(["skills"]);
    expect(section(result, "skills").text).toBe(
      "Python, SQL\n- Education: BSc Computer Science",
    );
  });

  it("reports no sections when no heading is present", () => {
    const result = sectionize(
      "JORDAN AVERY\njordan.avery@example.com\nAnalyst with four years.",
    );

    expect(result.sections).toEqual([]);
    expect(result.otherSections).toEqual([]);
    expect(result.preamble).toBe(
      "JORDAN AVERY\njordan.avery@example.com\nAnalyst with four years.",
    );
  });

  it("drops a heading that has no body content", () => {
    const result = sectionize(
      ["EXPERIENCE", "Analyst, Northwind", "", "SKILLS"].join("\n"),
    );

    expect(result.sections.map((entry) => entry.id)).toEqual(["experience"]);
  });

  it("returns an empty result for empty or whitespace-only input", () => {
    for (const input of ["", "   \n\n\t\n"]) {
      expect(sectionize(input)).toEqual({
        preamble: "",
        sections: [],
        otherSections: [],
      });
    }
  });

  it("gives the same result for CRLF input as for LF input", () => {
    expect(sectionize(RESUME.replace(/\n/g, "\r\n"))).toEqual(
      sectionize(RESUME),
    );
  });

  it("trims the body of each section", () => {
    const result = sectionize(
      ["EDUCATION", "", "BSc Computer Science", "", "", "SKILLS", "SQL"].join(
        "\n",
      ),
    );

    expect(section(result, "education").text).toBe("BSc Computer Science");
  });

  it("counts the recognised headings the formatting check needs", () => {
    expect(sectionize(RESUME).sections).toHaveLength(5);
  });
});
