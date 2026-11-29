/**
 * Verb Library single-select Verb Tag filter (spec §4, user story 37).
 *
 * The library uses one ACTIVE tag at a time (`Все` = no tag restriction),
 * unlike the Drill Setup multi-select: a pill group of
 * `Все` / `3 буквы` / `4 буквы` / `исключения`, defaulting to `Все`.
 *
 * Pure module, no React.
 */

import { VERB_TAG_ORDER } from '../lib/labels';
import type { Verb, VerbTag } from '../types/verb';

/** Single-select tag filter value: the `Все` sentinel or one concrete Verb Tag. */
export type TagFilter = 'all' | VerbTag;

/** Default library filter state (user story 37: unfiltered catalog first). */
export const DEFAULT_TAG_FILTER: TagFilter = 'all';

/** One pill in the tag filter group, in display order: `Все` then canonical tags. */
export interface TagFilterOption {
  readonly value: TagFilter;
  readonly label: string;
}

/** Pill options for the library filter group, in canonical display order. */
export const TAG_FILTER_OPTIONS: readonly TagFilterOption[] = [
  { value: 'all', label: 'Все' },
  ...VERB_TAG_ORDER.map((tag: VerbTag): TagFilterOption => ({ value: tag, label: tag })),
];

/** Does `verb` carry the tag selected by `filter`? (`Все` matches everything.) */
export function matchesTagFilter(verb: Verb, filter: TagFilter): boolean {
  return filter === 'all' || verb.tags.includes(filter);
}
