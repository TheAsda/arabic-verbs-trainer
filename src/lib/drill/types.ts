/**
 * Unified Drill Session engine — shared types (spec §4, ticket 15).
 *
 * Pure types: no React, no dataset import. The engine never imports
 * `verbs.json` — every call takes `Verb[]` (ticket 13's `allVerbs`) as an
 * explicit input parameter, which the screens pass in.
 */

import type { PronounId, Verb, VerbForm, VerbTag } from '../../types/verb';
import type { PronounSubset } from '../pronouns';

/**
 * Canonical progress record key `${verbId}:${verbForm}:${pronounId}` —
 * structurally identical to the progress store's `ItemKey` (`avt:progress`),
 * redeclared here so the pure engine never imports the React store.
 */
export type DrillItemKey = `${string}:${VerbForm}:${PronounId}`;

/** One drillable conjugation card: `(verbId, Verb Form, Pronoun)`. */
export interface DrillItem {
  readonly verbId: string;
  readonly verbForm: VerbForm;
  readonly pronounId: PronounId;
  readonly key: DrillItemKey;
}

/** Session length presets persisted in `avt:prefs` (spec §5). */
export type SessionLength = 10 | 20 | 30 | 'all';

/** Canonical session length options: `10`, `20`, `30`, `Все`. */
export const SESSION_LENGTH_OPTIONS: readonly SessionLength[] = [10, 20, 30, 'all'];

/**
 * Filtered / pinned pool config.
 * - `tags` / `forms` are OR-union filters.
 * - `pronounSubset` drives the imperative pronoun intersection (5/3/2).
 * - `pinnedVerbId` (Single-verb Drill) restricts the verb set to one verb and
 *   overrides the tag filter (a pinned verb is always drillable).
 */
export interface DrillPoolConfig {
  readonly tags: readonly VerbTag[];
  readonly forms: readonly VerbForm[];
  readonly pronounSubset: PronounSubset;
  readonly pinnedVerbId?: string;
}

/** How a pool orders its items for a session. */
export type DrillSampling = 'random' | 'recency';

export interface DrillPool {
  readonly items: readonly DrillItem[];
  /** Distinct verb ids present in the pool, in pool order. */
  readonly verbIds: readonly string[];
  /** `random` for filtered/pinned pools; `recency` for the Mistake Pool. */
  readonly sampling: DrillSampling;
}

/**
 * Outcome of one conjugation — structurally identical to the progress
 * store's `ItemOutcome`; the screens forward it to `recordOutcome`.
 */
export type DrillOutcome = 'clean' | 'mistake';

/** How the current item got resolved. */
export type AnsweredVia = 'answer' | 'dont-know' | 'pre-submit-peek';

/** Conjugation Table peek phase relative to the submission (story 31). */
export type PeekPhase = 'pre-submit' | 'post-submit';

/** Resolved state of one session item. Created exactly once — first outcome wins. */
export interface ItemRecord {
  readonly item: DrillItem;
  readonly outcome: DrillOutcome;
  /** Pre-submit peek penalty: the item counts as an assisted mistake. */
  readonly assisted: boolean;
  /** The canonical answer was revealed during the drill. */
  readonly revealed: boolean;
  readonly answeredVia: AnsweredVia;
}

/**
 * Hooks wiring the pure engine to the progress store.
 * `onOutcome` is called synchronously and immediately on every answer /
 * «Не знаю» / pre-submit peek (spec §5 immediate writes).
 */
export interface DrillSessionHooks {
  readonly onOutcome?: (key: DrillItemKey, outcome: DrillOutcome) => void;
}

/**
 * Immutable session state: every engine action returns the next state, so
 * screens can hold it in `useState` and swap it on each interaction.
 */
export interface DrillSession {
  /** Sampled session order — fixed; items are never re-queued. */
  readonly items: readonly DrillItem[];
  /** Current item index; `=== items.length` once the session is complete. */
  readonly index: number;
  /** Resolved items by key (insertion order = session order). */
  readonly records: ReadonlyMap<DrillItemKey, ItemRecord>;
  /** `verbId → Verb` index built at `startSession` for prompt/summary resolution. */
  readonly verbIndex: ReadonlyMap<string, Verb>;
  readonly hooks: DrillSessionHooks;
}

/** One review-list entry of the Session Summary (story 35). */
export interface SummaryEntry {
  readonly key: DrillItemKey;
  readonly verbId: string;
  /** Vocalized Arabic Citation Form. */
  readonly verbCitation: string;
  /** Russian gloss of the verb. */
  readonly ru: string;
  readonly form: VerbForm;
  /** Vocalized Arabic pronoun, e.g. `هُمَا`. */
  readonly pronoun: string;
  /** Russian gender/number label, e.g. `они двое (м.)`. */
  readonly pronounRu: string;
  /** Canonical vocalized conjugated form (Unicode NFC). */
  readonly vocalized: string;
  /** Resolved via pre-submit peek (assisted mistake). */
  readonly assisted: boolean;
  readonly answeredVia: AnsweredVia;
}

/** Session Summary payload (story 35). */
export interface SessionSummary {
  /** Total session length (sampled item count). */
  readonly total: number;
  /** Items that got resolved (answered / «Не знаю» / pre-submit peek). */
  readonly answered: number;
  readonly answeredClean: number;
  readonly answeredMistake: number;
  /** `round(answeredClean / total × 100)` per the spec example `8 / 10 — 80%`. */
  readonly accuracy: number;
  /** Missed / assisted items with canonical vocalized forms, in session order. */
  readonly review: readonly SummaryEntry[];
  /** Mistake keys from this session — payload for `Повторить ошибки (N)`. */
  readonly repeatMistakes: readonly DrillItemKey[];
}

/** Result of `Завершить` (early exit, story 34). */
export type SessionExit =
  | { readonly kind: 'summary'; readonly summary: SessionSummary }
  | { readonly kind: 'abort' };
