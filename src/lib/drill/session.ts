/**
 * Unified Drill Session state machine (spec §4, stories 29–35; ticket 15).
 *
 * Pure and immutable: every action returns the next `DrillSession` state, so
 * screens hold it in `useState` and swap it per interaction. The session is
 * wired to the progress store through the `onOutcome` hook (screens pass
 * `useProgress().recordOutcome`): each outcome is forwarded synchronously
 * and immediately, exactly once per item — missed, skipped and pre-submit
 * peeked items are never re-queued (the session walks a fixed sampled order).
 *
 * Outcome rules:
 * - `recordAnswer(key, 'clean' | 'mistake')` — submitted answer; a mistake
 *   immediately reveals the canonical answer.
 * - `markDontKnow(key)` — «Не знаю»: mistake + immediate reveal.
 * - `markPeek(key, 'pre-submit')` — Conjugation Table opened before
 *   submitting: the item is pushed as an assisted mistake right away and the
 *   record carries the `assisted` flag for the inline penalty banner; the
 *   first outcome wins, so a later submission cannot overwrite it.
 * - `markPeek(key, 'post-submit')` — free, no write, no penalty.
 * - `finishEarly()` — «Завершить»: ≥ 1 resolved item → Session Summary;
 *   0 resolved → `abort` (caller returns to Drill Setup / Verb Library).
 */

import type { Verb } from '../../types/verb';
import { buildVerbIndex, resolveDrillItem } from './pool';
import type {
  AnsweredVia,
  DrillItem,
  DrillItemKey,
  DrillOutcome,
  DrillSession,
  DrillSessionHooks,
  ItemRecord,
  PeekPhase,
  SessionExit,
  SessionSummary,
  SummaryEntry,
} from './types';

/** Start a session over a sampled item order. */
export function startSession(params: {
  items: readonly DrillItem[];
  verbs: readonly Verb[];
  hooks?: DrillSessionHooks;
}): DrillSession {
  return {
    items: [...params.items],
    index: 0,
    records: new Map(),
    verbIndex: buildVerbIndex(params.verbs),
    hooks: params.hooks ?? {},
  };
}

/** The current prompt item, or `null` once every item is resolved. */
export function currentItem(session: DrillSession): DrillItem | null {
  return session.index < session.items.length ? session.items[session.index] : null;
}

/**
 * Record of the current item once resolved — the pre-submit peek penalty
 * banner reads `currentRecord(session)?.assisted`.
 */
export function currentRecord(session: DrillSession): ItemRecord | null {
  const item = currentItem(session);
  return item ? (session.records.get(item.key) ?? null) : null;
}

/** Is every item in the session resolved? */
export function isSessionComplete(session: DrillSession): boolean {
  return session.index >= session.items.length;
}

/** Number of resolved items (answered / «Не знаю» / pre-submit peeked). */
export function answeredCount(session: DrillSession): number {
  return session.records.size;
}

function withRecord(session: DrillSession, record: ItemRecord): DrillSession {
  const records = new Map(session.records);
  records.set(record.item.key, record);
  return { ...session, records };
}

/**
 * Resolve an item: pushes the outcome through `hooks.onOutcome` exactly once
 * (first outcome wins — pre-submit peeked items keep their assisted mistake)
 * and stores the record. Unknown keys are ignored defensively.
 */
function resolveItem(
  session: DrillSession,
  key: DrillItemKey,
  outcome: DrillOutcome,
  answeredVia: AnsweredVia,
  assisted: boolean,
): DrillSession {
  if (session.records.has(key)) return session;
  const item = session.items.find((candidate) => candidate.key === key);
  if (!item) return session;
  session.hooks.onOutcome?.(key, outcome);
  return withRecord(session, {
    item,
    outcome,
    assisted,
    revealed: true,
    answeredVia,
  });
}

/**
 * Submitted answer (`'clean'` / `'mistake'`) — forwarded to the progress
 * store immediately, never re-queued. An item already marked by a pre-submit
 * peek keeps its assisted mistake; no second write happens.
 */
export function recordAnswer(
  session: DrillSession,
  key: DrillItemKey,
  outcome: DrillOutcome,
): DrillSession {
  return resolveItem(session, key, outcome, 'answer', false);
}

/** «Не знаю»: immediately reveal the canonical answer and mark a mistake. */
export function markDontKnow(session: DrillSession, key: DrillItemKey): DrillSession {
  return resolveItem(session, key, 'mistake', 'dont-know', false);
}

/**
 * Conjugation Table peek (story 31): `pre-submit` pushes the item as an
 * assisted mistake immediately (penalty banner via `assisted`);
 * `post-submit` is free — no write, no penalty.
 */
export function markPeek(
  session: DrillSession,
  key: DrillItemKey,
  phase: PeekPhase,
): DrillSession {
  if (phase === 'post-submit') return session;
  return resolveItem(session, key, 'mistake', 'pre-submit-peek', true);
}

/** Advance to the next item. No-op at the end; never re-queues resolved items. */
export function advance(session: DrillSession): DrillSession {
  if (isSessionComplete(session)) return session;
  return { ...session, index: session.index + 1 };
}

/** Build the Session Summary (story 35) over all resolved items. */
export function buildSummary(session: DrillSession): SessionSummary {
  const total = session.items.length;
  const review: SummaryEntry[] = [];
  const repeatMistakes: DrillItemKey[] = [];
  let answeredClean = 0;
  let answeredMistake = 0;

  for (const item of session.items) {
    const record = session.records.get(item.key);
    if (!record) continue;
    if (record.outcome === 'clean') {
      answeredClean += 1;
      continue;
    }
    // Missed / assisted items only (story 35 review list).
    answeredMistake += 1;
    repeatMistakes.push(item.key);
    const resolved = resolveDrillItem(session.verbIndex, item);
    if (!resolved) continue; // defensive: unknown verb/conjugation — drop from review
    review.push({
      key: item.key,
      verbId: item.verbId,
      verbCitation: resolved.verb.citation,
      ru: resolved.verb.ru,
      form: item.verbForm,
      pronoun: resolved.pronoun.arabic,
      pronounRu: resolved.pronoun.ru,
      vocalized: resolved.conjugation.vocalized,
      assisted: record.assisted,
      answeredVia: record.answeredVia,
    });
  }

  return {
    total,
    answered: answeredClean + answeredMistake,
    answeredClean,
    answeredMistake,
    accuracy: total === 0 ? 0 : Math.round((answeredClean / total) * 100),
    review,
    repeatMistakes,
  };
}

/**
 * `Завершить` early exit (story 34): ≥ 1 resolved item → Session Summary
 * (progress already persisted); 0 resolved → `abort` — the caller returns to
 * Drill Setup (or Verb Library for a Single-verb Drill).
 */
export function finishEarly(session: DrillSession): SessionExit {
  if (answeredCount(session) === 0) return { kind: 'abort' };
  return { kind: 'summary', summary: buildSummary(session) };
}
