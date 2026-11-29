/**
 * Feedback banner for a judged picker attempt — ticket 16 items 4–5.
 *
 * Wrong attempt: red banner plus the full canonical vocalized word (with the
 * fusion badge when the target itself uses Orthographic Fusion). Correct
 * attempt: all-green banner with the joined word. The per-slot ✓/✕ highlights
 * and in-column tile reveal render inside the picker columns
 * (`MorphologicalPicker`); this component owns the textual reveal.
 */

import { HAMZA_MADDA_FUSION_NOTE } from '../../lib/joinMorphemes';
import { IsolatedArabicRuns } from '../IsolatedArabicRuns';
import type { PickerFeedbackModel } from './pickerModel';

export type PickerFeedbackProps = PickerFeedbackModel;

export function PickerFeedback({ attempt, entry }: PickerFeedbackProps) {
  const correct = attempt.correct;

  return (
    <div
      role="status"
      className={[
        'rounded-xl border px-4 py-3',
        correct ? 'border-correct-border bg-correct-surface' : 'border-mistake-border bg-mistake-surface',
      ].join(' ')}
    >
      <p className={correct ? 'text-sm font-semibold text-correct' : 'text-sm font-semibold text-mistake'}>
        {correct ? '✓ Верно! Все три слота совпали.' : '✕ Есть ошибка в подсвеченных слотах'}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-sm text-ink-muted">
          {correct ? 'Собрано слово:' : 'Правильный ответ:'}
        </span>
        <span dir="rtl" lang="ar" className="ar ar-preview font-bold text-correct">
          {entry.vocalized}
        </span>
        {!correct && entry.fusionRule === 'hamza_madda' ? (
          <span className="inline-flex items-center rounded-full border border-fusion-border bg-fusion-surface px-2.5 py-0.5 text-xs font-semibold text-fusion">
            {/* Mixed RU+AR string: Arabic fragments bidi-isolated (user story 49). */}
            <IsolatedArabicRuns text={HAMZA_MADDA_FUSION_NOTE} />
          </span>
        ) : null}
      </div>
    </div>
  );
}
