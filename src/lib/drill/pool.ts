/**
 * Drill pool building (spec §4, ticket 15).
 *
 * - `buildPool` — OR-union Verb Tag filter across all verbs × selected Verb
 *   Forms × Pronoun Subset (the imperative form is restricted to the subset's
 *   imperative intersection: 5/3/2 for `all13`/`core8`/`singular5`), with an
 *   optional single-verb pin (Single-verb Drill; the pin overrides the tag
 *   filter so a pinned verb stays drillable under any active tags).
 * - `buildMistakePool` — Mistake Pool session pool: active filters are
 *   ignored, capped at 30 items taken most recently practiced first. The
 *   progress store's `mistakePool` is oldest-first, so the cap slices from
 *   the END of that array.
 * - `countAvailable` — the live `Доступно форм: N` number, respecting all
 *   filters including the imperative/pronoun intersection.
 *
 * Pure module, no React. Takes `Verb[]` as an explicit input (never imports
 * the dataset); unknown verb ids and malformed item keys are ignored safely.
 */

import type {
  ConjugationEntry,
  ImperativePronounId,
  PronounId,
  Verb,
  VerbForm,
} from '../../types/verb';
import {
  IMPERATIVE_PRONOUN_IDS,
  PRONOUN_BY_ID,
  PRONOUN_IDS,
  PRONOUN_SUBSET_PRESETS,
  type PronounInfo,
  type PronounSubset,
} from '../pronouns';
import { VERB_FORM_ORDER } from '../labels';
import type { DrillItem, DrillItemKey, DrillPool, DrillPoolConfig } from './types';

/** Maximum Mistake Pool session size (spec §4: `Повторить ошибки (N)` ≤ 30). */
export const MISTAKE_POOL_CAP = 30;

const VERB_FORMS: readonly VerbForm[] = VERB_FORM_ORDER;
const VERB_FORM_STRINGS: readonly string[] = VERB_FORMS;
const PRONOUN_STRINGS: readonly string[] = PRONOUN_IDS;
const IMPERATIVE_PRONOUN_STRINGS: readonly string[] = IMPERATIVE_PRONOUN_IDS;

/**
 * Drill pronouns for a Verb Form under a Pronoun Subset:
 * the full subset for `past`/`present`, the second-person imperative
 * intersection for `imperative` (5/3/2 per subset).
 */
export function pronounsForForm(
  pronounSubset: PronounSubset,
  verbForm: VerbForm,
): readonly PronounId[] {
  const preset = PRONOUN_SUBSET_PRESETS[pronounSubset];
  return verbForm === 'imperative' ? preset.imperativePronounIds : preset.pronounIds;
}

/** Canonical item key — same `${verbId}:${verbForm}:${pronounId}` format as `avt:progress`. */
export function makeDrillItemKey(
  verbId: string,
  verbForm: VerbForm,
  pronounId: PronounId,
): DrillItemKey {
  return `${verbId}:${verbForm}:${pronounId}`;
}

/** Build a drill item with its canonical key. */
export function makeDrillItem(
  verbId: string,
  verbForm: VerbForm,
  pronounId: PronounId,
): DrillItem {
  return { verbId, verbForm, pronounId, key: makeDrillItemKey(verbId, verbForm, pronounId) };
}

/** `verbId → Verb` lookup shared by prompt rendering and summary building. */
export function buildVerbIndex(verbs: readonly Verb[]): ReadonlyMap<string, Verb> {
  return new Map(verbs.map((verb) => [verb.id, verb]));
}

/**
 * Build the filtered/pinned drill pool. Items follow dataset verb order, then
 * canonical Verb Form order, then canonical pronoun order; sampling handles
 * randomization. Empty `tags` or empty `forms` yields an empty pool
 * (Drill Setup prevents that state — story 10).
 */
export function buildPool(verbs: readonly Verb[], config: DrillPoolConfig): DrillPool {
  const selected =
    config.pinnedVerbId !== undefined
      ? verbs.filter((verb) => verb.id === config.pinnedVerbId)
      : verbs.filter((verb) => verb.tags.some((tag) => config.tags.includes(tag)));

  const items: DrillItem[] = [];
  for (const verb of selected) {
    for (const verbForm of VERB_FORMS) {
      if (!config.forms.includes(verbForm)) continue;
      for (const pronounId of pronounsForForm(config.pronounSubset, verbForm)) {
        items.push(makeDrillItem(verb.id, verbForm, pronounId));
      }
    }
  }
  return {
    items,
    verbIds: selected.map((verb) => verb.id),
    sampling: 'random',
  };
}

