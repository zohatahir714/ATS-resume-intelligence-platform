/**
 * years.ts — extract total years of experience from resume text.
 *
 * Pure: no I/O, no env, no framework imports. Time-dependent logic takes
 * `now` as a parameter (AGENTS.md): "Present"/"Current" ranges resolve
 * against it.
 */

export interface DateRange {
  start: Date;
  end: Date;
}

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const PRESENT_WORDS = new Set([
  "present",
  "current",
  "now",
  "today",
  "ongoing",
]);

function normalizeNow(now: Date | number | string | undefined): Date {
  if (now === undefined) return new Date();
  if (now instanceof Date) return new Date(now.getTime());
  if (typeof now === "number") return new Date(now);
  return new Date(now);
}

function toDate(value: string, now: Date, _isEnd: boolean): Date | null {
  const v = value.trim().toLowerCase();
  if (PRESENT_WORDS.has(v)) {
    return new Date(now.getTime());
  }
  // "Month Year" or "Month, Year"
  const monthYear = /^([a-z]+)[,\s]+(\d{4})$/.exec(v);
  if (monthYear) {
    const key = monthYear[1];
    if (!(key in MONTHS)) return null;
    const m = MONTHS[key];
    const y = Number(monthYear[2]);
    // Use the first day of the month for both endpoints so durations are
    // computed in whole months (Jan 2020 -> Jun 2022 = 29 months).
    return new Date(y, m, 1);
  }
  // "MM/YYYY" or "MM-YYYY"
  const slash = /^(\d{1,2})[-/](\d{4})$/.exec(v);
  if (slash) {
    const m = Number(slash[1]) - 1;
    if (m < 0 || m > 11) return null;
    const y = Number(slash[2]);
    return new Date(y, m, 1);
  }
  // bare year
  const yearOnly = /^(\d{4})$/.exec(v);
  if (yearOnly) {
    const y = Number(yearOnly[1]);
    return new Date(y, 0, 1);
  }
  return null;
}

const RANGE_RE =
  /([A-Za-z]{3,9}\s+\d{4}|\d{1,2}[-/]\d{4}|\d{4})\s*(?:-|–|—|to|through|until)\s*([A-Za-z]{3,9}\s+\d{4}|\d{1,2}[-/]\d{4}|\d{4}|present|current|now|today|ongoing)/gi;

export function extractDateRanges(
  text: string,
  now?: Date | number | string,
): DateRange[] {
  const n = normalizeNow(now);
  const ranges: DateRange[] = [];
  const re = new RegExp(RANGE_RE.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const start = toDate(m[1], n, false);
    const end = toDate(m[2], n, true);
    if (start && end && end.getTime() >= start.getTime()) {
      ranges.push({ start, end });
    }
  }
  return ranges;
}

export function parseDateRanges(
  text: string,
  now?: Date | number | string,
): DateRange[] {
  return extractDateRanges(text, now);
}

export function mergeDateRanges(ranges: DateRange[]): DateRange[] {
  if (ranges.length === 0) return [];
  const sorted = [...ranges].sort(
    (a, b) => a.start.getTime() - b.start.getTime(),
  );
  const merged: DateRange[] = [
    {
      start: new Date(sorted[0].start.getTime()),
      end: new Date(sorted[0].end.getTime()),
    },
  ];
  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1];
    const cur = sorted[i];
    if (cur.start.getTime() <= last.end.getTime()) {
      if (cur.end.getTime() > last.end.getTime()) {
        last.end = new Date(cur.end.getTime());
      }
    } else {
      merged.push({
        start: new Date(cur.start.getTime()),
        end: new Date(cur.end.getTime()),
      });
    }
  }
  return merged;
}

export function mergeRanges(ranges: DateRange[]): DateRange[] {
  return mergeDateRanges(ranges);
}

export function totalYearsFromRanges(
  ranges: DateRange[],
  _now?: Date | number | string,
): number {
  const merged = mergeDateRanges(ranges);
  let ms = 0;
  for (const r of merged) {
    ms += r.end.getTime() - r.start.getTime();
  }
  return ms / (1000 * 60 * 60 * 24 * 365.25);
}

export function totalYears(
  ranges: DateRange[],
  now?: Date | number | string,
): number {
  return totalYearsFromRanges(ranges, now);
}

export function extractYears(
  textOrRanges: string | DateRange[],
  now?: Date | number | string,
): number {
  const ranges =
    typeof textOrRanges === "string"
      ? extractDateRanges(textOrRanges, now)
      : textOrRanges;
  return totalYearsFromRanges(ranges, now);
}

export function parseYears(
  textOrRanges: string | DateRange[],
  now?: Date | number | string,
): number {
  return extractYears(textOrRanges, now);
}

export function calculateYears(
  textOrRanges: string | DateRange[],
  now?: Date | number | string,
): number {
  return extractYears(textOrRanges, now);
}

export function yearsOfExperience(
  textOrRanges: string | DateRange[],
  now?: Date | number | string,
): number {
  return extractYears(textOrRanges, now);
}

export default extractYears;
