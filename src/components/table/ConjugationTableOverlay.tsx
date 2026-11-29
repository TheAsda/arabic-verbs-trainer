/**
 * Conjugation Table peek overlay — the non-destructive modal/drawer variant
 * of the paradigm table (spec §4, user stories 29–30; ticket 19 composes it
 * inside the active drill).
 *
 * - Controlled `open` prop: renders nothing while closed, so the underlying
 *   drill state (tile selections, typed text) is untouched by construction.
 * - Dismissal: `×` button, backdrop click, or `Esc`.
 * - `highlight { form, pronounId }` marks the active cell with the accent
 *   border/background; `initialFormTab` auto-selects the active Verb Form
 *   tab on mobile (`< 768px`).
 * - `compact` mode omits the `Тренировать этот глагол` CTA (mid-drill peek);
 *   in non-compact mode the CTA renders only when `onDrill` is provided.
 * - The `Огласовки` toggle inside shares the persisted
 *   `showHarakatInTable` pref with the standalone table page.
 */

import { useEffect, useRef } from 'react';
import type { Verb, VerbForm } from '../../types/verb';
import { MEASURE_LABELS, VERB_TAG_LABELS } from '../../lib/labels';
import { usePrefs } from '../../store/prefs';
import {
  ConjugationTable,
  type ConjugationHighlight,
} from './ConjugationTable';
import { HarakatToggle } from './HarakatToggle';

export interface ConjugationTableOverlayProps {
  verb: Verb;
  /** Controlled visibility. When `false` the overlay renders nothing. */
  open: boolean;
  /** Dismissal request (`×`, backdrop click, `Esc`). */
  onClose: () => void;
  /** Active `(Verb Form, Pronoun)` cell to mark (user story 30). */
  highlight?: ConjugationHighlight | null;
  /** Verb Form tab preselected on mobile (user story 30). */
  initialFormTab?: VerbForm;
  /** Omit the `Тренировать этот глагол` CTA (mid-drill peek, spec §4). */
  compact?: boolean;
  /**
   * Launch handler for the non-compact CTA. The overlay stays router- and
   * store-agnostic: the host decides how a Single-verb Drill starts
   * (e.g. `startPinnedDrill(verbId)` + navigate to `#/`).
   */
  onDrill?: () => void;
}

export function ConjugationTableOverlay({
  verb,
  open,
  onClose,
  highlight = null,
  initialFormTab,
  compact = false,
  onDrill,
}: ConjugationTableOverlayProps) {
  const { prefs } = usePrefs();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  // Keep the latest onClose without re-subscribing the key listener.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();
  }, [open]);

  // `Esc` dismissal + body scroll lock, both only while open.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      {/* Backdrop click dismissal */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-ink/40"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Таблица спряжения: ${verb.ru}`}
        className="relative flex max-h-[88svh] w-full max-w-3xl flex-col overflow-y-auto rounded-t-2xl border border-border bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex flex-col gap-3 p-4 pb-0 sm:p-6 sm:pb-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span
                  dir="rtl"
                  lang="ar"
                  className="ar ar-prompt text-ink"
                >
                  {verb.citation}
                </span>
                <span className="text-lg font-semibold text-ink">{verb.ru}</span>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
                <span>
                  Корень:{' '}
                  <span dir="rtl" lang="ar" className="ar text-ink">
                    {verb.root}
                  </span>
                </span>
                <span>Порода: {MEASURE_LABELS[verb.measure]}</span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {verb.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-ink-muted"
                  >
                    {VERB_TAG_LABELS[tag]}
                  </span>
                ))}
              </div>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Закрыть таблицу спряжения"
              className="-me-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xl text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              ×
            </button>
          </div>
          <div className="flex justify-end">
            <HarakatToggle />
          </div>
        </div>
        <div className="p-4 pt-1 sm:p-6 sm:pt-2">
          <ConjugationTable
            verb={verb}
            showHarakat={prefs.showHarakatInTable}
            highlight={highlight}
            initialFormTab={initialFormTab}
          />
          {!compact && onDrill ? (
            <button
              type="button"
              onClick={onDrill}
              className="mt-5 min-h-11 w-full rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto"
            >
              Тренировать этот глагол
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