/** The live `Доступно форм: N` number for the current filters (story 11). */
export function countAvailable(verbs: readonly Verb[], config: DrillPoolConfig): number {
  return buildPool(verbs, config).items.length;
}

interface ParsedItemKey {
  readonly verbId: string;
  readonly verbForm: VerbForm;
  readonly pronounId: PronounId;
}

/** Defensive item-key parse: known Verb Form, valid pronoun for that form, known verb. */
function parseItemKey(
  verbsById: ReadonlyMap<string, Verb>,
  key: string,
): ParsedItemKey | null {
  const parts = key.split(':');
  if (parts.length !== 3) return null;
  const [verbId, rawForm, rawPronoun] = parts;
  if (!VERB_FORM_STRINGS.includes(rawForm)) return null;
  const verbForm = rawForm as VerbForm;
  if (
    verbForm === 'imperative'
      ? !IMPERATIVE_PRONOUN_STRINGS.includes(rawPronoun)
      : !PRONOUN_STRINGS.includes(rawPronoun)
  ) {
    return null;
  }
  if (!verbsById.has(verbId)) return null;
  return { verbId, verbForm, pronounId: rawPronoun as PronounId };
}

/**
 * Build the Mistake Pool session pool (story 44): active filters are ignored,
 * unique keys are kept in given order (the store's `mistakePool` is
 * oldest-first) and capped at {@link MISTAKE_POOL_CAP} taken from the END —
 * the most recently practiced mistakes. Unknown verbs and malformed keys are
 * skipped safely. Pass `cap: Number.POSITIVE_INFINITY` to lift the cap — the
 * story-35 «Повторить ошибки (N)» path does that so the queued items are
 * exactly the N the summary showed. The pool keeps `recency` sampling:
 * sessions prioritize the most recent mistakes while still avoiding
 * back-to-back same-verb items when > 1 verb is present.
 */
export function buildMistakePool(
  verbs: readonly Verb[],
  mistakeKeys: readonly string[],
  cap: number = MISTAKE_POOL_CAP,
): DrillPool {
  const verbsById = buildVerbIndex(verbs);

  // Walk newest → oldest (reverse of the oldest-first input), dedupe, cap.
  const cappedKeys: string[] = [];
  const seen = new Set<string>();
  for (let i = mistakeKeys.length - 1; i >= 0 && cappedKeys.length < cap; i--) {
    const key = mistakeKeys[i];
    if (seen.has(key)) continue;
    seen.add(key);
    cappedKeys.push(key);
  }

  const items: DrillItem[] = [];
  const verbIds: string[] = [];
  const verbSeen = new Set<string>();
  for (const key of cappedKeys) {
    const parsed = parseItemKey(verbsById, key);
    if (!parsed) continue;
    items.push(makeDrillItem(parsed.verbId, parsed.verbForm, parsed.pronounId));
    if (!verbSeen.has(parsed.verbId)) {
      verbSeen.add(parsed.verbId);
      verbIds.push(parsed.verbId);
    }
  }
  return { items, verbIds, sampling: 'recency' };
}

/** The `Повторить ошибки (N)` number: unique valid mistakes, capped at 30. */
export function countMistakePool(
  verbs: readonly Verb[],
  mistakeKeys: readonly string[],
): number {
  return buildMistakePool(verbs, mistakeKeys).items.length;
}

/** A drill item resolved against the dataset: verb + pronoun + conjugation cell. */
export interface ResolvedDrillItem {
  readonly verb: Verb;
  readonly pronoun: PronounInfo;
  readonly conjugation: ConjugationEntry;
}

/** Resolve a drill item to its dataset cells; `null` when unknown/defensively incomplete. */
export function resolveDrillItem(
  verbsById: ReadonlyMap<string, Verb>,
  item: DrillItem,
): ResolvedDrillItem | null {
  const verb = verbsById.get(item.verbId);
  if (!verb) return null;
  const pronoun = PRONOUN_BY_ID[item.pronounId];
  const conjugation =
    item.verbForm === 'imperative'
      ? verb.conjugations.imperative[item.pronounId as ImperativePronounId]
      : verb.conjugations[item.verbForm][item.pronounId];
  if (!conjugation) return null;
  return { verb, pronoun, conjugation };
}
