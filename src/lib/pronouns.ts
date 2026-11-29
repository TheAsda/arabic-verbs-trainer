/**
 * Pronoun registry — the 13 canonical MSA grammatical persons, the 5 imperative
 * second-person pronouns, and the Pronoun Subset presets (spec §4, user stories 7–8).
 *
 * Pure module, no React. All Arabic strings are Unicode NFC.
 */

import type { ImperativePronounId, PronounId } from '../types/verb';

/** Grammatical number group used to order and divider the Conjugation Table rows. */
export type PronounNumberGroup = 'singular' | 'dual' | 'plural';

/** Russian table group labels, ordered Singular → Dual → Plural (spec §4). */
export const NUMBER_GROUP_LABELS: Record<PronounNumberGroup, string> = {
  singular: 'Единственное',
  dual: 'Двойственное',
  plural: 'Множественное',
};

export const NUMBER_GROUP_ORDER: readonly PronounNumberGroup[] = [
  'singular',
  'dual',
  'plural',
];

export interface PronounInfo {
  readonly id: PronounId;
  /** Vocalized Arabic pronoun (Unicode NFC), e.g. `هُمَا`. */
  readonly arabic: string;
  /** Explicit Russian gender/number label, e.g. `они двое (м.)` vs `они двое (ж.)`. */
  readonly ru: string;
  readonly numberGroup: PronounNumberGroup;
}

/**
 * The 13 pronouns in canonical Conjugation Table order:
 * `1sg, 2sg_m, 2sg_f, 3sg_m, 3sg_f` → `2du, 3du_m, 3du_f` → `1pl, 2pl_m, 2pl_f, 3pl_m, 3pl_f`.
 * Rows 6 and 7 share the Arabic label `هُمَا` and are disambiguated by the Russian label.
 */
export const PRONOUNS: readonly PronounInfo[] = [
  { id: '1sg', arabic: 'أَنَا', ru: 'я', numberGroup: 'singular' },
  { id: '2sg_m', arabic: 'أَنْتَ', ru: 'ты (м.)', numberGroup: 'singular' },
  { id: '2sg_f', arabic: 'أَنْتِ', ru: 'ты (ж.)', numberGroup: 'singular' },
  { id: '3sg_m', arabic: 'هُوَ', ru: 'он', numberGroup: 'singular' },
  { id: '3sg_f', arabic: 'هِيَ', ru: 'она', numberGroup: 'singular' },
  { id: '2du', arabic: 'أَنْتُمَا', ru: 'вы (2, дв.)', numberGroup: 'dual' },
  { id: '3du_m', arabic: 'هُمَا', ru: 'они двое (м.)', numberGroup: 'dual' },
  { id: '3du_f', arabic: 'هُمَا', ru: 'они двое (ж.)', numberGroup: 'dual' },
  { id: '1pl', arabic: 'نَحْنُ', ru: 'мы', numberGroup: 'plural' },
  { id: '2pl_m', arabic: 'أَنْتُمْ', ru: 'вы (м.)', numberGroup: 'plural' },
  { id: '2pl_f', arabic: 'أَنْتُنَّ', ru: 'вы (ж.)', numberGroup: 'plural' },
  { id: '3pl_m', arabic: 'هُمْ', ru: 'они (м.)', numberGroup: 'plural' },
  { id: '3pl_f', arabic: 'هُنَّ', ru: 'они (ж.)', numberGroup: 'plural' },
] as const;

/** Pronoun ids in canonical table order. */
export const PRONOUN_IDS: readonly PronounId[] = PRONOUNS.map((p) => p.id);

/** Stable lookup by id (registry is a compile-time-complete constructor). */
export const PRONOUN_BY_ID: Record<PronounId, PronounInfo> = Object.fromEntries(
  PRONOUNS.map((p) => [p.id, p]),
) as Record<PronounId, PronounInfo>;

/** Sort index matching the Conjugation Table row order (0–12). */
export const PRONOUN_ORDER_INDEX: Record<PronounId, number> = Object.fromEntries(
  PRONOUNS.map((p, index) => [p.id, index]),
) as Record<PronounId, number>;

/** Look up a pronoun by id. */
export function getPronoun(id: PronounId): PronounInfo {
  return PRONOUN_BY_ID[id];
}

/** The 5 second-person pronouns allowed in the imperative, in table order. */
export const IMPERATIVE_PRONOUN_IDS: readonly ImperativePronounId[] = [
  '2sg_m',
  '2sg_f',
  '2du',
  '2pl_m',
  '2pl_f',
];

/** Stable imperative lookup backed by the same registry. */
export const IMPERATIVE_PRONOUNS: Record<ImperativePronounId, PronounInfo> =
  Object.fromEntries(
    IMPERATIVE_PRONOUN_IDS.map((id) => [id, PRONOUN_BY_ID[id]]),
  ) as Record<ImperativePronounId, PronounInfo>;

/** Look up an imperative pronoun by id. */
export function getImperativePronoun(id: ImperativePronounId): PronounInfo {
  return IMPERATIVE_PRONOUNS[id];
}

/** Pronoun Subset preset id, as persisted in `avt:prefs` (spec §5). */
export type PronounSubset = 'all13' | 'core8' | 'singular5';

export interface PronounSubsetPreset {
  readonly id: PronounSubset;
  /** Learner-facing Russian preset label. */
  readonly ru: string;
  /** Drill pronouns in canonical table order. */
  readonly pronounIds: readonly PronounId[];
  /** Imperative drill pronouns = the second-person overlap of `pronounIds`, in table order. */
  readonly imperativePronounIds: readonly ImperativePronounId[];
}

const ALL13_IDS: readonly PronounId[] = PRONOUN_IDS;
const CORE8_IDS: readonly PronounId[] = [
  '1sg', '2sg_m', '2sg_f', '3sg_m', '3sg_f', '1pl', '2pl_m', '3pl_m',
];
const SINGULAR5_IDS: readonly PronounId[] = [
  '1sg', '2sg_m', '2sg_f', '3sg_m', '3sg_f',
];

function imperativeOverlap(pronounIds: readonly PronounId[]): readonly ImperativePronounId[] {
  return IMPERATIVE_PRONOUN_IDS.filter((id) => pronounIds.includes(id));
}

/**
 * The three Pronoun Subset presets (spec §4):
 * - `all13` «Все 13»: 13 pronouns / 5 imperative.
 * - `core8` «Основные (8)»: 8 pronouns / 3 imperative (`2sg_m`, `2sg_f`, `2pl_m`).
 * - `singular5` «Единственное число (5)»: 5 pronouns / 2 imperative (`2sg_m`, `2sg_f`).
 */
export const PRONOUN_SUBSET_PRESETS: Record<PronounSubset, PronounSubsetPreset> = {
  all13: {
    id: 'all13',
    ru: 'Все 13',
    pronounIds: ALL13_IDS,
    imperativePronounIds: imperativeOverlap(ALL13_IDS),
  },
  core8: {
    id: 'core8',
    ru: 'Основные (8)',
    pronounIds: CORE8_IDS,
    imperativePronounIds: imperativeOverlap(CORE8_IDS),
  },
  singular5: {
    id: 'singular5',
    ru: 'Единственное число (5)',
    pronounIds: SINGULAR5_IDS,
    imperativePronounIds: imperativeOverlap(SINGULAR5_IDS),
  },
};

/** Look up a Pronoun Subset preset by id. */
export function getPronounSubset(id: PronounSubset): PronounSubsetPreset {
  return PRONOUN_SUBSET_PRESETS[id];
}
