/**
 * Morphological Picker (`Конструктор`) — 3-slot RTL morpheme picker — ticket 16.
 *
 * Controlled component. Composition (drill screen, ticket 19):
 * the screen owns the selection state, calls `validatePickerAttempt` on
 * submit and passes `{ attempt, entry }` back via `feedback`.
 *
 * Layout:
 * - Live joined preview above the slots (`previewPosition` also allows
 *   `'bottom'` or `'hidden'` when the parent docks the live word in its own bar).
 * - All viewports render three side-by-side columns in true RTL reading order
 *   (`dir="rtl"` → Приставка on the right, Основа in the center, Окончание on
 *   the left):
 *   - Mobile `< 640px`: proportional 3-column RTL matrix (`Прист.` | `Основа` |
 *     2-column `Оконч.`) so all morpheme options fit on a single phone screen
 *     without vertical scrolling.
 *   - Desktop `≥ 640px`: three equal columns with full labels and vertical stacks.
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

const COMPACT_SLOT_LABELS: Record<PickerSlotKey, string> = {
  prefix: 'Прист.',
  stem: 'Основа',
  suffix: 'Оконч.',
};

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
  /** Live preview placement; `'hidden'` supports a docked mobile bar. */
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
      ? 'border-border bg-surface-muted/80'
      : slotCorrect
        ? 'border-correct bg-correct-surface/50'
        : 'border-mistake bg-mistake-surface/50';

  const isSuffix = slot.key === 'suffix';

  return (
    <section
      dir="ltr"
      aria-label={slot.title}
      className={[
        'flex flex-col gap-1.5 rounded-xl border p-1.5 sm:gap-2 sm:border-2 sm:p-2.5',
        columnTone,
      ].join(' ')}
    >
      <header className="flex items-center justify-between gap-1 px-0.5">
        <h4 className="text-[10px] font-bold tracking-wide text-ink-muted uppercase sm:text-[11px]">
          <span className="sm:hidden">{COMPACT_SLOT_LABELS[slot.key]}</span>
          <span className="hidden sm:inline">{slot.numberedLabel}</span>
        </h4>
        {slotCorrect === null ? null : (
          <span
            aria-label={slotCorrect ? 'Слот верный' : 'Слот с ошибкой'}
            className={slotCorrect ? 'text-xs font-bold text-correct sm:text-sm' : 'text-xs font-bold text-mistake sm:text-sm'}
          >
            {slotCorrect ? '✓' : '✕'}
          </span>
        )}
      </header>
      {/* Mobile: Suffix uses a compact 2-column subgrid so all endings fit on one screen;
          Prefix & Stem stack cleanly in their vertical rails. Desktop: single vertical stack. */}
      <div
        className={
          isSuffix
            ? 'grid grid-cols-2 gap-1 sm:flex sm:flex-col sm:gap-1.5'
            : 'flex flex-col gap-1 sm:gap-1.5'
        }
      >
        {options.map((option) => (
          <PickerTile
            key={option}
            value={option}
            selected={selectedValue === option}
            state={tileStateFor(option, slotCorrect, selectedValue, targetMorpheme)}
            disabled={disabled}
            compact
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
    <div className="flex flex-col gap-1.5 sm:gap-2">
      {/* RTL reading-order hint, desktop only. */}
      <div
        aria-hidden="true"
        className="hidden items-center justify-between text-[11px] font-medium text-ink-muted sm:flex"
      >
        <span>← Окончание (слева)</span>
        <span>Порядок чтения RTL: Приставка → Основа → Окончание</span>
        <span>Приставка (справа) →</span>
      </div>
      {/*
        `dir="rtl"` places Приставка on the right, Основа in the middle, and
        Окончание on the left on EVERY viewport — matching true Arabic reading
        direction. Columns themselves are `dir="ltr"` for crisp labels.
      */}
      <div
        dir="rtl"
        className="grid grid-cols-[minmax(3.5rem,0.82fr)_minmax(5.5rem,1.25fr)_minmax(7.5rem,1.93fr)] gap-1.5 sm:grid-cols-3 sm:gap-3"
      >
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
    <div role="group" aria-label="Конструктор слова" className="flex flex-col gap-2 sm:gap-3">
      {previewPosition === 'top' ? <PickerPreview preview={preview} state={previewState} /> : null}
      {feedback && previewPosition !== 'hidden' ? <PickerFeedback {...feedback} /> : null}
      {columns}
      {previewPosition === 'bottom' ? <PickerPreview preview={preview} state={previewState} /> : null}
    </div>
  );
}
