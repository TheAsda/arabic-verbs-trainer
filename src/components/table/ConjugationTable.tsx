/**
 * Conjugation Table (`Таблица спряжения`) — ticket 22.
 *
 * Responsive paradigm table for one dataset verb (spec §4, user stories 40–41):
 * - Desktop `≥ 768px`: unified 4-column table
 *   `Местоимение | Прошедшее | Настоящее | Повелительное` with `—` in the
 *   imperative cells of non-2nd-person rows.
 * - Mobile `< 768px`: 3-tab 2-column table (`Прошедшее` / `Настоящее` /
 *   `Повелительное` tabs) with zero horizontal scrolling.
 * - Both variants group the 13 pronouns `Единственное` → `Двойственное` →
 *   `Множественное` (order per the ticket-12 registry) with group dividers
 *   and explicit Russian gender/number labels.
 * - Cells switch between the vocalized dataset form and the runtime-derived
 *   `unvocalize()` form via the `showHarakat` prop (the persisted
 *   `showHarakatInTable` pref — see `HarakatToggle`).
 *
 * Pure presentation: no routing, no stores. The drill peek overlay
 * (`ConjugationTableOverlay`, ticket 19) composes it with `highlight` /
 * `initialFormTab`; the standalone page (`#/verbs/:id`) composes it plain.
 */

import { useEffect, useState } from 'react';
import type {
  ImperativePronounId,
  PronounId,
  Verb,
  VerbForm,
} from '../../types/verb';
import {
  IMPERATIVE_PRONOUN_IDS,
  NUMBER_GROUP_LABELS,
  NUMBER_GROUP_ORDER,
  PRONOUNS,
  type PronounInfo,
  type PronounNumberGroup,
} from '../../lib/pronouns';
import { VERB_FORM_LABELS, VERB_FORM_ORDER } from '../../lib/labels';
import { unvocalize } from '../../lib/arabic';

/** The active `(Verb Form, Pronoun)` cell to visually mark during a drill peek. */
export interface ConjugationHighlight {
  form: VerbForm;
  pronounId: PronounId;
}

export interface ConjugationTableProps {
  verb: Verb;
  /** ON = vocalized cells (harakat shown); OFF = `unvocalize()` cells. */
  showHarakat: boolean;
  /** Cell to mark with the accent border/background (drill peek, user story 30). */
  highlight?: ConjugationHighlight | null;
  /**
   * Verb Form tab preselected on mobile (`< 768px`). Re-applied whenever it
   * changes, so a drill can steer the tab to the active question.
   */
  initialFormTab?: VerbForm;
  className?: string;
}

const IMPERATIVE_IDS: readonly PronounId[] = IMPERATIVE_PRONOUN_IDS;

function isImperativePronounId(id: PronounId): id is ImperativePronounId {
  return IMPERATIVE_IDS.includes(id);
}

/**
 * Resolved cell text for a `(form, pronoun)` pair, or `null` for the
 * non-2nd-person imperative cells that render `—`.
 */
function cellText(
  verb: Verb,
  form: VerbForm,
  pronounId: PronounId,
  showHarakat: boolean,
): string | null {
  if (form === 'imperative') {
    if (!isImperativePronounId(pronounId)) return null;
    const entry = verb.conjugations.imperative[pronounId];
    return showHarakat ? entry.vocalized : unvocalize(entry.vocalized);
  }
  const entry = verb.conjugations[form][pronounId];
  return showHarakat ? entry.vocalized : unvocalize(entry.vocalized);
}

const PRONOUNS_BY_GROUP: Record<PronounNumberGroup, readonly PronounInfo[]> = {
  singular: PRONOUNS.filter((p) => p.numberGroup === 'singular'),
  dual: PRONOUNS.filter((p) => p.numberGroup === 'dual'),
  plural: PRONOUNS.filter((p) => p.numberGroup === 'plural'),
};

/**
 * One conjugated cell, shared by the desktop and mobile variants. Arabic is
 * bidi-isolated (`dir="rtl" lang="ar"` + `.ar ar-cell`, 1.375rem / 1.9);
 * the non-2nd-person imperative renders a plain muted `—`.
 */
function ConjugationCell({
  verb,
  form,
  pronounId,
  showHarakat,
  highlighted,
}: {
  verb: Verb;
  form: VerbForm;
  pronounId: PronounId;
  showHarakat: boolean;
  highlighted: boolean;
}) {
  const text = cellText(verb, form, pronounId, showHarakat);
  const stateClass = highlighted
    ? 'bg-accent-tint ring-2 ring-inset ring-accent'
    : '';

  if (text === null) {
    return (
      <td
        className={`px-2 py-1 text-center text-base text-ink-muted sm:px-3 ${stateClass}`}
      >
        —
      </td>
    );
  }
  return (
    <td className={`px-2 py-1 text-center sm:px-3 ${stateClass}`}>
      <span dir="rtl" lang="ar" className="ar ar-cell block text-ink">
        {text}
      </span>
    </td>
  );
}

