/**
 * Resume sectionizing (T1.3).
 *
 * Turns normalised resume text into the five sections the scoring engine knows
 * (`summary`, `experience`, `projects`, `skills`, `education` — scoring-engine.md
 * §6) by looking for heading lines. Pure: no I/O, no env, no framework imports.
 *
 * Heading detection
 *  - A heading is a whole line that matches a phrase in `SECTION_HEADINGS` (or the
 *    `OTHER_HEADINGS` list), after folding: case, surrounding punctuation and
 *    decoration (`---- EXPERIENCE ----`, `**SKILLS**`, `EXPERIENCE:`), a leading
 *    section number (`1.`, `2)`), `&` vs `and`, spacing, and a trailing plural
 *    (`Projects` vs `Project`). Both the dictionary and the line are folded the
 *    same way, so a phrase cannot match one spelling and miss another.
 *  - A line that starts like a bullet (`- ` or `* `) is never a heading: resumes
 *    commonly carry `- Education: BSc …` inside Skills, and that is body text.
 *  - `SKILLS: Python, SQL` is read as a heading with inline body text, because a
 *    one-line heading-plus-content line is common in TXT and PDF exports.
 *  - Anything else — prose, dates, skill lists — is body text.
 *
 * Where the text goes
 *  - Lines before the first heading are the `preamble`: the name and contact
 *    block, which the formatting rules need (FMT_NO_CONTACT looks at the first 15
 *    lines) and the upload preview shows.
 *  - A heading outside the five scored sections (Certifications, Languages,
 *    Awards…) still starts a new block, reported in `otherSections`. Its body is
 *    kept rather than dropped, but it never lands inside the previous section:
 *    otherwise certifications would inflate the Education text and awards the
 *    Experience bullet count.
 *  - A heading that appears twice (e.g. Experience then Work History) yields one
 *    section whose blocks are joined in document order, keeping the first heading
 *    as written.
 *  - A heading with no body produces no section; `sections.length` is then the
 *    count of headings that carry content, which is what FMT_HEADINGS means in
 *    practice.
 */

import { RESUME_SECTION_IDS } from "@/types/db-payloads";
import type { ParsedSection, ResumeSectionId } from "@/types/db-payloads";

import { normalizeText } from "./normalize";

/** Heading spellings for the five scored sections, per section. */
export const SECTION_HEADINGS: Readonly<
  Record<ResumeSectionId, readonly string[]>
> = {
  summary: [
    "summary",
    "professional summary",
    "executive summary",
    "career summary",
    "resume summary",
    "summary of qualifications",
    "qualifications summary",
    "profile",
    "professional profile",
    "personal profile",
    "career profile",
    "about",
    "about me",
    "objective",
    "career objective",
    "professional objective",
    "job objective",
    "overview",
    "professional overview",
    "career overview",
    "professional statement",
    "personal statement",
    "career statement",
    "introduction",
  ],
  experience: [
    "experience",
    "work experience",
    "professional experience",
    "relevant experience",
    "industry experience",
    "experience and achievements",
    "employment",
    "employment history",
    "work history",
    "career history",
    "professional history",
    "professional background",
    "work background",
    "background",
    "internships",
    "internship experience",
    "leadership",
    "leadership experience",
    "volunteer experience",
    "volunteering",
    "volunteer work",
    "military service",
    "military experience",
    "research experience",
  ],
  projects: [
    "projects",
    "project experience",
    "personal projects",
    "academic projects",
    "selected projects",
    "key projects",
    "side projects",
    "technical projects",
    "portfolio",
    "portfolio projects",
  ],
  skills: [
    "skills",
    "professional skills",
    "technical skills",
    "core skills",
    "key skills",
    "hard skills",
    "soft skills",
    "skills and tools",
    "skills and abilities",
    "skills and expertise",
    "skills summary",
    "knowledge and skills",
    "competencies",
    "core competencies",
    "technical competencies",
    "professional competencies",
    "expertise",
    "technical expertise",
    "areas of expertise",
    "technologies",
    "tools",
    "tools and technologies",
    "technologies and tools",
    "technical proficiencies",
    "proficiencies",
    "proficiency",
    "tech stack",
    "technical stack",
    "technology stack",
    "programming languages",
    "computer skills",
    "software skills",
    "it skills",
  ],
  education: [
    "education",
    "education and training",
    "training and education",
    "education history",
    "educational background",
    "academic background",
    "academic history",
    "academic qualifications",
    "academic credentials",
    "qualifications",
    "degrees",
    "scholastic background",
  ],
};

/**
 * Headings that are recognised — so their body does not leak into another
 * section — but that map to none of the five scored sections.
 */
