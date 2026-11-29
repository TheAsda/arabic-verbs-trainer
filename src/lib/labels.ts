/**
 * Russian display labels for Verb Forms, Verb Tags and Measures (ticket 12, item 7).
 *
 * Pure module, no React.
 */

import type { Measure, VerbForm, VerbTag } from '../types/verb';

/** Russian labels for the three Verb Forms (`Прошедшее`, `Настоящее`, `Повелительное`). */
export const VERB_FORM_LABELS: Record<VerbForm, string> = {
  past: 'Прошедшее',
  present: 'Настоящее',
  imperative: 'Повелительное',
};

/** Canonical display order of the Verb Forms. */
export const VERB_FORM_ORDER: readonly VerbForm[] = ['past', 'present', 'imperative'];

/** Russian labels for the Verb Tags (`3 буквы`, `4 буквы`, `исключения`). */
export const VERB_TAG_LABELS: Record<VerbTag, string> = {
  '3 буквы': '3 буквы',
  '4 буквы': '4 буквы',
  'исключения': 'исключения',
};

/** Canonical display order of the Verb Tags. */
export const VERB_TAG_ORDER: readonly VerbTag[] = ['3 буквы', '4 буквы', 'исключения'];

/** Russian display labels for the Measures (`Порода`: `I`, `II`, `III`, `IV`, `Iq`). */
export const MEASURE_LABELS: Record<Measure, string> = {
  I: 'I',
  II: 'II',
  III: 'III',
  IV: 'IV',
  Iq: 'Iq',
};

/** Canonical display order of the Measures. */
export const MEASURE_ORDER: readonly Measure[] = ['I', 'II', 'III', 'IV', 'Iq'];
