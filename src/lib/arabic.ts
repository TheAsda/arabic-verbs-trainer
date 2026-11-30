/**
 * Arabic text normalization utilities (spec §3, «Клавиатура» validation & joiner support).
 *
 * Pure string functions, no React, no DOM.
 *
 * Key invariants (per spec):
 * - `stripHarakat` removes ALL diacritics including shadda (`\u064B`–`\u065F`, `\u0670`),
 *   while keeping hamza carriers (`أ`/`إ`/`آ`/`ا`, `ؤ`, `ئ`, `ء`) and `ى` vs `ي` strictly distinct.
 * - NFC normalization happens BEFORE stripping harakat, so decomposed sequences
 *   such as `ا` + `\u0653` (maddah above) are first composed into `آ` and survive stripping.
 */

/**
 * Arabic tatweel (kashida) used to anchor a LEADING haraka on standalone tile
 * display forms (e.g. `ـْنَ`); never appended, so letters keep their
 * standalone shape.
 */
export const TATWEEL = '\u0640';

const TATWEEL_PATTERN = /\u0640/g;

/**
 * All Arabic harakat (short vowels, shadda, sukun and Quranic-style combining marks)
 * plus the superscript alef: `\u064B`–`\u065F` and `\u0670`.
 * Hamza carriers and letter variants are NOT in this range and stay intact.
 */
export const HARAKAT_PATTERN = /[\u064B-\u065F\u0670]/g;

/** Normalize Arabic text to Unicode NFC (canonical composition + mark ordering). */
export function normalizeArabic(text: string): string {
  return text.normalize('NFC');
}

/** Remove display tatweel (`ـ`) used only to anchor a leading haraka on tiles. */
export function stripTatweel(text: string): string {
  return text.replace(TATWEEL_PATTERN, '');
}

/**
 * True for a single combining mark that cannot open a string: the
 * harakat range `\u064B`–`\u065F` (short vowels, shadda, sukun) or the
 * superscript alef `\u0670`. At the START of a string such a mark has no
 * base glyph and floats on a dotted circle when rendered standalone. A mark
 * at the END of a string always has the preceding letter as its base, so it
 * needs no anchor.
 */
const MARK_CODE_POINT_PATTERN = /^[\u064B-\u065F\u0670]$/;

function isCombiningMark(char: string): boolean {
  return MARK_CODE_POINT_PATTERN.test(char);
}

/**
 * Anchor a morpheme for standalone tile display: prepend a tatweel ONLY when
 * the FIRST code point is a combining mark, so a leading bare harakat never
 * floats on a dotted circle (spec user story 23). Trailing harakat are left
 * bare on purpose: a closing mark sits on the preceding letter, so endings
 * such as `نَ` or `تُنَّ` render the letter in its standalone (final)
 * shape instead of gaining a connecting kashida tail. The morpheme's own
 * code points are otherwise untouched; a lone combining mark takes a single
 * leading anchor. Display-only: `cleanMorpheme` / `joinMorphemes` strip the
 * anchors when morphemes are joined, and the dataset itself stays untouched.
 */
export function withDisplayTatweel(morpheme: string): string {
  const chars = [...morpheme];
  if (chars.length === 0) return morpheme;
  return isCombiningMark(chars[0]) ? TATWEEL + morpheme : morpheme;
}

/**
 * Clean a morpheme tile value for joining: strip display tatweel, trim
 * surrounding whitespace, and normalize to Unicode NFC.
 * `""` (the explicit ∅ slot) stays `""`.
 */
export function cleanMorpheme(text: string): string {
  return stripTatweel(text).trim().normalize('NFC');
}

/**
 * Remove all harakat (including shadda and sukun) and the superscript alef.
 * Keeps `أ/إ/آ/ا`, `ؤ`, `ئ`, `ء` distinct and keeps `ى` vs `ي` distinct.
 * Does not NFC-normalize and does not strip tatweel — combine with
 * {@link normalizeArabic} / {@link stripTatweel} when a fully bare form is needed.
 */
export function stripHarakat(text: string): string {
  return text.replace(HARAKAT_PATTERN, '');
}

/**
 * Convenience unvocalization: `normalizeArabic` + `stripHarakat`.
 * This is the runtime derivation of the dataset's unvocalized forms.
 */
export function unvocalize(text: string): string {
  return stripHarakat(normalizeArabic(text));
}
