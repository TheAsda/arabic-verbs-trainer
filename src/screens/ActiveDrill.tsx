/**
 * Active Drill screen — the session view (spec §3/§4, stories 13–18, 29–34, 50;
 * ticket 19). Rendered by the `DrillScreen` orchestrator (ticket 18) while a
 * session runs; session state stays in the orchestrator, this component drives
 * the pure engine (`recordAnswer` / `markDontKnow` / `markPeek` / `advance` /
 * `finishEarly`) through `onSessionChange` and reports phase exits through
 * `onComplete` (Session Summary, ticket 20) / `onAbort` (back to setup, or the
 * Verb Library for a pinned Single-verb Drill).
 *
 * Per question:
 * - Prompt card: vocalized Citation Form + Russian gloss, Verb Form label,
 *   vocalized pronoun + explicit Russian gender/number label (`.ar ar-prompt`,
 *   bidi-isolated — story 15).
 * - `N / M` tabular-numeral counter (story 16).
 * - Input Mode switch mid-drill (persisted via `usePrefs`); switching resets
 *   the current attempt (story 17).
 * - Enter submits a valid answer; on feedback Enter advances (story 18).
 * - `Не знаю` reveals the canonical vocalized answer and records a mistake
 *   (story 32).
 * - `Таблица спряжения` opens `ConjugationTableOverlay` (ticket 22) non-
 *   destructively, highlighting the active cell and opening on the active
 *   Verb Form tab on mobile. A pre-submit peek marks the item immediately via
 *   `markPeek(…, 'pre-submit')` (progress written once, first outcome wins)
 *   and shows the amber banner «Просмотр до ответа засчитается как ошибка»;
 *   post-submit peek is free (story 31).
 * - `Завершить` has no confirmation modal: the engine's `finishEarly` returns
 *   the summary when ≥ 1 item is resolved and `abort` otherwise (story 34).
 * - Pinned Single-verb Drills (story 38) show an «Отдельная тренировка:
 *   كَتَبَ» indicator and a «← Все глаголы» unpin button that aborts the
 *   session and returns to Drill Setup idle.
 * - Missed / skipped / peeked items are never re-queued: the session walks a
 *   fixed sampled order and completion is detected right after `advance`.
 *
 * Progress writes flow through the engine hooks (`hooks.onOutcome` wired to
 * `recordOutcome` by the orchestrator) — this component never touches the
 * progress store directly.
 *
 * Mobile (< 640px, story 50): the picker renders stacked slots with its own
 * inline preview disabled (`previewPosition: 'hidden'`) and the same
 * `PickerPreview` component renders inside the sticky bottom action bar
 * (submit / Не знаю / Завершить) padded with `env(safe-area-inset-bottom)`;
 * every control keeps a ≥ 44×44px touch target.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  finishEarly,
  advance,
  buildSummary,
  currentItem,
  currentRecord,
  isSessionComplete,
  markDontKnow,
  markPeek,
  recordAnswer,
  resolveDrillItem,
  type DrillSession,
  type SessionSummary,
} from '../lib/drill';
import { joinMorphemes } from '../lib/joinMorphemes';
import { normalizeTypedInput, isTypingAnswerCorrect } from '../lib/typingAnswer';
import { VERB_FORM_LABELS } from '../lib/labels';
import {
  MorphologicalPicker,
  PickerPreview,
  createEmptySelection,
  isSelectionComplete,
  validatePickerAttempt,
  type PickerAttemptResult,
  type PickerFeedbackModel,
  type PickerSelection,
} from '../components/picker';
import { TypingFeedback, TypingInput } from '../components/typing';
import { ConjugationTableOverlay } from '../components/table';
import { allVerbs } from '../data/verbs';
import type { InputMode } from '../store/prefs';
import { usePrefs } from '../store/prefs';
import type { Verb } from '../types/verb';

/** Exact inline penalty notice for a pre-submit Conjugation Table peek (story 31). */
const PEEK_PENALTY_BANNER = 'Просмотр до ответа засчитается как ошибка';

