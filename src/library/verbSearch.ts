/**
 * Verb Library live search (spec §4, user story 37).
 *
 * One query string matches a verb when it hits ANY of:
 * 1. the Russian gloss (`писать`),
 * 2. the Arabic Citation Form, **harakat-insensitive** — both the query and
 *    the citation are normalized via `normalizeArabic` + `stripHarakat`, so
 *    `كتب` finds `كَتَبَ` and typing the harakat yourself also works,
 * 3. the Root skeleton (`ك-ت-ب`) — root separators are stripped from both
 *    sides, so `كتب`, `ك-ت-ب` and `ك-تب` all match.
 *
 * Filtering runs in memory over the 30-verb dataset on every keystroke; no
 * debounce (spec: «Debounce unnecessary; filter in memory»).
 *
 * Pure module, no React.
 */

import { normalizeArabic, stripHarakat, stripTatweel } from '../lib/arabic';
import type { Verb } from '../types/verb';
import { matchesTagFilter, type TagFilter } from './tagFilter';

/**
 * ASCII hyphen, Unicode dash variants and minus — separators used in `Root`
 * display strings (the dataset uses ASCII `-`, e.g. `ك-ت-ب`).
 */
const ROOT_SEPARATOR_PATTERN = /[\u002D\u2010-\u2015\u2212]/g;

/**
 * Normalize free search input for matching: NFC, strip harakat (so harakat
 * typed in the query never block a match), strip tatweel and root
 * separators, trim, lowercase (for Russian glosses). The lowercase step is a
 * no-op for Arabic and the separator/harakat strips are no-ops for Cyrillic,
 * so ONE normalized query serves all three haystacks.
 */
export function normalizeVerbQuery(raw: string): string {
  return stripHarakat(normalizeArabic(raw))
    .replace(ROOT_SEPARATOR_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** `Root` skeleton with separators removed, harakat-insensitive (`ك-ت-ب` → `كتب`). */
function rootBare(verb: Verb): string {
  return stripHarakat(normalizeArabic(verb.root)).replace(ROOT_SEPARATOR_PATTERN, '');
}

/** Citation Form without harakat/tatweel — the harakat-insensitive search key. */
function citationBare(verb: Verb): string {
  return stripTatweel(stripHarakat(normalizeArabic(verb.citation)));
}

/**
 * Does the already-normalized query match one verb? Empty query matches
 * everything (the unfiltered catalog view).
 */
export function matchesNormalizedQuery(verb: Verb, normalizedQuery: string): boolean {
  if (normalizedQuery === '') return true;
  return (
    verb.ru.toLowerCase().includes(normalizedQuery) ||
    citationBare(verb).includes(normalizedQuery) ||
    rootBare(verb).includes(normalizedQuery)
  );
}

export interface VerbLibraryFilters {
  /** Single-select tag pill value (`Все` = no tag restriction). */
  readonly tag: TagFilter;
  /** Raw search input; normalized here. */
  readonly query: string;
}

/**
 * Apply the library filters to the dataset, preserving curated order
 * (user stories 36–37). An empty normalized query and the `Все` tag short-
 * circuit to the input array (no copy).
 */
export function filterVerbs(
  verbs: readonly Verb[],
  filters: VerbLibraryFilters,
): readonly Verb[] {
  const normalizedQuery = normalizeVerbQuery(filters.query);
  if (filters.tag === 'all' && normalizedQuery === '') return verbs;
  return verbs.filter(
    (verb) =>
      matchesTagFilter(verb, filters.tag) &&
      matchesNormalizedQuery(verb, normalizedQuery),
  );
}

/** Is any library filter active (search text or a concrete tag)? */
export function hasActiveFilters(filters: VerbLibraryFilters): boolean {
  return filters.tag !== 'all' || normalizeVerbQuery(filters.query) !== '';
}
