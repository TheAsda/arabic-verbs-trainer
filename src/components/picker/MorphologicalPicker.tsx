/**
 * Morphological Picker (`Конструктор`) — 3-slot RTL morpheme picker — ticket 16.
 *
 * Controlled component. Composition (drill screen, ticket 19):
 * the screen owns the selection state, calls `validatePickerAttempt` on
 * submit and passes `{ attempt, entry }` back via `feedback`.
 *
 * Layout (spec §6, user stories 20/50):
 * - Live joined preview above the slots (`previewPosition` also allows
 *   `'bottom'` for the mobile sticky action bar, or `'hidden'`).
 * - Desktop ≥ 640px: three side-by-side columns ordered right-to-left — the
 *   grid container is `dir="rtl"`, so Приставка sits on the right.
 * - Mobile < 640px: stacked numbered slots `1. Приставка` → `2. Основа` →
 *   `3. Окончание` (DOM order, unaffected by `dir` in vertical stacking)
 *   with wrapping ≥ 44px tile chips.
 *
 * Feedback rendering: judged columns get green ✓ / red ✕ headers and, in any
 * mismatched column, the correct tile is revealed (green) alongside the
 * learner's wrong pick (red) — user story 25.
 */

import { useMemo } from 'react';

import { joinMorphemes } from '../../lib/joinMorphemes';
import type { Verb, VerbForm } from '../../types/verb';
import { PickerFeedback } from './PickerFeedback';
import { PickerPreview, type PickerPreviewState } from './PickerPreview';
import { PickerTile, type PickerTileState } from './PickerTile';
import {
  getPickerSlotOptions,
  PICKER_SLOTS,
  slotResultFor,
  targetMorphemeFor,
  type PickerFeedbackModel,
  type PickerSelection,
  type PickerSlotDefinition,
  type PickerSlotKey,
} from './pickerModel';

export interface MorphologicalPickerProps {
  /**
   * Full verb list the shared prefix/suffix pools are derived from via
   * `getPools(verbs, form)`.
   */
  verbs: readonly Verb[];
  /** Verb Form selecting the shared prefix/suffix pools. */
  form: VerbForm;
  /** Current prompt verb; the Основа slot shows `verb.stems` only. */
  verb: Verb;
  /** Controlled slot selection; `null` slot = tile not picked yet. */
  value: PickerSelection;
  /** Called with the next complete selection model whenever a tile is pressed. */
  onChange: (value: PickerSelection) => void;
  /** Judged attempt + target entry; enables ✓/✕ highlights, tile reveal and the feedback banner. */
  feedback?: PickerFeedbackModel | null;
  /** Locks tiles (e.g. while the drill screen advances after an attempt). */
  disabled?: boolean;
  /** Live preview placement; `'bottom'` supports a sticky mobile action bar. */
  previewPosition?: 'top' | 'bottom' | 'hidden';
}

interface PickerColumnProps {
  slot: PickerSlotDefinition;
  options: string[];
  selectedValue: string | null;
  /** `null` = no feedback yet; otherwise the exact-match result for this slot. */
  slotCorrect: boolean | null;
  /** Target morpheme to reveal in a mismatched column; `null` = no feedback. */
  targetMorpheme: string | null;
  disabled: boolean;
  onSelect: (tileValue: string) => void;
}

function tileStateFor(
  option: string,
  slotCorrect: boolean | null,
  selectedValue: string | null,
  targetMorpheme: string | null,
): PickerTileState {
  if (slotCorrect === null || slotCorrect) return 'neutral';
  if (targetMorpheme !== null && option === targetMorpheme) return 'correct-reveal';
  if (selectedValue === option) return 'wrong-picked';
  return 'neutral';
}