export const OTHER_HEADINGS: readonly string[] = [
  "certifications",
  "certificates",
  "certifications and licenses",
  "licenses",
  "licenses and certifications",
  "licensure",
  "awards",
  "honors",
  "awards and honors",
  "honors and awards",
  "achievements",
  "key achievements",
  "accomplishments",
  "key accomplishments",
  "awards and achievements",
  "recognition",
  "publications",
  "presentations",
  "papers",
  "patents",
  "languages",
  "language skills",
  "languages spoken",
  "spoken languages",
  "foreign languages",
  "interests",
  "hobbies",
  "interests and hobbies",
  "hobbies and interests",
  "personal interests",
  "references",
  "referees",
  "professional references",
  "coursework",
  "relevant coursework",
  "courses",
  "training",
  "professional development",
  "professional development and training",
  "workshops",
  "affiliations",
  "professional affiliations",
  "memberships",
  "professional memberships",
  "associations",
  "professional associations",
  "activities",
  "extracurricular activities",
  "additional information",
  "additional info",
  "other information",
  "personal details",
  "personal information",
  "miscellaneous",
  "other",
];

/** A recognised heading that is not one of the five scored sections. */
export interface OtherSection {
  /** Heading line as written in the resume. */
  heading: string;
  text: string;
}

export interface SectionizeResult {
  /** Text before the first heading: name, contact details, sometimes a title. */
  preamble: string;
  /** Scored sections found, in document order, each at most once. */
  sections: ParsedSection[];
  /** Recognised headings outside the five, in document order. */
  otherSections: OtherSection[];
}

type HeadingId = ResumeSectionId | "other";

/** A line that opens with a bullet marker is body text, never a heading. */
const BULLET_LINE = /^[-*]\s/u;

/** Stored dictionary: folded heading phrase → section. */
const HEADING_IDS = new Map<string, HeadingId>();

for (const id of RESUME_SECTION_IDS) {
  for (const phrase of SECTION_HEADINGS[id]) {
    HEADING_IDS.set(headingKey(phrase), id);
  }
}

for (const phrase of OTHER_HEADINGS) {
  HEADING_IDS.set(headingKey(phrase), "other");
}

/**
 * Folds a heading phrase to its lookup key: lowercase, `&` as `and`, punctuation
 * and decoration as spaces, no leading section number, and the final word in the
 * singular.
 *
 * The plural fold drops one trailing `s`, and it is applied to the dictionary and
 * to the line alike, so `Project` and `Projects` share a key and no spelling has
 * to be listed twice. It is deliberately crude (no dictionary): a word not in
 * `SECTION_HEADINGS` or `OTHER_HEADINGS` never needs to fold correctly.
 */
function headingKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/^\d{1,2} /u, "")
    .trim()
    .replace(/(\p{L}{2,})s$/u, "$1");
}

/** Splits `SKILLS: Python, SQL` into the heading and its inline body. */
function splitHeadingBody(line: string): {
  heading: string;
  body: string | null;
} {
  const colon = line.indexOf(":");

  if (colon <= 0) {
    return { heading: line, body: null };
  }

  const body = line.slice(colon + 1).trim();

  if (body === "") {
    return { heading: line, body: null };
  }

  return { heading: line.slice(0, colon).trim(), body };
}

/**
 * Returns the section a line heads, `"other"` for a recognised but unscored
 * heading, or `null` when the line is body text. Pass the line as written.
 */
export function matchSectionHeading(line: string): HeadingId | null {
  const trimmed = line.trim();

  if (trimmed === "" || BULLET_LINE.test(trimmed)) {
    return null;
  }

  return HEADING_IDS.get(headingKey(splitHeadingBody(trimmed).heading)) ?? null;
}

interface SectionBuilder {
  id: HeadingId;
  heading: string;
  /** One array per heading occurrence, so a repeated section keeps its paragraphs. */
  blocks: string[][];
}

/** Joins the blocks of one section, dropping blocks that hold only blank lines. */
function renderBlocks(blocks: string[][]): string {
  return blocks
    .map((block) => block.join("\n").trim())
    .filter((block) => block !== "")
    .join("\n\n");
}

export function sectionize(input: string): SectionizeResult {
  const text = normalizeText(input);

  if (text === "") {
    return { preamble: "", sections: [], otherSections: [] };
  }

  const preambleLines: string[] = [];
  const builders = new Map<string, SectionBuilder>();

  let activeLines = preambleLines;

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const id = line === "" ? null : matchSectionHeading(line);

    if (id === null) {
      activeLines.push(line);
      continue;
    }

    const { heading, body } = splitHeadingBody(line);
    const key = id === "other" ? `other:${headingKey(heading)}` : id;
    let builder = builders.get(key);

    if (builder === undefined) {
      builder = { id, heading, blocks: [] };
      builders.set(key, builder);
    }

    const block: string[] = [];
    builder.blocks.push(block);

    if (body !== null) {
      block.push(body);
    }

    activeLines = block;
  }

  const sections: ParsedSection[] = [];
  const otherSections: OtherSection[] = [];

  for (const builder of builders.values()) {
    const body = renderBlocks(builder.blocks);

    if (body === "") {
      continue;
    }

    if (builder.id === "other") {
      otherSections.push({ heading: builder.heading, text: body });
    } else {
      sections.push({ id: builder.id, heading: builder.heading, text: body });
    }
  }

  return { preamble: preambleLines.join("\n").trim(), sections, otherSections };
}
