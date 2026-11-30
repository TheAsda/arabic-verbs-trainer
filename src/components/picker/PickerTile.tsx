/**
 * One selectable morpheme tile of the Morphological Picker — ticket 16.
 *
 * Displays the dataset's display form verbatim (harakat included; a leading
 * bare harakat carries an anchoring tatweel per spec user story 23). The
 * empty string renders the explicit ∅ («нет») tile for empty affix slots
 * (user story 21).
 *
 * Touch target ≥ 44px tall on every breakpoint (`min-h-11`, `sm:min-h-13`).
 */

import {
  EMPTY_OPTION,
  EMPTY_TILE_SUBTITLE,
  EMPTY_TILE_SYMBOL,
} from './pickerModel';

/** Visual state of a tile inside a judged column. */
export type PickerTileState =
  /** No feedback yet, or the slot was answered correctly. */
  | 'neutral'
  /** Feedback: this tile is the correct answer being revealed. */
  | 'correct-reveal'
  /** Feedback: this tile was the learner's wrong pick. */
  | 'wrong-picked';

export interface PickerTileProps {
  /** Display form of the morpheme (leading harakat may carry a tatweel anchor); `''` renders the ∅ tile. */
  value: string;
  selected: boolean;
  state?: PickerTileState;
  disabled?: boolean;
  /** Compact mobile matrix mode: full-width tile with tight horizontal padding. */
  compact?: boolean;
  onSelect: (value: string) => void;
}

export function PickerTile({
  value,
  selected,
  state = 'neutral',
  disabled = false,
  compact = false,
  onSelect,
}: PickerTileProps) {
  const isEmpty = value === EMPTY_OPTION;

  // Single appearance branch so reveal colors always win over selection colors
  // without relying on CSS cascade order.
  let appearance: string;
  if (state === 'correct-reveal') {
    appearance = 'border-correct bg-correct-surface text-correct';
  } else if (state === 'wrong-picked') {
    appearance = 'border-mistake bg-mistake-surface text-mistake';
  } else if (selected) {
    appearance =
      'border-accent bg-accent-tint text-accent-hover shadow-[inset_0_0_0_1px_var(--color-accent)]';
  } else {
    appearance = 'border-border-strong bg-surface text-ink hover:border-accent';
  }

  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      aria-label={isEmpty ? 'Нет (пустой слот)' : undefined}
      onClick={() => onSelect(value)}
      className={[
        'inline-flex min-h-11 flex-col items-center justify-center gap-0.5',
        'rounded-lg border-[1.5px] text-center font-medium transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'disabled:pointer-events-none disabled:opacity-60',
        compact ? 'w-full px-1 py-0.5 sm:min-h-13 sm:px-2 sm:py-1' : 'min-w-11 px-2 py-1 sm:min-h-13',
        appearance,
      ].join(' ')}
    >
      {isEmpty ? (
        <>
          <span aria-hidden="true" className="text-base leading-tight font-semibold text-ink-muted sm:text-lg">
            {EMPTY_TILE_SYMBOL}
          </span>
          <span className={compact ? 'hidden text-[11px] leading-none text-ink-muted sm:inline' : 'text-[11px] leading-none text-ink-muted'}>
            {EMPTY_TILE_SUBTITLE}
          </span>
        </>
      ) : (
        <span
          dir="rtl"
          lang="ar"
          className={compact ? 'ar py-0.5 text-[1.125rem] leading-[1.7] sm:ar-tile' : 'ar ar-tile'}
        >
          {value}
        </span>
      )}
    </button>
  );
}
