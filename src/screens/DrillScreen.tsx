/**
 * Drill Screen orchestrator — owns the Тренировка tab phase machine
 * `idle → active → summary` (spec §4, ticket 18).
 *
 * - `idle` renders `DrillSetup` (this ticket).
 * - `active` renders `ActiveDrill` (ticket 19): the view receives the started
 *   `DrillSession`, drives the pure engine (recordAnswer / markDontKnow /
 *   markPeek / advance) through `onSessionChange={setSession}`, and reports
 *   exits via `onComplete` (→ `summary`) / `onAbort` (→ setup, or the Verb
 *   Library for a pinned Single-verb Drill — story 34).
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
import { useNavigate } from 'react-router-dom';
import {
  buildMistakePool,
  buildPool,
  sampleSession,
  startSession,
  type DrillItem,
  type DrillPoolConfig,
  type DrillSession,
  type SessionSummary as SessionSummaryData,
} from '../lib/drill';
import { usePrefs } from '../store/prefs';
import { useProgress } from '../store/progress';
import { allVerbs, getVerbById } from '../data/verbs';
import { ActiveDrill } from './ActiveDrill';
import { DrillSetup } from './DrillSetup';
import { SessionSummary } from './SessionSummary';
import {
  consumePendingLaunch,
  registerDrillSessionController,
  type DrillLaunch,
} from './sessionController';

/** The Тренировка tab phases (spec §4). */
export type DrillPhase = 'idle' | 'active' | 'summary';

export function DrillScreen() {
  const { prefs } = usePrefs();
  const { recordOutcome, mistakePool } = useProgress();
  const navigate = useNavigate();

  const [phase, setPhase] = useState<DrillPhase>('idle');
  const [session, setSession] = useState<DrillSession | null>(null);
  const [summary, setSummary] = useState<SessionSummaryData | null>(null);
  /**
   * Launch that started the current/latest session: the Session Summary's
   * «Ещё раз» re-runs the same session kind (story 35) through the session
   * controller, and a pinned re-run keeps its `verbId`.
   */
  const [lastLaunch, setLastLaunch] = useState<DrillLaunch>({ kind: 'filtered' });
  /**
   * Pinned Single-verb Drill marker for the running session (story 34):
   * «Завершить» with 0 answered items must land on the Verb Library instead
   * of Drill Setup. Filtered / mistake sessions keep it `undefined`.
   */
  const [pinnedVerbId, setPinnedVerbId] = useState<string | undefined>(undefined);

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
        setPinnedVerbId(undefined);
        // Story 35: when the Session Summary hands over its exact mistake
        // keys, queue exactly those (N as shown — cap lifted); otherwise
        // (Drill Setup, story 44) run the whole accumulated pool, capped at 30.
        const mistakeItems = sampleSession(
          launch.mistakeKeys !== undefined
            ? buildMistakePool(allVerbs, launch.mistakeKeys, Number.POSITIVE_INFINITY)
            : buildMistakePool(allVerbs, mistakePool),
          'all',
        );
        if (mistakeItems.length > 0) {
          setLastLaunch(launch);
          beginSession(mistakeItems);
          return;
        }
        // Mistake Pool emptied since the button was rendered (every mistake
        // graduated with a clean answer — e.g. «Ещё раз» after a fully clean
        // mistake session): fall back to a regular filtered setup session
        // instead of a silent no-op click.
        launch = { kind: 'filtered' };
      }
      setLastLaunch(launch);
      const config: DrillPoolConfig = {
        tags: prefs.drillSetup.tags,
        forms: prefs.drillSetup.forms,
        pronounSubset: prefs.drillSetup.pronounSubset,
        pinnedVerbId: launch.kind === 'pinned' ? launch.verbId : undefined,
      };
      setPinnedVerbId(launch.kind === 'pinned' ? launch.verbId : undefined);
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
    setPinnedVerbId(undefined);
  }, []);

  /**
   * Story 38 «← Все глаголы» unpin from the active view: abort the running
   * session (answered items are already persisted via the outcome hooks; the
   * rest is discarded) and return to Drill Setup idle — deliberately NOT the
   * story-34 Verb Library hand-off of `abortActiveSession`.
   */
  const unpinActiveSession = useCallback(() => {
    returnToSetup();
  }, [returnToSetup]);

  /** Dataset record for the story-38 pin indicator; `undefined` when not pinned. */
  const pinnedVerb = pinnedVerbId !== undefined ? getVerbById(pinnedVerbId) : undefined;

  /**
   * Active-phase abort («Завершить» with 0 answered items, story 34):
   * Drill Setup — or the Verb Library for a pinned Single-verb Drill.
   */
  const abortActiveSession = useCallback(() => {
    const pinned = pinnedVerbId !== undefined;
    returnToSetup();
    if (pinned) navigate('/verbs');
  }, [pinnedVerbId, returnToSetup, navigate]);

  if (phase === 'active' && session) {
    // Ticket 19's active drill view; session state + setSession stay here in
    // the orchestrator, the view drives the pure engine through them.
    return (
      <ActiveDrill
        session={session}
        pinnedVerb={pinnedVerb}
        onUnpin={unpinActiveSession}
        onSessionChange={setSession}
        onComplete={(finished) => {
          setSummary(finished);
          setSession(null);
          setPhase('summary');
        }}
        onAbort={abortActiveSession}
      />
    );
  }

  if (phase === 'summary' && summary) {
    // Ticket 20: Session Summary view (score, review list, actions). «Ещё
    // раз» / «Повторить ошибки» route back through the session controller;
    // «Настройки» is this orchestrator's `returnToSetup`.
    return (
      <SessionSummary
        summary={summary}
        previousLaunch={lastLaunch}
        onExit={returnToSetup}
      />
    );
  }

  return <DrillSetup onStart={startDrill} />;
}
