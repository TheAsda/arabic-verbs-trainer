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

/** Arabic tatweel (kashida) used to anchor harakat on standalone tile display forms. */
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

/** Remove display tatweel (`ـ`) used only to anchor harakat on tiles. */
export function stripTatweel(text: string): string {
  return text.replace(TATWEEL_PATTERN, '');
}

/**
 * True for a single combining mark that cannot open or close a string: the
 * harakat range `\u064B`–`\u065F` (short vowels, shadda, sukun) or the
 * superscript alef `\u0670`. At a string edge such a mark has no base glyph
 * and floats on a dotted circle when rendered standalone.
 */
const MARK_CODE_POINT_PATTERN = /^[\u064B-\u065F\u0670]$/;

function isCombiningMark(char: string): boolean {
  return MARK_CODE_POINT_PATTERN.test(char);
}

/**
 * Anchor a morpheme for standalone tile display: prepend a tatweel when the
 * FIRST code point is a combining mark and append one when the LAST is, so
 * leading/trailing bare harakat never float on a dotted circle (spec user
 * story 23). The morpheme's own code points are untouched. A lone combining
 * mark takes a single leading anchor. Display-only: `cleanMorpheme` /
 * `joinMorphemes` strip the anchors when morphemes are joined, and the
 * dataset itself stays untouched.
 */
export function withDisplayTatweel(morpheme: string): string {
  const chars = [...morpheme];
  if (chars.length === 0) return morpheme;
  let out = morpheme;
  if (isCombiningMark(chars[0])) out = TATWEEL + out;
  if (chars.length > 1 && isCombiningMark(chars[chars.length - 1])) out = `${out}${TATWEEL}`;
  return out;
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
