/**
 * Shared paradigm pools for the Morphological Picker (`Конструктор`) — spec §3.
 *
 * Pools are derived from the dataset at runtime so tiles always show every real
 * paradigm option with no artificial cap and no decoys:
 * - Prefix/suffix options are the unique values across all verbs' conjugations
 *   of the requested Verb Form (shared per-form pools), empty string `''` first
 *   (rendered by consumers as `∅` / «нет»).
 * - Stem options are NOT pooled: the middle slot uses each `verb.stems` array as is.
 *
 * Values keep their stored display form (which may carry the anchoring tatweel `ـ`);
 * `joinMorphemes` strips it when joining. Pure module, no React.
 */

import type { ConjugationEntry, Verb, VerbForm } from '../types/verb';

export interface ParadigmPools {
  /** Unique prefix display options for the form, `''` (∅) sorted first. */
  prefixes: string[];
  /** Unique suffix display options for the form, `''` (∅) sorted first. */
  suffixes: string[];
}

/** Sort option values deterministically: `''` (∅) first, then Arabic collation order. */
function sortOptions(values: string[]): string[] {
  return [...values].sort((a, b) => {
    if (a === '') return -1;
    if (b === '') return 1;
    return a.localeCompare(b, 'ar');
  });
}

function collectMorphemes(
  verbs: readonly Verb[],
  form: VerbForm,
  slot: 'prefix' | 'suffix',
): string[] {
  const seen = new Set<string>();
  for (const verb of verbs) {
    const entries: Record<string, ConjugationEntry> = verb.conjugations[form];
    for (const entry of Object.values(entries)) {
      seen.add(entry.morphemes[slot]);
    }
  }
  return [...seen];
}

/**
 * Derive the shared prefix and suffix pools for a Verb Form across the given verbs.
 * Empty input yields empty pools.
 */
export function getPools(verbs: readonly Verb[], form: VerbForm): ParadigmPools {
  return {
    prefixes: sortOptions(collectMorphemes(verbs, form, 'prefix')),
    suffixes: sortOptions(collectMorphemes(verbs, form, 'suffix')),
  };
}
