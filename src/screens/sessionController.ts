/**
 * Drill session launch coordinator (ticket 18).
 *
 * A tiny module-level registry that lets any screen or plain module request a
 * drill session without knowing about React or the router. The mounted
 * `DrillScreen` orchestrator registers itself as the controller; the request
 * either starts a session immediately (phase → `active`) or, when no
 * `DrillScreen` is mounted yet (e.g. the user is on `#/verbs`), is parked as
 * a pending launch that `DrillScreen` consumes on its next mount.
 *
 * Call-order safe contract for callers outside the drill home (ticket 21):
 *   startPinnedDrill(verbId) + navigate('/') — in any order — both work.
 *
 * Consumers:
 * - ticket 21: `startPinnedDrill(verbId)` from Verb Library / Conjugation
 *   Table «Тренировать» buttons (Single-verb Drill over the current Verb
 *   Forms / Pronoun Subset / session length prefs).
 * - ticket 20: `startMistakeDrill(summary.repeatMistakes)` for the Session
 *   Summary «Повторить ошибки (N)» action (story 35: queue exactly N).
 * - tickets 19/20 render the active/summary phases inside `DrillScreen` and
 *   never need this module directly — they own the session state via props.
 */

/** What kind of session the caller asked for. */
export type DrillLaunchKind = 'filtered' | 'mistakes' | 'pinned';

/** A session launch request. */
export interface DrillLaunch {
  kind: DrillLaunchKind;
  /** Pinned verb id (Single-verb Drill); required when `kind === 'pinned'`. */
  verbId?: string;
  /**
   * Exact Mistake Pool item keys (story 35). When given — the Session
   * Summary's «Повторить ошибки (N)» passes its `repeatMistakes` — the
   * session queues exactly these keys; when omitted — Drill Setup (story 44)
   * — the whole accumulated `avt:progress` mistake pool (capped at 30) runs.
   */
  mistakeKeys?: readonly string[];
}

/** Interface `DrillScreen` registers so launches can reach the orchestrator. */
export interface DrillSessionController {
  startDrill(launch: DrillLaunch): void;
}

let controller: DrillSessionController | null = null;
let pendingLaunch: DrillLaunch | null = null;

/**
 * Register/unregister the mounted orchestrator. `DrillScreen` calls this on
 * mount with the controller and with `null` on unmount (cleanup).
 */
export function registerDrillSessionController(next: DrillSessionController | null): void {
  controller = next;
}

/** Route a launch to the live controller, or park it until one mounts. */
export function requestDrill(launch: DrillLaunch): void {
  if (controller) {
    controller.startDrill(launch);
    return;
  }
  pendingLaunch = launch;
}

/**
 * Take the parked launch, if any. Called by `DrillScreen` on mount — a
 * request made while no drill screen was mounted (typically from another
 * route) starts right after the navigation to `#/` completes.
 */
export function consumePendingLaunch(): DrillLaunch | null {
  const launch = pendingLaunch;
  pendingLaunch = null;
  return launch;
}

/**
 * Launch a Filtered Multi-verb Drill from the current Drill Setup prefs
 * (tags/forms/pronoun subset/session length). Exposed for symmetry; the
 * Drill Setup screen itself calls `requestDrill({ kind: 'filtered' })`.
 */
export function startFilteredDrill(): void {
  requestDrill({ kind: 'filtered' });
}

/**
 * Launch a Mistake Pool session (ignores active filters). With `keys` — the
 * story-35 Session Summary «Повторить ошибки (N)» — the session queues
 * exactly those items (N as shown); without — Drill Setup (story 44) — the
 * whole accumulated mistake pool, capped at 30 by the engine.
 */
export function startMistakeDrill(keys?: readonly string[]): void {
  requestDrill({ kind: 'mistakes', mistakeKeys: keys });
}

/**
 * Launch a Single-verb Drill pinned to `verbId` (ticket 21). The pin
 * overrides the Verb Tag filter (engine `DrillPoolConfig.pinnedVerbId`);
 * Verb Forms, Pronoun Subset and session length come from `avt:prefs`.
 * Works from any route: if `DrillScreen` is not mounted yet, the launch is
 * parked and consumed right after navigation to `#/`.
 */
export function startPinnedDrill(verbId: string): void {
  requestDrill({ kind: 'pinned', verbId });
}