/** Pronoun row header cell: bidi-isolated Arabic + explicit Russian label. */
function PronounCell({ pronoun }: { pronoun: PronounInfo }) {
  return (
    <th scope="row" className="px-2 py-1.5 text-center sm:px-3">
      <span dir="rtl" lang="ar" className="ar ar-cell block text-ink">
        {pronoun.arabic}
      </span>
      <span className="block text-xs leading-4 text-ink-muted">
        {pronoun.ru}
      </span>
    </th>
  );
}

/** Group divider row spanning the full table width. */
function GroupDividerRow({
  label,
  columns,
}: {
  label: string;
  columns: 2 | 4;
}) {
  return (
    <tr>
      <th
        scope="colgroup"
        colSpan={columns}
        className="border-t-2 border-border-strong bg-surface-muted px-3 py-1.5 text-start text-xs font-semibold uppercase tracking-wide text-ink-muted"
      >
        {label}
      </th>
    </tr>
  );
}

export function ConjugationTable({
  verb,
  showHarakat,
  highlight = null,
  initialFormTab,
  className = '',
}: ConjugationTableProps) {
  // Mobile Verb Form tab; re-synced whenever `initialFormTab` changes so the
  // drill peek can auto-open on the active form (user story 30).
  const [formTab, setFormTab] = useState<VerbForm>(initialFormTab ?? 'past');
  useEffect(() => {
    if (initialFormTab) setFormTab(initialFormTab);
  }, [initialFormTab]);

  const isHighlighted = (form: VerbForm, pronounId: PronounId) =>
    highlight !== null && highlight.form === form && highlight.pronounId === pronounId;

  const renderGroup = (columns: 2 | 4, forms: readonly VerbForm[]) =>
    NUMBER_GROUP_ORDER.map((group) => (
      <tbody key={group}>
        <GroupDividerRow label={NUMBER_GROUP_LABELS[group]} columns={columns} />
        {PRONOUNS_BY_GROUP[group].map((pronoun) => (
          <tr key={pronoun.id} className="border-t border-border">
            <PronounCell pronoun={pronoun} />
            {forms.map((form) => (
              <ConjugationCell
                key={form}
                verb={verb}
                form={form}
                pronounId={pronoun.id}
                showHarakat={showHarakat}
                highlighted={isHighlighted(form, pronoun.id)}
              />
            ))}
          </tr>
        ))}
      </tbody>
    ));

  return (
    <div className={className}>
      {/* Desktop ≥ 768px: unified 4-column table (user story 40) */}
      <table
        dir="ltr"
        aria-label={`Спряжение глагола «${verb.ru}»`}
        className="hidden w-full table-fixed border-collapse md:table"
      >
        <colgroup>
          <col className="w-[26%]" />
          <col />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th
              scope="col"
              className="border-b-2 border-border-strong px-2 py-2 text-start text-sm font-semibold text-ink sm:px-3"
            >
              Местоимение
            </th>
            {VERB_FORM_ORDER.map((form) => (
              <th
                key={form}
                scope="col"
                className="border-b-2 border-border-strong px-2 py-2 text-center text-sm font-semibold text-ink sm:px-3"
              >
                {VERB_FORM_LABELS[form]}
              </th>
            ))}
          </tr>
        </thead>
        {renderGroup(4, VERB_FORM_ORDER)}
      </table>

      {/* Mobile < 768px: 3-tab 2-column table, zero horizontal scroll (user story 40) */}
      <div className="md:hidden">
        <div
          role="group"
          aria-label="Глагольная форма"
          className="flex gap-1 rounded-lg bg-surface-muted p-1"
        >
          {VERB_FORM_ORDER.map((form) => {
            const active = form === formTab;
            return (
              <button
                key={form}
                type="button"
                aria-pressed={active}
                onClick={() => setFormTab(form)}
                className={[
                  'min-h-11 min-w-11 flex-1 rounded-md px-2 text-sm font-medium transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  active
                    ? 'bg-surface text-accent shadow-sm'
                    : 'text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {VERB_FORM_LABELS[form]}
              </button>
            );
          })}
        </div>
        <table
          dir="ltr"
          aria-label={`Спряжение глагола «${verb.ru}»: ${VERB_FORM_LABELS[formTab]}`}
          className="mt-3 w-full table-fixed border-collapse"
        >
          <colgroup>
            <col className="w-[36%]" />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th
                scope="col"
                className="border-b-2 border-border-strong px-2 py-2 text-start text-sm font-semibold text-ink"
              >
                Местоимение
              </th>
              <th
                scope="col"
                className="border-b-2 border-border-strong px-2 py-2 text-center text-sm font-semibold text-ink"
              >
                {VERB_FORM_LABELS[formTab]}
              </th>
            </tr>
          </thead>
          {renderGroup(2, [formTab])}
        </table>
      </div>
    </div>
  );
}