export interface ActiveDrillProps {
  /** Engine session state owned by the `DrillScreen` orchestrator. */
  session: DrillSession;
  /** Non-`undefined` during a pinned Single-verb Drill (story 38): shows the pin indicator row. */
  pinnedVerb?: Verb;
  /** Story 38 «← Все глаголы» unpin: abort the session and return to Drill Setup idle. */
  onUnpin(): void;
  /** Push an engine transition (`recordAnswer`/`markDontKnow`/`markPeek`/`advance`) into the orchestrator. */
  onSessionChange(next: DrillSession): void;
  /** Queue exhausted or `Завершить` with ≥ 1 answered item: hand the summary to ticket 20's phase. */
  onComplete(summary: SessionSummary): void;
  /** `Завершить` with 0 answered items: back to setup, or the Verb Library for a pinned session. */
  onAbort(): void;
}

/** `min-width: 640px` media query — the picker's stacked/desktop breakpoint (spec §6). */
const DESKTOP_QUERY = '(min-width: 640px)';

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia(DESKTOP_QUERY).matches,
  );
  useEffect(() => {
    const mql = window.matchMedia(DESKTOP_QUERY);
    const onChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    setIsDesktop(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
}

/** Russian labels for the Input Mode segmented control (same copy as Drill Setup). */
const INPUT_MODE_OPTIONS = [
  { value: 'picker', label: 'Конструктор' },
  { value: 'typing', label: 'Клавиатура' },
] as const;

/** Canonical reveal of the vocalized answer for «Не знаю» / peek resolutions. */
function RevealAnswer({
  canonical,
  tone,
}: {
  canonical: string;
  /** `peek` → amber (peek penalty tokens), otherwise mistake red. */
  tone: 'peek' | 'mistake';
}) {
  return (
    <div
      role="status"
      className={[
        'rounded-xl border px-4 py-3',
        tone === 'peek'
          ? 'border-fusion-border bg-fusion-surface'
          : 'border-mistake-border bg-mistake-surface',
      ].join(' ')}
    >
      <p className="text-sm font-semibold text-ink">
        Правильный ответ:
      </p>
      <p dir="rtl" lang="ar" className="ar ar-preview font-bold text-ink">
        {canonical}
      </p>
    </div>
  );
}

export function ActiveDrill({
  session,
  pinnedVerb,
  onUnpin,
  onSessionChange,
  onComplete,
  onAbort,
}: ActiveDrillProps) {
  const { prefs, setInputMode } = usePrefs();
  const inputMode = prefs.inputMode;
  const isDesktop = useIsDesktop();

  // ── Per-question attempt state ────────────────────────────────────────────
  // Reset on every item change and on a mid-drill Input Mode switch (story 17).
  const [selection, setSelection] = useState<PickerSelection>(createEmptySelection);
  const [typed, setTyped] = useState('');
  const [pickerAttempt, setPickerAttempt] = useState<PickerAttemptResult | null>(null);
  /** Input mode the attempt was submitted in — feedback rendering follows it, not the live switch. */
  const [attemptMode, setAttemptMode] = useState<InputMode | null>(null);
  /** Conjugation Table overlay visibility (non-destructive: attempts stay in state above). */
  const [peekOpen, setPeekOpen] = useState(false);

  // ── Engine-derived view model ─────────────────────────────────────────────
  const item = currentItem(session);
  const record = currentRecord(session);
  const resolved = useMemo(
    () => (item ? resolveDrillItem(session.verbIndex, item) : null),
    [session.verbIndex, item],
  );
  const answered = session.index + 1;
  const total = session.items.length;

  const preview = useMemo(
    () => joinMorphemes(selection.prefix ?? '', selection.stem ?? '', selection.suffix ?? ''),
    [selection],
  );
  const pickerFeedback: PickerFeedbackModel | null =
    pickerAttempt && resolved && attemptMode === 'picker'
      ? { attempt: pickerAttempt, entry: resolved.conjugation }
      : null;
  const previewState: 'neutral' | 'correct' | 'wrong' = !pickerFeedback
    ? 'neutral'
    : pickerFeedback.attempt.correct
      ? 'correct'
      : 'wrong';

  /** Reset the current attempt; called on item change and Input Mode switch. */
  const resetAttempt = useCallback(() => {
    setSelection(createEmptySelection());
    setTyped('');
    setPickerAttempt(null);
    setAttemptMode(null);
  }, []);

  // New question → fresh attempt state (also closes the peek overlay).
  const itemKey = item?.key ?? null;
  useEffect(() => {
    resetAttempt();
    setPeekOpen(false);
  }, [itemKey, resetAttempt]);

  // ── Actions ───────────────────────────────────────────────────────────────

  /** Submit the current attempt exactly once; engine `recordAnswer` + progress hook. */
  const submit = useCallback(() => {
    if (!item || !resolved || record !== null) return;
    if (inputMode === 'picker') {
      if (!isSelectionComplete(selection)) return;
      const attempt = validatePickerAttempt(selection, resolved.conjugation);
      setPickerAttempt(attempt);
      setAttemptMode('picker');
      onSessionChange(
        recordAnswer(session, item.key, attempt.correct ? 'clean' : 'mistake'),
      );
      return;
    }
    if (normalizeTypedInput(typed) === '') return;
    const correct = isTypingAnswerCorrect(typed, resolved.conjugation.vocalized);
    setAttemptMode('typing');
    onSessionChange(recordAnswer(session, item.key, correct ? 'clean' : 'mistake'));
  }, [item, resolved, record, inputMode, selection, typed, session, onSessionChange]);

  /** Feedback → next item; queue exhausted → Session Summary (ticket 20 phase). */
  const advanceToNext = useCallback(() => {
    const next = advance(session);
    if (isSessionComplete(next)) onComplete(buildSummary(next));
    else onSessionChange(next);
  }, [session, onSessionChange, onComplete]);

  /** Enter anywhere (outside the overlay / typing input / non-picker buttons). */
  const onEnter = useCallback(() => {
    if (record !== null) advanceToNext();
    else submit();
  }, [record, advanceToNext, submit]);

  /** «Не знаю»: immediate reveal + mistake (story 32). */
  const dontKnow = useCallback(() => {
    if (!item || record !== null) return;
    onSessionChange(markDontKnow(session, item.key));
  }, [item, record, session, onSessionChange]);

  /**
   * «Таблица спряжения» (story 31): a pre-submit open marks the item right
   * away via `markPeek(…, 'pre-submit')` — the assisted record then drives
   * the penalty banner; the engine's first-outcome-wins guard makes the
   * penalty fire exactly once no matter how often the overlay is opened.
   * Post-submit opens are free. Selections/typed text are untouched.
   */
  const openPeek = useCallback(() => {
    setPeekOpen(true);
    if (item && record === null) {
      onSessionChange(markPeek(session, item.key, 'pre-submit'));
    }
  }, [item, record, session, onSessionChange]);

  /** «Завершить» (story 34): engine decides summary vs. abort; no modal. */
  const finish = useCallback(() => {
    const exit = finishEarly(session);
    if (exit.kind === 'summary') onComplete(exit.summary);
    else onAbort();
  }, [session, onComplete, onAbort]);

  /** Mid-drill Input Mode switch: persists and resets the current attempt (story 17). */
  const switchMode = useCallback(
    (mode: InputMode) => {
      if (mode === inputMode) return;
      setInputMode(mode);
      resetAttempt();
    },
    [inputMode, setInputMode, resetAttempt],
  );

  // ── Enter wiring (story 18) ───────────────────────────────────────────────
  // One window-level listener handles both directions:
  // - answering → submit (guarded: picker needs a complete selection, typing a
  //   non-empty answer);
  // - feedback → advance to the next item.
  // Skipped while the peek overlay is open (it owns Esc/×/backdrop), for
  // events from the typing input (its own IME-safe `onSubmit` already
  // submitted) and from non-picker buttons (the browser fires their click, so
  // handling Enter here too would double-trigger «Не знаю» / «Завершить» /
  // «Далее»). Enter on a focused picker tile keeps the submit path: the tile
  // re-activates harmlessly (same value) and incomplete selections are
  // guarded, so a wrong answer can never slip through.
  const onEnterRef = useRef(onEnter);
  onEnterRef.current = onEnter;
  const peekOpenRef = useRef(peekOpen);
  peekOpenRef.current = peekOpen;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat || event.isComposing) return;
      if (peekOpenRef.current) return;
      const target = event.target;
      const tagName = target instanceof HTMLElement ? target.tagName : null;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA') return;
      const insidePicker =
        target instanceof HTMLElement &&
        target.closest('[role="group"][aria-label="Конструктор слова"]') !== null;
      if (tagName === 'BUTTON' && !insidePicker) return;
      event.preventDefault();
      onEnterRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // ── Guard: session complete without a phase hand-off should never render ──
  if (!item || !resolved) return null;

  const isFeedback = record !== null;
  const showPeekPenalty = record?.assisted === true;
  const showTypingFeedback =
    isFeedback && attemptMode === 'typing' && normalizeTypedInput(typed) !== '';
  const showReveal =
    isFeedback && !pickerFeedback && !showTypingFeedback;
  /** Answer is submittable: feedback always advances; picker needs all 3 slots, typing any text. */
  const answerReady =
    isFeedback ||
    (inputMode === 'picker'
      ? isSelectionComplete(selection)
      : normalizeTypedInput(typed) !== '');

  const submitButton = (
    <button
      type="button"
      onClick={isFeedback ? advanceToNext : submit}
      disabled={!answerReady}
      className={[
        'min-h-12 flex-1 rounded-xl px-4 text-base font-semibold text-white transition-colors',
        'bg-accent hover:bg-accent-hover',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'disabled:cursor-not-allowed disabled:opacity-60',
      ].join(' ')}
    >
      {isFeedback ? 'Далее' : 'Ответить'}
    </button>
  );

  const dontKnowButton = (
    <button
      type="button"
      onClick={dontKnow}
      disabled={isFeedback}
      className={[
        'min-h-12 rounded-xl border px-4 text-sm font-semibold transition-colors',
        'border-mistake-border bg-surface text-mistake hover:bg-mistake-surface',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mistake',
        'disabled:cursor-not-allowed disabled:opacity-50',
      ].join(' ')}
    >
      Не знаю
    </button>
  );

  const finishButton = (
    <button
      type="button"
      onClick={finish}
      className={[
        'min-h-11 rounded-lg border border-border px-3 text-sm font-medium text-ink-muted transition-colors',
        'hover:bg-surface-muted hover:text-ink',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      ].join(' ')}
    >
      Завершить
    </button>
  );

  const tablePeekButton = (
    <button
      type="button"
      onClick={openPeek}
      className={[
        'min-h-11 rounded-lg border border-border bg-surface px-4 text-sm font-medium text-ink transition-colors',
        'hover:bg-surface-muted',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      ].join(' ')}
    >
      Таблица спряжения
    </button>
  );

  const enterHint = (
    <p className="hidden text-xs text-ink-muted sm:block">
      {isFeedback ? 'Enter — к следующему вопросу' : 'Enter — проверить ответ'}
    </p>
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {/* Pinned Single-verb Drill indicator + unpin (story 38). Unpin aborts
          the session (answered items stay persisted) and returns to Drill
          Setup idle via the orchestrator's `onUnpin`. */}
      {pinnedVerb ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-medium text-ink-muted">
            <span>Отдельная тренировка:</span>
            <span dir="rtl" lang="ar" className="ar font-semibold text-ink">
              {pinnedVerb.citation}
            </span>
          </p>
          <button
            type="button"
            onClick={onUnpin}
            className={[
              'min-h-11 rounded-lg border border-border px-3 text-sm font-medium text-ink-muted transition-colors',
              'hover:bg-surface-muted hover:text-ink',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            ].join(' ')}
          >
            ← Все глаголы
          </button>
        </div>
      ) : null}

      {/* Header row: tabular counter (story 16) + Завершить on desktop */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold tabular-nums text-ink-muted" aria-live="polite">
          {answered} / {total}
        </p>
        {isDesktop ? finishButton : null}
      </div>

      {/* Prompt card (story 15): citation + gloss, Verb Form label, pronoun + RU gender/number */}
      <section
        aria-label="Вопрос"
        className="rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span dir="rtl" lang="ar" className="ar ar-prompt font-bold text-ink">
            {resolved.verb.citation}
          </span>
          <span className="text-lg font-semibold text-ink-muted">
            {resolved.verb.ru}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="rounded-full bg-accent-tint px-3 py-1 text-xs font-semibold text-accent">
            {VERB_FORM_LABELS[item.verbForm]}
          </span>
          <span className="text-sm font-medium text-ink-muted">Местоимение:</span>
          <span dir="rtl" lang="ar" className="ar ar-prompt font-semibold text-ink">
            {resolved.pronoun.arabic}
          </span>
          <span className="text-sm text-ink-muted">— {resolved.pronoun.ru}</span>
        </div>
      </section>

      {/* Input Mode switch + peek button (stories 17, 29) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Режим ввода"
          className="flex rounded-lg bg-surface-muted p-1"
        >
          {INPUT_MODE_OPTIONS.map((mode) => {
            const active = inputMode === mode.value;
            return (
              <button
                key={mode.value}
                type="button"
                aria-pressed={active}
                onClick={() => switchMode(mode.value)}
                className={[
                  'min-h-11 rounded-md px-4 text-sm font-medium transition-colors',
                  active
                    ? 'bg-surface text-accent shadow-sm'
                    : 'text-ink-muted hover:text-ink',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                ].join(' ')}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
        {tablePeekButton}
      </div>

      {/* Answer area (stories 18, 20–28): picker or typing + feedback */}
      <section
        aria-label="Ответ"
        className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-6"
      >
        {inputMode === 'picker' ? (
          <MorphologicalPicker
            verbs={allVerbs}
            form={item.verbForm}
            verb={resolved.verb}
            value={selection}
            onChange={setSelection}
            feedback={pickerFeedback}
            disabled={isFeedback}
            // Mobile: the live preview renders in the sticky bottom bar below;
            // desktop: above the slots (spec §6 / story 50).
            previewPosition={isDesktop ? 'top' : 'hidden'}
          />
        ) : (
          <TypingInput
            value={typed}
            onChange={setTyped}
            onSubmit={submit}
            disabled={isFeedback}
            autoFocus
            placeholder="Напишите форму глагола"
          />
        )}

        {/* Post-submit reveal for «Не знаю» / peek / mode-switched feedback */}
        {showReveal ? (
          <RevealAnswer
            canonical={resolved.conjugation.vocalized}
            tone={showPeekPenalty ? 'peek' : 'mistake'}
          />
        ) : null}

        {/* Typing diff feedback (story 28) — component handles correct + mistake */}
        {showTypingFeedback ? (
          <TypingFeedback
            input={typed}
            canonical={resolved.conjugation.vocalized}
          />
        ) : null}

        {/* Desktop action row (mobile actions live in the sticky bar) */}
        {isDesktop ? (
          <div className="flex items-center gap-3">
            {submitButton}
            {dontKnowButton}
            {enterHint}
          </div>
        ) : null}
      </section>

      {showPeekPenalty ? (
        <p
          role="status"
          className="rounded-xl border border-fusion-border bg-fusion-surface px-4 py-3 text-sm font-semibold text-fusion"
        >
          {PEEK_PENALTY_BANNER}
        </p>
      ) : null}

      {/* Sticky mobile action bar (story 50): live preview + actions, safe-area padding */}
      {!isDesktop ? (
        <div className="sticky bottom-0 z-30 flex flex-col gap-2.5 rounded-t-2xl border border-border bg-surface/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur">
          {inputMode === 'picker' ? (
            <PickerPreview preview={preview} state={previewState} />
          ) : null}
          <div className="flex items-center gap-2.5">
            {submitButton}
            {dontKnowButton}
            {finishButton}
          </div>
        </div>
      ) : null}

      {/* Conjugation Table peek overlay (ticket 22): non-destructive, active-cell highlight,
          mobile auto-tab, no CTA mid-drill. Penalty banner floats above it on a pre-submit peek. */}
      {peekOpen && showPeekPenalty ? (
        <p
          role="status"
          className="fixed inset-x-4 top-2 z-[60] rounded-lg border border-fusion-border bg-fusion-surface px-4 py-2 text-center text-sm font-semibold text-fusion shadow-sm"
        >
          {PEEK_PENALTY_BANNER}
        </p>
      ) : null}
      <ConjugationTableOverlay
        verb={resolved.verb}
        open={peekOpen}
        onClose={() => setPeekOpen(false)}
        highlight={{ form: item.verbForm, pronounId: item.pronounId }}
        initialFormTab={item.verbForm}
        compact
      />
    </div>
  );
}

export default ActiveDrill;
