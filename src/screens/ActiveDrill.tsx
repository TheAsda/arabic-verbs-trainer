/**
 * Active Drill screen — the session view (spec §3/§4, stories 13–18, 29–34, 50;
 * ticket 19). Rendered by the `DrillScreen` orchestrator (ticket 18) while a
 * session runs; session state stays in the orchestrator, this component drives
 * the pure engine (`recordAnswer` / `markDontKnow` / `markPeek` / `advance` /
 * `finishEarly`) through `onSessionChange` and reports phase exits through
 * `onComplete` (Session Summary, ticket 20) / `onAbort` (back to setup, or the
 * Verb Library for a pinned Single-verb Drill).
 *
 * Mobile layout ("3 колонки RTL" single-page board):
 * - Compact split target banner: verb + gloss + tense pill + counter on the
 *   left; tinted target pronoun callout + compact Table/Mode icon buttons on
 *   the right.
 * - Side-by-side 3-column RTL Morphological Picker (`Прист.` | `Основа` |
 *   2-col `Оконч.`) directly underneath with no nested outer card.
 * - Sticky bottom docked bar (`env(safe-area-inset-bottom)`): live joined
 *   Arabic word (or correction on feedback) right beside `Не знаю`, `Ответить`
 *   / `Далее`, and `Завершить` (`✕`).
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
import { HAMZA_MADDA_FUSION_NOTE, joinMorphemes } from '../lib/joinMorphemes';
import { normalizeTypedInput, isTypingAnswerCorrect } from '../lib/typingAnswer';
import { VERB_FORM_LABELS, INPUT_MODE_OPTIONS } from '../lib/labels';
import {
  MorphologicalPicker,
  createEmptySelection,
  isSelectionComplete,
  validatePickerAttempt,
  type PickerAttemptResult,
  type PickerFeedbackModel,
  type PickerSelection,
} from '../components/picker';
import { IsolatedArabicRuns } from '../components/IsolatedArabicRuns';
import { TypingFeedback, TypingInput } from '../components/typing';
import { ConjugationTableOverlay } from '../components/table';
import { allVerbs } from '../data/verbs';
import type { InputMode } from '../store/prefs';
import { usePrefs } from '../store/prefs';
import type { Verb, VerbForm } from '../types/verb';

/** Exact inline penalty notice for a pre-submit Conjugation Table peek (story 31). */
const PEEK_PENALTY_BANNER = 'Просмотр до ответа засчитается как ошибка';

const SHORT_FORM_LABELS: Record<VerbForm, string> = {
  past: 'Прош.',
  present: 'Наст.',
  imperative: 'Повел.',
};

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

/** `min-width: 640px` media query — desktop breakpoint (spec §6). */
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

function IconTable() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
      <path d="M2 6h12M6 6v7.5M10 6v7.5" />
    </svg>
  );
}

function IconKeyboard() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="1.5" y="3.5" width="13" height="9" rx="1.5" />
      <path d="M4.5 6.5h.01M7 6.5h.01M9.5 6.5h.01M11.5 6.5h.01M5 9.5h6" />
    </svg>
  );
}

