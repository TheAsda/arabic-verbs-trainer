/**
 * Live joined RTL preview of the Morphological Picker — ticket 16, spec §3.
 *
 * Renders the word produced by `joinMorphemes` on every selection, with the
 * amber inline Orthographic Fusion badge shown only when a fusion actually
 * applied (exact note text comes from `JoinMorphemesResult.fusionNote`,
 * e.g. `Слияние хамз: أَ + أْ → آ`).
 *
 * Typography: `.ar ar-preview` (2rem mobile → 2.5rem ≥ 640px, line-height 2.0,
 * padding-block) per spec §6 so harakat never clip; bidi-isolated via `.ar`.
 */

import type { JoinMorphemesResult } from '../../lib/joinMorphemes';
import { IsolatedArabicRuns } from '../IsolatedArabicRuns';

/** Overall preview tint; driven by the drill feedback state when present. */
export type PickerPreviewState = 'neutral' | 'correct' | 'wrong';

export interface PickerPreviewProps {
  /** Result of the latest `joinMorphemes` call for the current selection. */
  preview: JoinMorphemesResult;
  state?: PickerPreviewState;
}

const STATE_BOX_CLASSES: Record<PickerPreviewState, string> = {
  neutral: 'border-border bg-canvas',
  correct: 'border-correct-border bg-correct-surface',
  wrong: 'border-mistake-border bg-mistake-surface',
};

export function PickerPreview({ preview, state = 'neutral' }: PickerPreviewProps) {
  const hasWord = preview.word !== '';

  return (
    <div
      className={[
        'rounded-xl border px-4 py-3 text-center transition-colors sm:px-5',
        STATE_BOX_CLASSES[state],
      ].join(' ')}
    >
      <p className="text-[11px] font-semibold tracking-wide text-ink-muted uppercase sm:text-xs">
        Живое превью (слитное написание)
      </p>
      <div
        dir="rtl"
        lang="ar"
        className="ar ar-preview min-h-18 font-semibold text-ink sm:min-h-22"
      >
        {hasWord ? (
          preview.word
        ) : (
          <span className="font-sans text-sm font-medium text-ink-muted/70">
            Выберите плитки в слотах ниже
          </span>
        )}
      </div>
      {preview.fusionApplied && preview.fusionNote ? (
        <p className="mt-1 inline-flex items-center rounded-full border border-fusion-border bg-fusion-surface px-2.5 py-0.5 text-xs font-semibold text-fusion">
          {/* Mixed RU+AR string: Arabic fragments bidi-isolated (user story 49). */}
          <IsolatedArabicRuns text={preview.fusionNote} />
        </p>
      ) : null}
    </div>
  );
}
