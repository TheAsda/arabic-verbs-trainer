/**
 * Slot model for the Morphological Picker (`Конструктор`) — spec §3, ticket 16.
 *
 * Behavioral reference: the validated picker prototype
 * (`05-morphological-picker-prototype.html`, `PickerModel`).
 *
 * Pure module: no React, no DOM. Components in this folder render it.
 *
 * Conventions:
 * - Slot values are the dataset's *display* forms: they may carry an anchoring
 *   tatweel (`ـ`) and keep their harakat; `joinMorphemes` strips the tatweel
 *   when joining for the live preview.
 * - The empty string `""` is the explicit ∅ («нет») option. It is guaranteed
 *   first in the prefix/suffix option lists (stem slots never offer ∅ — a verb
 *   always has a real stem).
 * - `validatePickerAttempt` compares raw display forms with exact string
 *   equality (harakat included). Pool values are derived from the same dataset
 *   entries as the target `ConjugationEntry`, so a correct tile always matches
 *   its target byte-for-byte, including the tatweel.
 */

import { getPools } from '../../lib/paradigmPools';
import type { ConjugationEntry, Verb, VerbForm } from '../../types/verb';

/** The three Morpheme Slots, addressed by dataset field name. */
export type PickerSlotKey = 'prefix' | 'stem' | 'suffix';

/** Canonical RTL slot order used for positional results: prefix → stem → suffix. */
export const PICKER_SLOT_KEYS: readonly PickerSlotKey[] = ['prefix', 'stem', 'suffix'];

/** Display metadata for one slot column. */
export interface PickerSlotDefinition {
  key: PickerSlotKey;
  /** Unnumbered Russian slot title, e.g. «Приставка». */
  title: string;
  /** Numbered label used on stacked mobile slots, e.g. «1. Приставка». */
  numberedLabel: string;
}

/** The three slots in RTL reading order (Приставка → Основа → Окончание). */
export const PICKER_SLOTS: readonly PickerSlotDefinition[] = [
  { key: 'prefix', title: 'Приставка', numberedLabel: '1. Приставка' },
  { key: 'stem', title: 'Основа', numberedLabel: '2. Основа' },
  { key: 'suffix', title: 'Окончание', numberedLabel: '3. Окончание' },
];

const SLOT_INDEX: Record<PickerSlotKey, 0 | 1 | 2> = { prefix: 0, stem: 1, suffix: 2 };

/** Tile value standing for the explicit ∅ («нет») slot selection. */
export const EMPTY_OPTION = '';

/** Symbol shown on the ∅ tile. */
export const EMPTY_TILE_SYMBOL = '∅';

/** Russian subtitle shown under the ∅ tile symbol. */
export const EMPTY_TILE_SUBTITLE = 'нет';

/**
 * Learner's current slot selection. `null` means the slot has not been picked
 * yet — every answer requires an explicit tile pick, including ∅.
 */
export interface PickerSelection {
  prefix: string | null;
  stem: string | null;
  suffix: string | null;
}

/** A selection with all three slots explicitly picked. */
export interface ResolvedPickerSelection {
  prefix: string;
  stem: string;
  suffix: string;
}

/** Fresh selection with no tiles picked yet. */
export function createEmptySelection(): PickerSelection {
  return { prefix: null, stem: null, suffix: null };
}

/** True when every slot holds an explicit tile pick (∅ counts as picked). */
export function isSelectionComplete(selection: PickerSelection): selection is ResolvedPickerSelection {
  return (
    selection.prefix !== null &&
    selection.stem !== null &&
    selection.suffix !== null
  );
}

/** Tile option lists per slot. */
export interface PickerSlotOptions {
  /** Shared pool for the Verb Form, `''` (∅) guaranteed first. */
  prefix: string[];
  /** The current verb's real stems only (no decoys, no ∅). */
  stem: string[];
  /** Shared pool for the Verb Form, `''` (∅) guaranteed first. */
  suffix: string[];
}

/** Guarantee the explicit ∅ option exists and sorts first in affix slot lists. */
function withEmptyFirst(values: readonly string[]): string[] {
  return [EMPTY_OPTION, ...values.filter((value) => value !== EMPTY_OPTION)];
}

/**
 * Build the tile options for all three slots:
 * - prefix/suffix from the shared per-form paradigm pools (`getPools`),
 * - stem options from the current verb's own `stems` array only.
 *
 * Every real option is shown — no artificial cap, no decoy stems.
 */
export function getPickerSlotOptions(
  verbs: readonly Verb[],
  form: VerbForm,
  verb: Verb,
): PickerSlotOptions {
  const pools = getPools(verbs, form);

  // Dataset invariants say `stems` is ordered and unique; dedupe defensively
  // while preserving order so tiles never repeat.
  const stems: string[] = [];
  for (const stem of verb.stems) {
    if (!stems.includes(stem)) stems.push(stem);
  }

  return {
    prefix: withEmptyFirst(pools.prefixes),
    stem: stems,
    suffix: withEmptyFirst(pools.suffixes),
  };
}

/** Outcome of validating one picker attempt against the target conjugation. */
export interface PickerAttemptResult {
  /**
   * Exact-match result per slot in canonical RTL order
   * `[prefix, stem, suffix]`.
   */
  slotResults: [boolean, boolean, boolean];
  /** True only when all three slots match exactly. */
  correct: boolean;
}

/**
 * Validate a completed selection against the target conjugation entry with
 * exact tile matching — display forms compared verbatim, harakat included
 * (spec user story 25).
 */
export function validatePickerAttempt(
  selected: ResolvedPickerSelection,
  entry: ConjugationEntry,
): PickerAttemptResult {
  const slotResults: [boolean, boolean, boolean] = [
    selected.prefix === entry.morphemes.prefix,
    selected.stem === entry.morphemes.stem,
    selected.suffix === entry.morphemes.suffix,
  ];
  return {
    slotResults,
    correct: slotResults.every((slotCorrect) => slotCorrect),
  };
}

/** Per-slot result for one slot key (positional `slotResults` lookup). */
export function slotResultFor(attempt: PickerAttemptResult, key: PickerSlotKey): boolean {
  return attempt.slotResults[SLOT_INDEX[key]];
}

/** The tile value the learner should have picked in a slot. */
export function targetMorphemeFor(entry: ConjugationEntry, key: PickerSlotKey): string {
  return entry.morphemes[key];
}

/**
 * Everything the picker UI needs to render feedback state: the validation
 * outcome plus the target entry that supplies the revealed correct tiles and
 * the canonical vocalized word.
 */
export interface PickerFeedbackModel {
  attempt: PickerAttemptResult;
  entry: ConjugationEntry;
}