function IconBlocks() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2.5" width="5" height="5" rx="1" />
      <rect x="9" y="2.5" width="5" height="5" rx="1" />
      <rect x="2" y="9" width="12" height="4.5" rx="1" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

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
        'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 sm:block sm:px-4 sm:py-3',
        tone === 'peek'
          ? 'border-fusion-border bg-fusion-surface'
          : 'border-mistake-border bg-mistake-surface',
      ].join(' ')}
    >
      <p className="text-xs font-semibold text-ink sm:text-sm">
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
  const [selection, setSelection] = useState<PickerSelection>(createEmptySelection);
  const [typed, setTyped] = useState('');
  const [pickerAttempt, setPickerAttempt] = useState<PickerAttemptResult | null>(null);
  const [attemptMode, setAttemptMode] = useState<InputMode | null>(null);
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

  /** Reset the current attempt; called on item change and Input Mode switch. */
  const resetAttempt = useCallback(() => {
    setSelection(createEmptySelection());
    setTyped('');
    setPickerAttempt(null);
    setAttemptMode(null);
  }, []);

  const itemKey = item?.key ?? null;
  useEffect(() => {
    resetAttempt();
    setPeekOpen(false);
  }, [itemKey, resetAttempt]);

  // ── Actions ───────────────────────────────────────────────────────────────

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

  const advanceToNext = useCallback(() => {
    const next = advance(session);
    if (isSessionComplete(next)) onComplete(buildSummary(next));
    else onSessionChange(next);
  }, [session, onSessionChange, onComplete]);

  const onEnter = useCallback(() => {
    if (record !== null) advanceToNext();
    else submit();
  }, [record, advanceToNext, submit]);

  const dontKnow = useCallback(() => {
    if (!item || record !== null) return;
    onSessionChange(markDontKnow(session, item.key));
  }, [item, record, session, onSessionChange]);

  const openPeek = useCallback(() => {
    setPeekOpen(true);
    if (item && record === null) {
      onSessionChange(markPeek(session, item.key, 'pre-submit'));
    }
  }, [item, record, session, onSessionChange]);

  const finish = useCallback(() => {
    const exit = finishEarly(session);
    if (exit.kind === 'summary') onComplete(exit.summary);
    else onAbort();
  }, [session, onComplete, onAbort]);

  const switchMode = useCallback(
    (mode: InputMode) => {
      if (mode === inputMode) return;
      setInputMode(mode);
      resetAttempt();
    },
    [inputMode, setInputMode, resetAttempt],
  );

  // ── Enter wiring (story 18) ───────────────────────────────────────────────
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

  if (!item || !resolved) return null;

  const isFeedback = record !== null;
  const showPeekPenalty = record?.assisted === true;
  const showTypingFeedback =
    isFeedback && attemptMode === 'typing' && normalizeTypedInput(typed) !== '';
  const showReveal =
    isFeedback && !pickerFeedback && !showTypingFeedback;
  const answerReady =
    isFeedback ||
    (inputMode === 'picker'
      ? isSelectionComplete(selection)
      : normalizeTypedInput(typed) !== '');

  const desktopSubmitButton = (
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

  const desktopDontKnowButton = (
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

  const mobileFusionNote =
    pickerFeedback && !pickerFeedback.attempt.correct && resolved.conjugation.fusionRule === 'hamza_madda'
      ? HAMZA_MADDA_FUSION_NOTE
      : preview.fusionApplied && preview.fusionNote
        ? preview.fusionNote
        : null;

  const mobileDockBorder = !pickerFeedback
    ? 'border-border'
    : pickerFeedback.attempt.correct
      ? 'border-correct-border bg-correct-surface/40'
      : 'border-mistake-border bg-mistake-surface/40';

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 sm:gap-4">
      {/* Pinned Single-verb Drill indicator + unpin (story 38) */}
      {pinnedVerb ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="flex flex-wrap items-baseline gap-x-2 text-xs font-medium text-ink-muted sm:text-sm">
            <span>Отдельная тренировка:</span>
            <span dir="rtl" lang="ar" className="ar font-semibold text-ink">
              {pinnedVerb.citation}
            </span>
          </p>
          <button
            type="button"
            onClick={onUnpin}
            className={[
              'min-h-9 rounded-lg border border-border px-2.5 text-xs font-medium text-ink-muted transition-colors sm:min-h-11 sm:px-3 sm:text-sm',
              'hover:bg-surface-muted hover:text-ink',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            ].join(' ')}
          >
            ← Все глаголы
          </button>
        </div>
      ) : null}

      {/* Desktop header row: tabular counter + Завершить */}
      {isDesktop ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold tabular-nums text-ink-muted" aria-live="polite">
            {answered} / {total}
          </p>
          {finishButton}
        </div>
      ) : null}

      {/* Target Prompt Banner: compact split header on mobile, spacious card on desktop */}
      <section
        aria-label="Вопрос"
        className="rounded-xl border border-border bg-surface px-3 py-2 sm:rounded-2xl sm:p-6"
      >
        {!isDesktop ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold tabular-nums text-ink-muted" aria-live="polite">
                  {answered}/{total}
                </span>
                <span className="rounded bg-accent-tint px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                  {SHORT_FORM_LABELS[item.verbForm]}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span dir="rtl" lang="ar" className="ar text-2xl leading-snug font-bold text-ink">
                  {resolved.verb.citation}
                </span>
                <span className="truncate text-xs font-medium text-ink-muted">
                  {resolved.verb.ru}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="flex flex-col items-end rounded-lg bg-accent-tint/80 px-2.5 py-1">
                <span dir="rtl" lang="ar" className="ar text-xl leading-snug font-bold text-accent-hover">
                  {resolved.pronoun.arabic}
                </span>
                <span className="text-[11px] font-medium text-accent">
                  {resolved.pronoun.ru}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={openPeek}
                  aria-label="Таблица спряжения"
                  title="Таблица спряжения"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-canvas text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                >
                  <IconTable />
                </button>
                <button
                  type="button"
                  onClick={() => switchMode(inputMode === 'picker' ? 'typing' : 'picker')}
                  aria-label={
                    inputMode === 'picker'
                      ? 'Переключить на клавиатуру'
                      : 'Переключить на конструктор'
                  }
                  title={inputMode === 'picker' ? 'Клавиатура' : 'Конструктор'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-canvas text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                >
                  {inputMode === 'picker' ? <IconKeyboard /> : <IconBlocks />}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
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
          </>
        )}
      </section>

      {/* Desktop Input Mode switch + peek button */}
      {isDesktop ? (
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
      ) : null}

      {/* Answer area: borderless on mobile for picker (avoids nested cards), card on desktop */}
      <section
        aria-label="Ответ"
        className={
          !isDesktop && inputMode === 'picker'
            ? 'flex flex-col gap-2'
            : 'flex flex-col gap-3 rounded-xl border border-border bg-surface p-3.5 sm:gap-4 sm:rounded-2xl sm:p-6'
        }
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

        {showReveal ? (
          <RevealAnswer
            canonical={resolved.conjugation.vocalized}
            tone={showPeekPenalty ? 'peek' : 'mistake'}
          />
        ) : null}

        {showTypingFeedback ? (
          <TypingFeedback
            input={typed}
            canonical={resolved.conjugation.vocalized}
          />
        ) : null}

        {isDesktop ? (
          <div className="flex items-center gap-3">
            {desktopSubmitButton}
            {desktopDontKnowButton}
            <p className="hidden text-xs text-ink-muted sm:block">
              {isFeedback ? 'Enter — к следующему вопросу' : 'Enter — проверить ответ'}
            </p>
          </div>
        ) : null}
      </section>

      {showPeekPenalty ? (
        <p
          role="status"
          className="rounded-xl border border-fusion-border bg-fusion-surface px-3.5 py-2 text-xs font-semibold text-fusion sm:px-4 sm:py-3 sm:text-sm"
        >
          {PEEK_PENALTY_BANNER}
        </p>
      ) : null}

      {/* Sticky mobile docked result + action bar */}
      {!isDesktop ? (
        <div
          className={[
            'sticky bottom-0 z-30 flex flex-col gap-1.5 rounded-t-xl border bg-surface/95 px-2.5 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] shadow-[0_-4px_16px_rgba(28,25,23,0.06)] backdrop-blur transition-colors',
            mobileDockBorder,
          ].join(' ')}
        >
          {mobileFusionNote ? (
            <div className="flex justify-center">
              <span className="inline-flex items-center rounded-full border border-fusion-border bg-fusion-surface px-2.5 py-0.5 text-[11px] font-semibold text-fusion">
                <IsolatedArabicRuns text={mobileFusionNote} />
              </span>
            </div>
          ) : null}

          <div className="flex items-center gap-1.5">
            {inputMode === 'picker' ? (
              <div className="flex min-w-0 flex-1 flex-col items-end justify-center px-1" role="status">
                {pickerFeedback ? (
                  pickerFeedback.attempt.correct ? (
                    <span dir="rtl" lang="ar" className="ar text-2xl leading-snug font-bold text-correct">
                      {resolved.conjugation.vocalized}
                    </span>
                  ) : (
                    <div className="flex items-baseline gap-2">
                      <span className="text-[11px] font-semibold text-mistake">Верно:</span>
                      <span dir="rtl" lang="ar" className="ar text-xl leading-snug font-bold text-correct">
                        {resolved.conjugation.vocalized}
                      </span>
                    </div>
                  )
                ) : (
                  <span
                    dir="rtl"
                    lang="ar"
                    className={[
                      'ar text-2xl leading-snug font-bold',
                      preview.word ? 'text-ink' : 'font-sans text-xs font-normal text-ink-muted',
                    ].join(' ')}
                  >
                    {preview.word || '← Соберите слово'}
                  </span>
                )}
              </div>
            ) : null}

            <button
              type="button"
              onClick={dontKnow}
              disabled={isFeedback}
              className="min-h-11 shrink-0 rounded-lg border border-mistake-border bg-surface px-2.5 text-xs font-semibold text-mistake transition-colors hover:bg-mistake-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mistake disabled:cursor-not-allowed disabled:opacity-45"
            >
              Не знаю
            </button>

            <button
              type="button"
              onClick={isFeedback ? advanceToNext : submit}
              disabled={!answerReady}
              className={[
                'min-h-11 rounded-lg bg-accent px-3.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                'disabled:cursor-not-allowed disabled:opacity-55',
                inputMode === 'typing' ? 'flex-1' : 'shrink-0',
              ].join(' ')}
            >
              {isFeedback ? 'Далее' : 'Ответить'}
            </button>

            <button
              type="button"
              onClick={finish}
              aria-label="Завершить тренировку"
              title="Завершить"
              className="inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <IconClose />
            </button>
          </div>
        </div>
      ) : null}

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
      />
    </div>
  );
}

export default ActiveDrill;
