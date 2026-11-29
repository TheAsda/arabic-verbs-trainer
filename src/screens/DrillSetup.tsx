/**
 * Drill Setup — the Тренировка tab idle state (spec §4, user stories 4–12, 44–46).
 *
 * Composes the persistence stores (ticket 14) and the engine (ticket 15):
 * Verb Tag / Verb Form multi-selects with last-active protection, Pronoun
 * Subset with the imperative auto-intersection helper, session length,
 * Input Mode switch, live `Доступно форм: N`, Mistake Pool retry, the global
 * progress strip with inline 2-step reset, and the `Начать тренировку`
 * launcher. Every change persists to `avt:prefs` immediately via `usePrefs`.
 *
 * Launching is delegated to the parent `DrillScreen` orchestrator through
 * `onStart(launch)`; this screen owns no session state.
 */

import { useMemo, useState } from 'react';
import {
  SESSION_LENGTH_OPTIONS,
  countAvailable,
  countMistakePool,
} from '../lib/drill';
import { VERB_FORM_LABELS, VERB_FORM_ORDER, VERB_TAG_LABELS, VERB_TAG_ORDER } from '../lib/labels';
import { PRONOUN_SUBSET_PRESETS, type PronounSubset } from '../lib/pronouns';
import type { VerbForm, VerbTag } from '../types/verb';
import { usePrefs } from '../store/prefs';
import { useProgress } from '../store/progress';
import { allVerbs } from '../data/verbs';
import type { DrillLaunch } from './sessionController';

/** Pronoun Subset options in display order (spec §4: «Все 13», «Основные (8)», «Единственное число (5)»). */
const PRONOUN_SUBSET_OPTIONS: readonly PronounSubset[] = ['all13', 'core8', 'singular5'];

/** Russian labels for the Input Mode segmented control. */
const INPUT_MODE_OPTIONS = [
  { value: 'picker', label: 'Конструктор' },
  { value: 'typing', label: 'Клавиатура' },
] as const;

interface DrillSetupProps {
  /** Launch a session — the parent orchestrator builds the pool and switches phase. */
  onStart(launch: DrillLaunch): void;
}

/**
 * Multi-select pill group: one toggle button per option, ≥ 44px touch target,
 * `aria-pressed` state, and the last-active option disabled so the filter can
 * never become empty (user story 10).
 */
function PillGroup<T extends string>({
  options,
  selected,
  onToggle,
  label,
  groupLabel,
}: {
  options: readonly T[];
  selected: readonly T[];
  onToggle(value: T): void;
  label: (value: T) => string;
  /** Accessible name for the toggle group, e.g. «Фильтр по формам глагола». */
  groupLabel: string;
}) {
  const isLastActive = selected.length === 1;
  return (
    <div role="group" aria-label={groupLabel} className="flex flex-wrap gap-2">
      {options.map((value) => {
        const active = selected.includes(value);
        const locked = active && isLastActive;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            disabled={locked}
            title={locked ? 'Должен остаться хотя бы один выбранный пункт' : undefined}
            onClick={() => onToggle(value)}
            className={[
              'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors',
              active
                ? 'border-transparent bg-accent-tint text-accent'
                : 'border-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink',
              locked ? 'cursor-not-allowed opacity-60 hover:bg-surface hover:text-ink-muted' : '',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            ].join(' ')}
          >
            {label(value)}
          </button>
        );
      })}
    </div>
  );
}