function PickerColumn({
  slot,
  options,
  selectedValue,
  slotCorrect,
  targetMorpheme,
  disabled,
  onSelect,
}: PickerColumnProps) {
  const columnTone =
    slotCorrect === null
      ? 'border-border bg-surface-muted'
      : slotCorrect
        ? 'border-correct bg-correct-surface/50'
        : 'border-mistake bg-mistake-surface/50';

  return (
    <section
      dir="ltr"
      aria-label={slot.title}
      className={['flex flex-col gap-2 rounded-xl border-2 p-2 sm:p-2.5', columnTone].join(' ')}
    >
      <header className="flex items-center justify-between gap-1">
        <h4 className="text-[10px] font-bold tracking-wide text-ink-muted uppercase sm:text-[11px]">
          {slot.numberedLabel}
        </h4>
        {slotCorrect === null ? null : (
          <span
            aria-label={slotCorrect ? 'Слот верный' : 'Слот с ошибкой'}
            className={slotCorrect ? 'text-sm font-bold text-correct' : 'text-sm font-bold text-mistake'}
          >
            {slotCorrect ? '✓' : '✕'}
          </span>
        )}
      </header>
      {/* Mobile: wrapping chips ≥ 44px; desktop: full-width vertical tiles (prototype). */}
      <div className="flex flex-wrap gap-2 sm:flex-col sm:gap-1.5">
        {options.map((option) => (
          <PickerTile
            key={option}
            value={option}
            selected={selectedValue === option}
            state={tileStateFor(option, slotCorrect, selectedValue, targetMorpheme)}
            disabled={disabled}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}

export function MorphologicalPicker({
  verbs,
  form,
  verb,
  value,
  onChange,
  feedback = null,
  disabled = false,
  previewPosition = 'top',
}: MorphologicalPickerProps) {
  const options = useMemo(
    () => getPickerSlotOptions(verbs, form, verb),
    [verbs, form, verb],
  );

  // Live joined preview, recomputed on every selection. Unpicked slots join
  // as empty, mirroring the prototype's partial-word preview.
  const preview = joinMorphemes(value.prefix ?? '', value.stem ?? '', value.suffix ?? '');

  const previewState: PickerPreviewState = !feedback
    ? 'neutral'
    : feedback.attempt.correct
      ? 'correct'
      : 'wrong';

  const handleSelect = (slot: PickerSlotKey, tileValue: string) => {
    const next: PickerSelection = { ...value };
    next[slot] = tileValue;
    onChange(next);
  };

  const columns = (
    <div className="flex flex-col gap-2">
      {/* RTL reading-order hint, desktop only (numbered labels carry mobile). */}
      <div
        aria-hidden="true"
        className="hidden items-center justify-between text-[11px] font-medium text-ink-muted sm:flex"
      >
        <span>← Окончание (слева)</span>
        <span>Порядок чтения RTL: Приставка → Основа → Окончание</span>
        <span>Приставка (справа) →</span>
      </div>
      {/*
        `dir="rtl"` flips the desktop grid's inline direction so the first
        column (Приставка) renders on the right. On mobile the single-column
        stack follows DOM order regardless of direction. Columns themselves
        are `dir="ltr"` so headers and chip rows read normally.
      */}
      <div dir="rtl" className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
        {PICKER_SLOTS.map((slot) => {
          const slotCorrect = feedback ? slotResultFor(feedback.attempt, slot.key) : null;
          return (
            <PickerColumn
              key={slot.key}
              slot={slot}
              options={options[slot.key]}
              selectedValue={value[slot.key]}
              slotCorrect={slotCorrect}
              targetMorpheme={
                feedback && !slotCorrect ? targetMorphemeFor(feedback.entry, slot.key) : null
              }
              disabled={disabled}
              onSelect={(tileValue) => handleSelect(slot.key, tileValue)}
            />
          );
        })}
      </div>
    </div>
  );

  return (
    <div role="group" aria-label="Конструктор слова" className="flex flex-col gap-3">
      {previewPosition === 'top' ? <PickerPreview preview={preview} state={previewState} /> : null}
      {feedback ? <PickerFeedback {...feedback} /> : null}
      {columns}
      {previewPosition === 'bottom' ? <PickerPreview preview={preview} state={previewState} /> : null}
    </div>
  );
}
