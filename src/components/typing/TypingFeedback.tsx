/**
 * Free-text typing (`Клавиатура`) feedback — spec §3, user stories 27–28 / §6.
 *
 * Rendered by the drill screen (ticket 19) after submission:
 * - Correct attempt → green confirmation panel with the canonical vocalized word.
 * - Mistake → the learner's input rendered next to the canonical vocalized answer
 *   with the shaping-safe character diff from `src/lib/typingAnswer.ts`
 *   (`diffCharacters` — no local reimplementation).
 *
 * Shaping safety (ticket 17 acceptance): each diff character is wrapped in a
 * `<span>` carrying **color and background-color only** — no padding, margin,
 * border, border-radius, `display` or `unicode-bidi` overrides — so the browser
 * keeps Arabic cursive joining intact across span boundaries and harakat above
 * the letters never clip.
 */

import {
  diffCharacters,
  isTypingAnswerCorrect,
  type CharacterDiffSegment,
  type CharacterDiffStatus,
} from '../../lib/typingAnswer';

export interface TypingFeedbackProps {
  /** The learner's raw typed input (normalized internally by the lib). */
  input: string;
  /** Canonical fully-vocalized answer (Unicode NFC), e.g. `ConjugationEntry.vocalized`. */
  canonical: string;
}

/**
 * Diff status → palette from the spec §6 feedback tokens, applied strictly via
 * Tailwind color utilities (`color` + `background-color` only):
 * - `correct` → Correct text, no fill (keeps the focus on the errors);
 * - `wrong`   → Mistake text on Mistake surface;
 * - `extra`   → Mistake text on the stronger Mistake border tint (distinguishes
 *               "typed a wrong letter" from "typed an extra letter");
 * - `missing` → Fusion amber («забыли букву») text on Fusion surface.
 */
const SEGMENT_CLASS: Record<CharacterDiffStatus, string> = {
  correct: 'text-correct bg-transparent',
  wrong: 'text-mistake bg-mistake-surface',
  extra: 'text-mistake bg-mistake-border',
  missing: 'text-fusion bg-fusion-surface',
};

/**
 * One RTL Arabic diff row. Draws only the segments that belong to this row
 * (see `diffCharacters` docstring): the input row draws `correct`/`wrong`/`extra`,
 * the canonical row draws `correct`/`missing`.
 */
function DiffRow({ segments, empty }: { segments: CharacterDiffSegment[]; empty: string }) {
  return (
    <span dir="rtl" lang="ar" className="ar ar-preview">
      {segments.length === 0
        ? <span className="text-ink-muted">{empty}</span>
        : segments.map((segment, index) => (
            // Keyed by position: the segment list is static per render and purely positional.
            <span key={index} className={SEGMENT_CLASS[segment.status]}>
              {segment.char}
            </span>
          ))}
    </span>
  );
}

function FeedbackLabel({ children }: { children: string }) {
  return (
    <p className="text-xs font-medium tracking-wide text-ink-muted uppercase">
      {children}
    </p>
  );
}

export function TypingFeedback({ input, canonical }: TypingFeedbackProps) {
  // Single source of truth for validation — `src/lib/typingAnswer.ts`.
  const correct = isTypingAnswerCorrect(input, canonical);

  if (correct) {
    return (
      <div role="status" className="rounded-lg bg-correct-surface px-4 py-3">
        <FeedbackLabel>Верно!</FeedbackLabel>
        <p dir="rtl" lang="ar" className="ar ar-preview text-correct">
          {canonical}
        </p>
      </div>
    );
  }

  const segments = diffCharacters(input, canonical);
  const inputRow = segments.filter((segment) => segment.status !== 'missing');
  const canonicalRow = segments.filter(
    (segment) => segment.status !== 'wrong' && segment.status !== 'extra',
  );

  return (
    <div
      role="status"
      className="flex flex-col gap-4 rounded-lg border border-mistake-border bg-surface px-4 py-3"
    >
      <div className="flex flex-col gap-1">
        <FeedbackLabel>Ваш ответ</FeedbackLabel>
        <DiffRow segments={inputRow} empty="—" />
      </div>
      <div className="flex flex-col gap-1">
        <FeedbackLabel>Правильный ответ</FeedbackLabel>
        <DiffRow segments={canonicalRow} empty="—" />
      </div>
      <p className="text-xs text-ink-muted">
        <span className="text-mistake">красный</span> — лишняя или неверная буква ·{' '}
        <span className="text-fusion">жёлтый</span> — пропущенная буква
      </p>
    </div>
  );
}

export default TypingFeedback;
