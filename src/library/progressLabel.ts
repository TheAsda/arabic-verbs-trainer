/**
 * Per-verb progress label for Verb Library cards and Conjugation Table
 * headers (spec §4, user story 45): `M/31 · Y%`, or `Не изучался` when the
 * verb has no recorded attempts. Render with `tabular-nums` so the M/31
 * column stays steady across cards.
 *
 * Pure module, no React.
 */

import { FORMS_PER_VERB, type VerbStats } from '../store/progress';

/** `Не изучался` label for a verb without attempts. */
export const UNSTUDIED_LABEL = 'Не изучался';

/** Compact per-verb progress string: `M/31 · Y%` or `Не изучался`. */
export function formatVerbProgress(stats: VerbStats): string {
  if (stats.status === 'unstudied') return UNSTUDIED_LABEL;
  return `${stats.mastered}/${FORMS_PER_VERB} · ${stats.accuracy}%`;
}
