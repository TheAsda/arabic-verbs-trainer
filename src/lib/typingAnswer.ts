/**
 * Free-text typing (`Клавиатура`) answer validation and shaping-safe character diff — spec §3.
 *
 * Validation is harakat-insensitive (ignores all diacritics incl. shadda, tatweel,
 * extra whitespace) but strict on hamza/alif variants (`أ/إ/آ/ا`, `ؤ`, `ئ`, `ء`)
 * and on `ى` vs `ي` — those letters are never folded.
 *
 * Pure module, no React, no DOM.
 */

import { normalizeArabic, stripHarakat, stripTatweel } from './arabic';

/**
 * Normalize typed input (or a canonical answer) for comparison:
 * NFC → strip tatweel → strip harakat (incl. shadda) → collapse/trim whitespace.
 * NFC runs BEFORE stripping so decomposed sequences such as `ا` + `\u0653`
 * compose into `آ` and stay strict instead of degrading to bare `ا`.
 */
export function normalizeTypedInput(input: string): string {
  return stripHarakat(stripTatweel(normalizeArabic(input)))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Harakat-insensitive, hamza-strict equality check between typed input and canonical answer. */
export function isTypingAnswerCorrect(input: string, canonical: string): boolean {
  return normalizeTypedInput(input) === normalizeTypedInput(canonical);
}

export type CharacterDiffStatus = 'correct' | 'wrong' | 'missing' | 'extra';

/**
 * One per-character diff segment. Consumers render each segment as a span styled
 * with `color` / `background-color` ONLY (no padding/margin/border-radius) so the
 * Arabic cursive shaping across spans stays intact.
 */
export interface CharacterDiffSegment {
  char: string;
  status: CharacterDiffStatus;
}

/**
 * Character-level diff between the typed input and the canonical answer.
 *
 * Both sides are normalized with {@link normalizeTypedInput} first (harakat-insensitive,
 * hamza-strict), then aligned by minimum edit distance (Levenshtein) with a deterministic
 * backtrace (match → substitution → extra → missing):
 * - `correct` — matched character (present in both, emitted once);
 * - `wrong`   — input character aligned against a different canonical character;
 * - `missing` — canonical character the user omitted (its char comes from the canonical);
 * - `extra`   — input character absent from the canonical.
 *
 * Consumers render two rows from the single segment list: the input row draws the
 * `correct` / `wrong` / `extra` segments in order; the canonical row draws the
 * `correct` / `missing` segments in order.
 */
export function diffCharacters(input: string, canonical: string): CharacterDiffSegment[] {
  const a = normalizeTypedInput(input);
  const b = normalizeTypedInput(canonical);
  const n = a.length;
  const m = b.length;

  // Levenshtein edit-distance table.
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
  }

  // Backtrace from (n, m) to (0, 0); tie-break order: match → substitution → extra → missing.
  const segments: CharacterDiffSegment[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && dp[i][j] === dp[i - 1][j - 1]) {
      segments.push({ char: a[i - 1], status: 'correct' });
      i -= 1;
      j -= 1;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      segments.push({ char: b[j - 1], status: 'missing' });
      segments.push({ char: a[i - 1], status: 'wrong' });
      i -= 1;
      j -= 1;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      segments.push({ char: a[i - 1], status: 'extra' });
      i -= 1;
    } else {
      segments.push({ char: b[j - 1], status: 'missing' });
      j -= 1;
    }
  }
  return segments.reverse();
}