export function DrillSetup({ onStart }: DrillSetupProps) {
  const { prefs, setInputMode, updateDrillSetup } = usePrefs();
  const { progress, mistakePool, globalStats, resetProgress } = useProgress();
  const setup = prefs.drillSetup;

  const [confirmingReset, setConfirmingReset] = useState(false);
  const hasAnyAnswer = Object.keys(progress.items).length > 0;

  // Live `Доступно форм: N` — recomputed on every filter toggle (user story 11).
  const availableCount = useMemo(
    () =>
      countAvailable(allVerbs, {
        tags: setup.tags,
        forms: setup.forms,
        pronounSubset: setup.pronounSubset,
      }),
    [setup.tags, setup.forms, setup.pronounSubset],
  );

  // Mistake Pool badge: unique valid mistakes, capped at 30 by the engine (user story 44).
  const mistakeCount = useMemo(
    () => countMistakePool(allVerbs, mistakePool),
    [mistakePool],
  );

  function toggleTag(tag: VerbTag) {
    if (setup.tags.includes(tag)) {
      if (setup.tags.length === 1) return; // never empty (story 10)
      updateDrillSetup({ tags: VERB_TAG_ORDER.filter((t) => setup.tags.includes(t) && t !== tag) });
    } else {
      updateDrillSetup({ tags: VERB_TAG_ORDER.filter((t) => setup.tags.includes(t) || t === tag) });
    }
  }

  function toggleForm(form: VerbForm) {
    if (setup.forms.includes(form)) {
      if (setup.forms.length === 1) return; // never empty (story 10)
      updateDrillSetup({ forms: VERB_FORM_ORDER.filter((f) => setup.forms.includes(f) && f !== form) });
    } else {
      updateDrillSetup({ forms: VERB_FORM_ORDER.filter((f) => setup.forms.includes(f) || f === form) });
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {/* Progress strip + maintenance actions (stories 45, 46, 44) */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-ink">Тренировка</h1>
            <p className="mt-1 text-sm tabular-nums text-ink-muted">
              Освоено форм: {globalStats.mastered} / {globalStats.totalForms}
              {globalStats.accuracy !== null ? <span> · Точность: {globalStats.accuracy}%</span> : null}
            </p>
          </div>

          {/* Inline 2-step reset — only once ≥ 1 answer is recorded; clears avt:progress only (story 46) */}
          {hasAnyAnswer ? (
            confirmingReset ? (
              <div role="group" aria-label="Подтверждение сброса прогресса" className="flex items-center gap-2">
                <span className="text-sm text-ink-muted">Точно сбросить?</span>
                <button
                  type="button"
                  onClick={() => {
                    resetProgress();
                    setConfirmingReset(false);
                  }}
                  className="min-h-11 rounded-lg bg-mistake-surface px-4 text-sm font-medium text-mistake transition-colors hover:bg-mistake hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mistake"
                >
                  Да
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Нет
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-mistake focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Сбросить прогресс
              </button>
            )
          ) : null}
        </div>

        {/* Mistake Pool retry — visible only when N > 0; ignores active filters (story 44) */}
        {mistakeCount > 0 ? (
          <button
            type="button"
            onClick={() => onStart({ kind: 'mistakes' })}
            className="mt-4 min-h-11 w-full rounded-lg border border-fusion-border bg-fusion-surface px-4 text-sm font-medium text-fusion transition-colors hover:bg-fusion hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fusion"
          >
            Повторить ошибки ({mistakeCount})
          </button>
        ) : null}
      </section>

      {/* Filters (stories 4–11) */}
      <section className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-2.5">
          <h2 id="drill-tags-heading" className="text-sm font-semibold text-ink">
            Глаголы
          </h2>
          <PillGroup
            groupLabel="Категории глаголов"
            options={VERB_TAG_ORDER}
            selected={setup.tags}
            onToggle={toggleTag}
            label={(tag) => VERB_TAG_LABELS[tag]}
          />
          <p className="text-xs leading-5 text-ink-muted">
            Категории объединяются: подойдут глаголы с любой из выбранных меток.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <h2 id="drill-forms-heading" className="text-sm font-semibold text-ink">
            Формы
          </h2>
          <PillGroup
            groupLabel="Формы глагола"
            options={VERB_FORM_ORDER}
            selected={setup.forms}
            onToggle={toggleForm}
            label={(form) => VERB_FORM_LABELS[form]}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="drill-pronoun-subset" className="text-sm font-semibold text-ink">
            Местоимения
          </label>
          <select
            id="drill-pronoun-subset"
            value={setup.pronounSubset}
            onChange={(event) => {
              const value = event.target.value as PronounSubset;
              if (value in PRONOUN_SUBSET_PRESETS) updateDrillSetup({ pronounSubset: value });
            }}
            className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {PRONOUN_SUBSET_OPTIONS.map((id) => (
              <option key={id} value={id}>
                {PRONOUN_SUBSET_PRESETS[id].ru}
              </option>
            ))}
          </select>
          <p className="text-xs leading-5 text-ink-muted">
            В «Повелительном» автоматически остаются только местоимения 2-го лица из набора (5, 3 или 2).
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <h2 id="drill-length-heading" className="text-sm font-semibold text-ink">
            Длина сессии
          </h2>
          <div
            role="group"
            aria-labelledby="drill-length-heading"
            className="flex rounded-lg bg-surface-muted p-1"
          >
            {SESSION_LENGTH_OPTIONS.map((length) => {
              const active = setup.sessionLength === length;
              return (
                <button
                  key={String(length)}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateDrillSetup({ sessionLength: length })}
                  className={[
                    'min-h-11 flex-1 rounded-md px-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-surface text-accent shadow-sm'
                      : 'text-ink-muted hover:text-ink',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  ].join(' ')}
                >
                  {length === 'all' ? 'Все' : length}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Input Mode (stories 16–17) — persisted in avt:prefs */}
      <section className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <h2 id="drill-input-mode-heading" className="text-sm font-semibold text-ink">
          Режим ввода
        </h2>
        <div
          role="group"
          aria-labelledby="drill-input-mode-heading"
          className="flex rounded-lg bg-surface-muted p-1"
        >
          {INPUT_MODE_OPTIONS.map((mode) => {
            const active = prefs.inputMode === mode.value;
            return (
              <button
                key={mode.value}
                type="button"
                aria-pressed={active}
                onClick={() => setInputMode(mode.value)}
                className={[
                  'min-h-11 flex-1 rounded-md px-2 text-sm font-medium transition-colors',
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
        <p className="text-xs leading-5 text-ink-muted">
          Конструктор — собирать форму из приставки, основы и окончания; Клавиатура — печатать ответ.
        </p>
      </section>

      {/* Live count + start (stories 11–12) */}
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <p className="text-sm font-medium tabular-nums text-ink" aria-live="polite">
          Доступно форм: {availableCount}
        </p>
        <button
          type="button"
          onClick={() => onStart({ kind: 'filtered' })}
          disabled={availableCount === 0}
          className={[
            'min-h-12 w-full rounded-xl bg-accent px-4 text-base font-semibold text-white transition-colors',
            'hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            availableCount === 0 ? 'cursor-not-allowed opacity-60' : '',
          ].join(' ')}
        >
          Начать тренировку
        </button>
      </section>
    </div>
  );
}
