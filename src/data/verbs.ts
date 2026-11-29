/**
 * Typed accessor for the curated 30-verb dataset (`verbs.json`) — ticket 13.
 *
 * The JSON is a static, extraction-time-validated `Verb[]` (see
 * `scripts/validate-verbs.mjs`); only Unicode NFC `vocalized` strings are
 * stored, `unvocalized` is derived at runtime via `stripHarakat()`.
 */

import rawVerbs from './verbs.json';

import type { Verb } from '../types/verb';

/**
 * All 30 curated verbs in spec §2 order (12 × `3 буквы`, 8 × `4 буквы`,
 * 10 × `исключения`).
 */
export const allVerbs: Verb[] = rawVerbs as unknown as Verb[];

/** Look up a dataset verb by its ascii slug id (e.g. `kataba`), if present. */
export function getVerbById(id: string): Verb | undefined {
  return allVerbs.find((verb) => verb.id === id);
}
