/**
 * bullets.ts — extract bullet points from resume text.
 *
 * Pure: no I/O, no env, no framework imports. Assumes input has been through
 * `normalizeText` (so glyphs are `- `), but also handles raw glyphs and
 * numbered lists.
 */

const BULLET_MARKER = /^[-*•●▪◦‣∙·○■□◆➤➢]\s*/u;
const NUMBERED_MARKER = /^\d+[.)]\s+/;

export function stripBulletMarker(line: string): string {
  const trimmed = line.trim();
  if (BULLET_MARKER.test(trimmed)) {
    return trimmed.replace(BULLET_MARKER, "").trim();
  }
  if (NUMBERED_MARKER.test(trimmed)) {
    return trimmed.replace(NUMBERED_MARKER, "").trim();
  }
  return trimmed;
}

export function isBulletLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed === "") return false;
  return BULLET_MARKER.test(trimmed) || NUMBERED_MARKER.test(trimmed);
}

export function extractBullets(text: string): string[] {
  const lines = text.split(/\r?\n/);
  const marked: string[] = [];
  for (const line of lines) {
    if (isBulletLine(line)) {
      const stripped = stripBulletMarker(line);
      if (stripped !== "") marked.push(stripped);
    }
  }
  if (marked.length > 0) return marked;
  // Fallback: treat every non-empty line as a bullet when no markers exist.
  const fallback: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed !== "") fallback.push(trimmed);
  }
  return fallback;
}

export function parseBullets(text: string): string[] {
  return extractBullets(text);
}

export function getBullets(text: string): string[] {
  return extractBullets(text);
}

export function bulletsFromText(text: string): string[] {
  return extractBullets(text);
}

export function extractBulletLines(text: string): string[] {
  return extractBullets(text);
}

export function parseBulletList(text: string): string[] {
  return extractBullets(text);
}

export default extractBullets;
