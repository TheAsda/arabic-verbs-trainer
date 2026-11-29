/**
 * Drill Screen orchestrator — owns the Тренировка tab phase machine
 * `idle → active → summary` (spec §4, ticket 18).
 *
 * - `idle` renders `DrillSetup` (this ticket).
 * - `active` renders the drill session — ticket 19 replaces the placeholder;
 *   it receives the started `DrillSession` and drives the pure engine
 *   (recordAnswer / markDontKnow / markPeek / advance) through `setSession`.
 * - `summary` renders the Session Summary — ticket 20 replaces the
 *   placeholder; it calls `finishEarly(session)` / reads `buildSummary`
 *   results, then `returnToSetup()` to come back.
 *
 * Session construction lives here so every launch path (setup filters,
 * Mistake Pool, pinned Single-verb Drill) shares one sampling + wiring:
 * `buildPool`/`buildMistakePool` → `sampleSession` → `startSession` with
 * `hooks.onOutcome = recordOutcome` (immediate `avt:progress` writes).
 *
 * External launches (ticket 21 Verb Library «Тренировать», ticket 20
 * «Повторить ошибки» on the summary) arrive through `sessionController.ts`.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildMistakePool,
  buildPool,
  sampleSession,
  startSession,
  type DrillItem,
  type DrillPoolConfig,
  type DrillSession,
  type SessionSummary,
} from '../lib/drill';
import { usePrefs } from '../store/prefs';
import { useProgress } from '../store/progress';
import { allVerbs } from '../data/verbs';
import { DrillSetup } from './DrillSetup';
import {
  consumePendingLaunch,
  registerDrillSessionController,
  type DrillLaunch,
} from './sessionController';

/** The Тренировка tab phases (spec §4). */
export type DrillPhase = 'idle' | 'active' | 'summary';

/**
 * TEMPORARY extension point (ticket 19 replaces it): minimal confirmation
 * that a session started. «Завершить» with 0 answered items aborts back to
 * the setup, mirroring the engine's `finishEarly` semantics.
 */
function ActiveDrillPlaceholder({
  session,
  onExit,
}: {
  session: DrillSession;
  onExit(): void;
}) {
  return (
    <section className="mx-auto w-full max-w-2xl rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <h1 className="text-xl font-bold tracking-tight text-ink">Сессия запущена</h1>
      <p className="mt-2 text-sm tabular-nums text-ink-muted">
        Вопросов в сессии: {session.items.length}. Экран тренировки появится здесь (тикет 19).
      </p>
      <button
        type="button"
        onClick={onExit}
        className="mt-6 min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Вернуться к настройкам
      </button>
    </section>
  );
}

/**
 * TEMPORARY extension point (ticket 20 replaces it): the Session Summary
 * phase. Nothing sets `summary` yet in this ticket — the phase exists so the
 * state machine is complete.
 */
function SummaryPlaceholder({
  summary,
  onExit,
}: {
  summary: SessionSummary;
  onExit(): void;
}) {
  return (
    <section className="mx-auto w-full max-w-2xl rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <h1 className="text-xl font-bold tracking-tight text-ink">Итоги сессии</h1>
      <p className="mt-2 text-sm tabular-nums text-ink-muted">
        Экран итогов появится здесь (тикет 20). Ответлено: {summary.answered} из {summary.total}.
      </p>
      <button
        type="button"
        onClick={onExit}
        className="mt-6 min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        К настройкам
      </button>
    </section>
  );
}

export function DrillScreen() {
  const { prefs } = usePrefs();
  const { recordOutcome, mistakePool } = useProgress();

  const [phase, setPhase] = useState<DrillPhase>('idle');
  const [session, setSession] = useState<DrillSession | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);

  /** Start a session over a sampled item order and switch to the active phase. */
  const beginSession = useCallback(
    (items: readonly DrillItem[]) => {
      setSession(
        startSession({
          items,
          verbs: allVerbs,
          hooks: { onOutcome: recordOutcome },
        }),
      );
      setSummary(null);
      setPhase('active');
    },
    [recordOutcome],
  );

  /**
   * Build + sample the pool for a launch request. Mistake Pool sessions
   * ignore active filters and run the capped pool (`'all'` of ≤ 30 items,
   * recency-first); filtered/pinned sessions sample the preset length.
   */
  const startDrill = useCallback(
    (launch: DrillLaunch) => {
      if (launch.kind === 'mistakes') {
        const items = sampleSession(
          buildMistakePool(allVerbs, mistakePool),
          'all',
        );
        if (items.length > 0) beginSession(items);
        return;
      }
      const config: DrillPoolConfig = {
        tags: prefs.drillSetup.tags,
        forms: prefs.drillSetup.forms,
        pronounSubset: prefs.drillSetup.pronounSubset,
        pinnedVerbId: launch.kind === 'pinned' ? launch.verbId : undefined,
      };
      const items = sampleSession(buildPool(allVerbs, config), prefs.drillSetup.sessionLength);
      if (items.length > 0) beginSession(items);
    },
    [prefs.drillSetup, mistakePool, beginSession],
  );

  // The controller registry must reach the latest closure even while the
  // active phase re-renders: keep a ref in sync after every render commit.
  const startDrillRef = useRef(startDrill);
  useEffect(() => {
    startDrillRef.current = startDrill;
  }, [startDrill]);

  // Register as the launch target (ticket 21/20 entry points) and consume a
  // launch parked while this screen was unmounted (e.g. requested from #/verbs).
  useEffect(() => {
    registerDrillSessionController({
      startDrill: (launch) => startDrillRef.current(launch),
    });
    const pending = consumePendingLaunch();
    if (pending) startDrillRef.current(pending);
    return () => registerDrillSessionController(null);
  }, []);

  /** Back to setup; clears the session. Reused as «Завершить»-abort and summary exit. */
  const returnToSetup = useCallback(() => {
    setSession(null);
    setSummary(null);
    setPhase('idle');
  }, []);

  if (phase === 'active' && session) {
    // Ticket 19 replaces ActiveDrillPlaceholder with the real drill view;
    // session state + setSession stay here in the orchestrator.
    return <ActiveDrillPlaceholder session={session} onExit={returnToSetup} />;
  }

  if (phase === 'summary' && summary) {
    // Ticket 20 replaces SummaryPlaceholder with the Session Summary view.
    return <SummaryPlaceholder summary={summary} onExit={returnToSetup} />;
  }

  return <DrillSetup onStart={startDrill} />;
}
