/**
 * Free-text typing (`Клавиатура`) RTL input — spec §3, user story 26 / §6.
 *
 * Controlled input tuned for an OS/mobile Arabic keyboard: every browser text
 * helper is disabled (`autoComplete` / `autoCorrect` / `autoCapitalize` /
 * `spellCheck`) so OS autocorrect never rewrites an Arabic answer, and the
 * element is bidi-isolated Arabic (`dir="rtl" lang="ar"` + `.ar` typography,
 * 1.5rem / 1.9 per spec §6) so mixed Russian UI text never reorders the run.
 *
 * Purely presentational: the parent drill screen (ticket 19) owns the typed
 * value, submits on Enter via {@link TypingInputProps.onSubmit}, and decides
 * what to do with it. No validation here — see `src/lib/typingAnswer.ts`.
 */

import { useCallback, type KeyboardEvent } from 'react';

export interface TypingInputProps {
  /** Current typed text (controlled). */
  value: string;
  /** Change handler receiving the raw typed text (no normalization — validation strips harakat itself). */
  onChange: (value: string) => void;
  /** Called when the learner presses Enter (spec user story 18: Enter submits). */
  onSubmit?: () => void;
  /** Disables editing after submission while feedback is shown. */
  disabled?: boolean;
  /** Focus the input when the question mounts so typing starts immediately. */
  autoFocus?: boolean;
  /** Optional RTL placeholder (Arabic sample or hint). */
  placeholder?: string;
  /** Accessible name; defaults to a Russian label matching the UI language. */
  ariaLabel?: string;
}

export function TypingInput({
  value,
  onChange,
  onSubmit,
  disabled = false,
  autoFocus = false,
  placeholder,
  ariaLabel = 'Ваш ответ',
}: TypingInputProps) {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== 'Enter') return;
      // Skip synthetic Enter from IME composition confirmation (mobile Arabic keyboards).
      if (event.nativeEvent.isComposing) return;
      event.preventDefault();
      onSubmit?.();
    },
    [onSubmit],
  );

  return (
    <input
      type="text"
      dir="rtl"
      lang="ar"
      inputMode="text"
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      value={value}
      disabled={disabled}
      autoFocus={autoFocus}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={handleKeyDown}
      className={[
        // `.ar ar-tile` → Noto Naskh Arabic, 1.5rem / 1.9, bidi-isolated (spec §6 typing input scale)
        'ar ar-tile min-h-11 w-full rounded-lg border bg-surface px-4 text-ink',
        'border-border-strong transition-colors outline-none',
        'placeholder:text-ink-muted/60',
        'focus:border-accent focus:ring-2 focus:ring-accent/30',
        'disabled:bg-surface-muted disabled:text-ink-muted',
      ].join(' ')}
    />
  );
}

export default TypingInput;
