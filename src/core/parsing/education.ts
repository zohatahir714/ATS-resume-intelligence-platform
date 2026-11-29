/**
 * education.ts — extract education entries from resume text.
 *
 * Pure: no I/O, no env, no framework imports. Returns `ParsedEducation[]`
 * (from `@/types/db-payloads`). Heuristic: split into entries, then pull
 * degree, institution, field and year range out of each.
 */

import type { ParsedEducation } from "@/types/db-payloads";

const DEGREE_PATTERNS: { re: RegExp; degree: string }[] = [
  { re: /\bph\.?d\.?\b/i, degree: "PhD" },
  { re: /\bdoctor of philosophy\b/i, degree: "PhD" },
  {
    re: /\bmaster of (?:science|arts|business|engineering)\b/i,
    degree: "Master",
  },
  { re: /\b(?:m\.?sc\.?|m\.?a\.?|mba|m\.?eng\.?|meng)\b/i, degree: "Master" },
  { re: /\bmaster'?s?\b/i, degree: "Master" },
  {
    re: /\bbachelor of (?:science|arts|engineering|technology)\b/i,
    degree: "Bachelor",
  },
  {
    re: /\b(?:b\.?sc\.?|b\.?a\.?|b\.?eng\.?|btech|b\.?tech)\b/i,
    degree: "Bachelor",
  },
  { re: /\bbachelor'?s?\b/i, degree: "Bachelor" },
  { re: /\bassociate'?s?\b/i, degree: "Associate" },
  { re: /\bdiploma\b/i, degree: "Diploma" },
  { re: /\bcertificate\b/i, degree: "Certificate" },
];

const YEAR_RE = /\b(19|20)\d{2}\b/g;

function findDegree(text: string): string | null {
  for (const { re, degree } of DEGREE_PATTERNS) {
    if (re.test(text)) return degree;
  }
  return null;
}

function findYears(text: string): { start: number | null; end: number | null } {
  const re = new RegExp(YEAR_RE.source, "g");
  const years: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    years.push(Number(m[0]));
  }
  if (years.length === 0) return { start: null, end: null };
  const start = Math.min(...years);
  const end = years.length > 1 ? Math.max(...years) : start;
  return { start, end };
}

function findField(text: string): string | null {
  const m1 = /\bin\s+([A-Za-z][A-Za-z\s&-]{2,40})/i.exec(text);
  if (m1) {
    const candidate = m1[1]
      .trim()
      .replace(/[,;].*$/, "")
      .trim();
    if (candidate) return candidate;
  }
  const m2 = /\bof\s+([A-Za-z][A-Za-z\s&-]{2,40})/i.exec(text);
  if (m2) {
    const candidate = m2[1]
      .trim()
      .replace(/[,;].*$/, "")
      .trim();
    if (
      candidate &&
      !/^(science|arts|engineering|technology)$/i.test(candidate)
    ) {
      return candidate;
    }
  }
  return null;
}

function findInstitution(text: string): string | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    const atMatch = /\bat\s+([A-Z][A-Za-z\s&'.-]{2,60})/.exec(line);
    if (atMatch)
      return atMatch[1]
        .trim()
        .replace(/[,;].*$/, "")
        .trim();
  }
  const candidates: string[] = [];
  const re = /[A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*)+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    candidates.push(m[0]);
  }
  const inst = candidates.find((c) =>
    /university|college|institute|school|academy/i.test(c),
  );
  if (inst) return inst.trim();
  if (candidates.length > 0) return candidates[0].trim();
  return null;
}

function splitEntries(text: string): string[] {
  const blocks = text
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (blocks.length > 1) return blocks;
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const entries: string[] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (current.length > 0 && DEGREE_PATTERNS.some(({ re }) => re.test(line))) {
      entries.push(current.join(" "));
      current = [line];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) entries.push(current.join(" "));
  if (entries.length === 0 && text.trim() !== "") entries.push(text.trim());
  return entries;
}

export function extractEducation(text: string): ParsedEducation[] {
  const entries = splitEntries(text);
  const result: ParsedEducation[] = [];
  for (const entry of entries) {
    const { start, end } = findYears(entry);
    result.push({
      degree: findDegree(entry),
      institution: findInstitution(entry),
      field: findField(entry),
      startYear: start,
      endYear: end,
    });
  }
  return result.filter(
    (e) => e.degree !== null || e.institution !== null || e.startYear !== null,
  );
}

export function parseEducation(text: string): ParsedEducation[] {
  return extractEducation(text);
}

export function getEducation(text: string): ParsedEducation[] {
  return extractEducation(text);
}

export function parseEducationEntries(text: string): ParsedEducation[] {
  return extractEducation(text);
}

export default extractEducation;
