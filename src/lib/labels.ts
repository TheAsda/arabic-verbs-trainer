/**
 * Russian display labels for Verb Forms, Verb Tags, Measures, and the Input
 * Mode segmented control (ticket 12, item 7; stories 16–17).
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

/**
 * Input Mode segmented control options (`Конструктор` / `Клавиатура`) —
 * single source shared by Drill Setup and the Active Drill (stories 16–17).
 * `value` matches the persisted `InputMode` pref (`'picker' | 'typing'`)
 * structurally, so this pure module needs no store import.
 */
export const INPUT_MODE_OPTIONS = [
  { value: 'picker', label: 'Конструктор' },
  { value: 'typing', label: 'Клавиатура' },
] as const;
