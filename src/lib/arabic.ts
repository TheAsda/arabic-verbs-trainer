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
