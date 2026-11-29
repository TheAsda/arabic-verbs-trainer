/**
 * Pure morpheme joiner for the Morphological Picker (`Конструктор`) — spec §3.
 *
 * Behavioral reference: the validated picker prototype
 * (`05-morphological-picker-prototype.html`, `PickerModel.joinMorphemes`).
 *
 * Pure module, no React, no DOM.
 */

import { cleanMorpheme } from './arabic';

/** Badge text shown in the live preview when the hamza-madda fusion applies. */
export const HAMZA_MADDA_FUSION_NOTE = 'Слияние хамз: أَ + أْ → آ';

export interface JoinMorphemesResult {
  /** Joined Arabic word, Unicode NFC. */
  word: string;
  /** True when an orthographic fusion rule was applied. */
  fusionApplied: boolean;
  /** Inline explanation badge text when a fusion occurred, otherwise null. */
  fusionNote: string | null;
}

/**
 * Join [prefix, stem, suffix] into a single Arabic word:
 * 1. Clean every morpheme (strip display tatweel, trim, NFC).
 * 2. Apply explicit orthographic fusions:
 *    - prefix `أَ` + stem starting `أْ` fuse into `آ` (alif madda), e.g.
 *      `أَ` + `أْكُل` → `آكُلُ`, reported via `fusionApplied` / `fusionNote`.
 * 3. Concatenate and normalize the output to Unicode NFC.
 */
export function joinMorphemes(
  prefixRaw: string,
  stemRaw: string,
  suffixRaw: string,
): JoinMorphemesResult {
  const prefix = cleanMorpheme(prefixRaw);
  const stem = cleanMorpheme(stemRaw);
  const suffix = cleanMorpheme(suffixRaw);

  let leftPart = prefix + stem;
  let fusionApplied = false;
  let fusionNote: string | null = null;

  // Orthographic Fusion: hamzated Form I present 1sg — `أَ` + `أْ…` → `آ…`.
  if (prefix === 'أَ' && stem.startsWith('أْ')) {
    leftPart = 'آ' + stem.slice(2); // drop `أ` + sukun (2 code points after NFC)
    fusionApplied = true;
    fusionNote = HAMZA_MADDA_FUSION_NOTE;
  }

  const word = (leftPart + suffix).normalize('NFC');
  return { word, fusionApplied, fusionNote };
}
