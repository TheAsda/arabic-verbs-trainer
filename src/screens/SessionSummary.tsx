/**
 * Session Summary screen — the final phase of a drill session (spec §4,
 * user story 35; ticket 20). Rendered by the `DrillScreen` orchestrator once
 * the engine hands over a finished `SessionSummary` (queue exhausted or
 * «Завершить» with ≥ 1 answered item). Pure presentation over the engine
 * payload — no engine calls, no progress-store access:
 *
 * - Score header: clean score + accuracy, e.g. `8 / 10 — 80%`
 *   (tabular-nums; the accuracy suffix is dropped if nothing was answered —
 *   unreachable in practice since a summary always has ≥ 1 resolved item).
 * - Review list of missed/assisted items: Citation Form + Russian gloss,
 *   Verb Form label, vocalized pronoun + Russian gender/number label, and
 *   the canonical vocalized answer (`.ar` bidi-isolated, generous
 *   line-height via the shared `ar-cell` scale).
 * - Actions:
 *   - `Повторить ошибки (N)` — only when N > 0; launches a Mistake Pool
 *     session of EXACTLY the N shown (story 35): the button passes the
 *     engine's `repeatMistakes` keys through the `sessionController`
 *     registry, so the pool is built from this session's mistakes alone
 *     (Drill Setup's own button keeps launching the whole accumulated pool
 *     per story 44).
 *   - `Ещё раз` — fresh session with the same setup config, i.e. re-runs the
 *     same session kind the just-finished one was launched with (filtered /
 *     mistake / pinned).
 *   - `Настройки` — `onExit` (the orchestrator's `returnToSetup`).
 * - Clean-run state (`N === 0`): «Все ответы верные!» banner and just
 *   `Ещё раз` / `Настройки` — no review list, no repeat action.
 *
 * Launch requests go through `sessionController.ts`: the mounted
 * orchestrator is the registered controller, so a request from this phase
 * starts the next session in place (phase `summary` → `active`).
 */

import { useCallback } from 'react';
import type { SessionSummary as SessionSummaryData, SummaryEntry } from '../lib/drill';
import { VERB_FORM_LABELS } from '../lib/labels';
import {
  startFilteredDrill,
  startMistakeDrill,
  startPinnedDrill,
  type DrillLaunch,
} from './sessionController';

export interface SessionSummaryProps {
  /** Engine summary payload handed over by the `DrillScreen` orchestrator. */
  summary: SessionSummaryData;
  /** Launch that started the just-finished session — «Ещё раз» re-runs it. */
  previousLaunch: DrillLaunch;
  /** «Настройки»: back to Drill Setup (orchestrator `returnToSetup`). */
  onExit(): void;
}

/** Why an item landed in the review list — chip label + feedback tokens. */
function outcomeChip(entry: SummaryEntry): { label: string; className: string } {
  if (entry.assisted) {
    // Pre-submit Conjugation Table peek — peek-penalty (fusion) tokens.
    return { label: 'Просмотр', className: 'bg-fusion-surface text-fusion' };
  }
  if (entry.answeredVia === 'dont-know') {
    return { label: 'Не знаю', className: 'bg-mistake-surface text-mistake' };
  }
  return { label: 'Ошибка', className: 'bg-mistake-surface text-mistake' };
}

