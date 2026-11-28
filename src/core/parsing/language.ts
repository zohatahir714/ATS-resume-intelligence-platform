/**
 * English-only language guard for resumes and job descriptions (T1.2).
 *
 * The MVP accepts English input only (project-vision.md §5), so both the resume
 * text and the pasted job description pass through this guard before anything is
 * stored, scored or sent to Gemini. The rules are exactly scoring-engine.md §8:
 *
 *  - block when **fewer than 60% of letters are Latin script**, or
 *  - block when the **English-stopword ratio is below 8% of tokens**.
 *
 * The two rules cover different mistakes. The first rejects scripts that are not
 * Latin at all (Cyrillic, CJK, Arabic, Devanagari). The second rejects Latin-script
 * languages that merely look English to a script check — French, German, Spanish —
 * because their function words are not English stopwords.
 *
 * This module is pure: it returns an assessment instead of throwing, because the
 * decision belongs to the caller (`resumeService` in T1.9, `analysisService` in
 * T3.1), which turns `isEnglish === false` into
 * `AppError('UNSUPPORTED_LANGUAGE', 422, LANGUAGE_GUARD_MESSAGE)`. Keeping the
 * error type out of `src/core` keeps the core free of every layer above it.
 *
 * Definitions used here, so the numbers cannot drift:
 *  - a **letter** is any `\p{L}` character; a **Latin letter** is any character
 *    whose Unicode script is Latin, which includes accented letters such as `é`.
 *  - a **token** is a run of letters, with internal apostrophes kept, so `don't`
 *    is one token and `2021`, `40%` and punctuation are none. Case is ignored.
 *  - with no letters (empty input, digits only) both ratios are 0 and the text is
 *    blocked as non-Latin, which is the safe direction: a missing resume or JD is
 *    never treated as English.
 *  - the thresholds are strict `<` comparisons, so a text at exactly 60% Latin
 *    letters or exactly 8% stopwords passes, as the spec wording says.
 */

/** User-facing rejection message from scoring-engine.md §8. */
export const LANGUAGE_GUARD_MESSAGE = "English only for now";

/** Minimum share of letters that must be Latin script (scoring-engine.md §8). */
export const MIN_LATIN_LETTER_RATIO = 0.6;

/** Minimum share of tokens that must be English stopwords (scoring-engine.md §8). */
export const MIN_STOPWORD_RATIO = 0.08;

/** Which rule rejected the text. `null` when the text passed. */
export type LanguageBlockReason = "LATIN_RATIO" | "STOPWORD_RATIO";

export interface LanguageAssessment {
  readonly isEnglish: boolean;
  /** Rejecting rule, or `null` when the text passed. */
  readonly reason: LanguageBlockReason | null;
  /** Latin letters ÷ all letters, 0 when there are no letters. */
  readonly latinLetterRatio: number;
  /** English stopwords ÷ tokens, 0 when there are no tokens. */
  readonly stopwordRatio: number;
  readonly letterCount: number;
  readonly tokenCount: number;
}

/**
 * English function words. Deliberately kept to words that carry no topic, so the
 * ratio measures grammar rather than subject matter: a keyword-only list and a
 * French paragraph both fail, and ordinary English prose clears 8% several times
 * over. Contractions are included because they are common in job descriptions.
 */
const ENGLISH_STOPWORDS: ReadonlySet<string> = new Set([
  "a",
  "about",
  "above",
  "after",
  "again",
  "against",
  "all",
  "also",
  "am",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "because",
  "been",
  "before",
  "being",
  "below",
  "between",
  "both",
  "but",
  "by",
  "can",
  "could",
  "did",
  "do",
  "does",
  "doing",
  "down",
  "during",
  "each",
  "few",
  "for",
  "from",
  "further",
  "had",
  "has",
  "have",
  "having",
  "he",
  "her",
  "here",
  "hers",
  "herself",
  "him",
  "himself",
  "his",
  "how",
  "i",
  "if",
  "in",
  "into",
  "is",
  "it",
  "its",
  "itself",
  "just",
  "me",
  "more",
  "most",
  "must",
  "my",
  "myself",
  "no",
  "nor",
  "not",
  "now",
  "of",
  "off",
  "on",
  "once",
  "only",
  "or",
  "other",
  "our",
  "ours",
  "ourselves",
  "out",
  "over",
  "own",
  "same",
  "she",
  "should",
  "so",
  "some",
  "such",
  "than",
  "that",
  "the",
  "their",
  "theirs",
  "them",
  "themselves",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "through",
  "to",
  "too",
  "under",
  "until",
  "up",
  "very",
  "was",
  "we",
  "were",
  "what",
  "when",
  "where",
  "which",
  "while",
  "who",
  "whom",
  "why",
  "will",
  "with",
  "would",
  "you",
  "your",
  "yours",
  "yourself",
  "yourselves",
  "aren't",
  "can't",
  "cannot",
  "couldn't",
  "didn't",
  "doesn't",
  "don't",
  "hadn't",
  "hasn't",
  "haven't",
  "he's",
  "i'd",
  "i'll",
  "i'm",
  "i've",
  "isn't",
  "it's",
  "let's",
  "she's",
  "shouldn't",
  "that's",
  "there's",
  "they'd",
  "they'll",
  "they're",
  "they've",
  "wasn't",
  "we'd",
  "we'll",
  "we're",
  "we've",
  "weren't",
  "what's",
  "who's",
  "won't",
  "wouldn't",
  "you'd",
  "you'll",
  "you're",
  "you've",
]);

const LETTER = /\p{L}/gu;
const LATIN_LETTER = /\p{Script=Latin}/gu;
const WORD_TOKEN = /\p{L}+(?:['\u2019]\p{L}+)*/gu;

function countMatches(text: string, pattern: RegExp): number {
  return Array.from(text.matchAll(pattern)).length;
}

function isStopword(token: string): boolean {
  return ENGLISH_STOPWORDS.has(token.toLowerCase().replace(/\u2019/g, "'"));
}

/**
 * Measures the text against both rules. Use `isEnglish` for the verdict; the
 * ratios are returned for tests, logs and future diagnostics.
 */
export function assessLanguage(text: string): LanguageAssessment {
  const letterCount = countMatches(text, LETTER);
  const latinLetterCount = countMatches(text, LATIN_LETTER);
  const tokens = Array.from(text.matchAll(WORD_TOKEN), (match) => match[0]);
  const stopwordCount = tokens.filter(isStopword).length;

  const latinLetterRatio =
    letterCount === 0 ? 0 : latinLetterCount / letterCount;
  const stopwordRatio = tokens.length === 0 ? 0 : stopwordCount / tokens.length;

  let reason: LanguageBlockReason | null = null;
  if (latinLetterRatio < MIN_LATIN_LETTER_RATIO) {
    reason = "LATIN_RATIO";
  } else if (stopwordRatio < MIN_STOPWORD_RATIO) {
    reason = "STOPWORD_RATIO";
  }

  return {
    isEnglish: reason === null,
    reason,
    latinLetterRatio,
    stopwordRatio,
    letterCount,
    tokenCount: tokens.length,
  };
}

/** Convenience wrapper for callers that only need the verdict. */
export function isEnglishText(text: string): boolean {
  return assessLanguage(text).isEnglish;
}