/** One compact review row: prompt context + the canonical vocalized answer. */
function ReviewRow({ entry }: { entry: SummaryEntry }) {
  const chip = outcomeChip(entry);
  return (
    <li className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0">
      {/* Citation Form + gloss (same pairing as the drill prompt card) */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span dir="rtl" lang="ar" className="ar ar-cell font-bold text-ink">
            {entry.verbCitation}
          </span>
          <span className="text-sm font-semibold text-ink-muted">{entry.ru}</span>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${chip.className}`}
        >
          {chip.label}
        </span>
      </div>

      {/* Verb Form label + pronoun (Arabic + explicit Russian label) */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="rounded-full bg-accent-tint px-2.5 py-0.5 text-xs font-semibold text-accent">
          {VERB_FORM_LABELS[entry.form]}
        </span>
        <span dir="rtl" lang="ar" className="ar ar-cell font-semibold text-ink-muted">
          {entry.pronoun}
        </span>
        <span className="text-sm text-ink-muted">— {entry.pronounRu}</span>
      </div>

      {/* Canonical vocalized answer — the thing to review */}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-sm text-ink-muted">Ответ:</span>
        <span dir="rtl" lang="ar" className="ar ar-cell font-bold text-ink">
          {entry.vocalized}
        </span>
      </div>
    </li>
  );
}

export function SessionSummary({
  summary,
  previousLaunch,
  onExit,
}: SessionSummaryProps) {
  const mistakeCount = summary.repeatMistakes.length;
  const allClean = mistakeCount === 0;

  /** «Ещё раз»: fresh session, same setup config = same launch kind. */
  const launchAgain = useCallback(() => {
    if (previousLaunch.kind === 'mistakes') startMistakeDrill();
    else if (previousLaunch.kind === 'pinned' && previousLaunch.verbId !== undefined)
      startPinnedDrill(previousLaunch.verbId);
    else startFilteredDrill();
  }, [previousLaunch]);

  /** «Повторить ошибки (N)»: queue exactly the N shown (story 35). */
  const repeatMistakes = useCallback(
    () => startMistakeDrill(summary.repeatMistakes),
    [summary.repeatMistakes],
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {/* Score header: clean score + accuracy, tabular numerals (story 35) */}
      <section
        aria-label="Итоги сессии"
        className="rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <h1 className="text-xl font-bold tracking-tight text-ink">Итоги сессии</h1>
        <p className="mt-2 text-3xl font-bold tabular-nums text-ink">
          {summary.answeredClean} / {summary.total}
          {summary.answered > 0 ? ` — ${summary.accuracy}%` : ''}
        </p>
      </section>

      {/* Clean run: no review list, no repeat action — encouragement only */}
      {allClean ? (
        <p
          role="status"
          className="rounded-xl border border-correct-border bg-correct-surface px-4 py-3 text-base font-semibold text-correct"
        >
          Все ответы верные!
        </p>
      ) : (
        /* Review list of missed/assisted items, in session order */
        <section
          aria-label="Разбор ответов"
          className="flex flex-col rounded-2xl border border-border bg-surface p-5 sm:p-6"
        >
          <h2 className="text-sm font-semibold text-ink">Разбор ответов</h2>
          <ul className="mt-1 flex flex-col divide-y divide-border">
            {summary.review.map((entry) => (
              <ReviewRow key={entry.key} entry={entry} />
            ))}
          </ul>
        </section>
      )}

      {/* Actions (all ≥ 44px touch targets, spec §6) */}
      <section
        aria-label="Действия"
        className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        {mistakeCount > 0 ? (
          <button
            type="button"
            onClick={repeatMistakes}
            className={[
              'min-h-11 w-full rounded-xl border border-fusion-border bg-fusion-surface px-4 text-base font-semibold text-fusion transition-colors',
              'hover:bg-fusion hover:text-white',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fusion',
            ].join(' ')}
          >
            Повторить ошибки ({mistakeCount})
          </button>
        ) : null}
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={launchAgain}
            className={[
              'min-h-11 flex-1 rounded-xl bg-accent px-4 text-base font-semibold text-white transition-colors',
              'hover:bg-accent-hover',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            ].join(' ')}
          >
            Ещё раз
          </button>
          <button
            type="button"
            onClick={onExit}
            className={[
              'min-h-11 flex-1 rounded-xl border border-border bg-surface px-4 text-base font-medium text-ink-muted transition-colors',
              'hover:bg-surface-muted hover:text-ink',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            ].join(' ')}
          >
            Настройки
          </button>
        </div>
      </section>
    </div>
  );
}

export default SessionSummary;
