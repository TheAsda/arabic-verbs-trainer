/**
 * Conjugation Table page (`Таблица спряжения`, `#/verbs/:id`) — ticket 22.
 *
 * Standalone inspection of one dataset verb's full paradigm (spec §4, user
 * stories 29, 39–41): header metadata (Citation Form, Russian gloss,
 * `Корень`, `Порода`, Verb Tag chips, per-verb progress `M/31 · Y%` /
 * `Не изучался`, external `Context Reverso ↗` verification link), the
 * `Тренировать этот глагол` Single-verb Drill CTA, the `Огласовки` toggle
 * (persisted `showHarakatInTable` pref), and the responsive grouped
 * `ConjugationTable`. Unknown ids render a friendly not-found state.
 *
 * The mid-drill peek overlay lives in `ConjugationTableOverlay`
 * (composed by the drill screen, ticket 19).
 */

import { Link, useNavigate, useParams } from 'react-router-dom';
import { getVerbById } from '../data/verbs';
import { MEASURE_LABELS, VERB_TAG_LABELS } from '../lib/labels';
import { usePrefs } from '../store/prefs';
import { FORMS_PER_VERB, useProgress } from '../store/progress';
import { startPinnedDrill } from './sessionController';
import {
  ConjugationTable,
  HarakatToggle,
} from '../components/table';

export function ConjugationTablePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { prefs } = usePrefs();
  const verb = id !== undefined ? getVerbById(id) : undefined;
  const stats = useProgress().verbStats(verb?.id ?? '');

  if (!verb) {
    return (
      <section className="mx-auto flex w-full max-w-2xl flex-col gap-4 rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Глагол не найден
        </h1>
        <p className="text-sm text-ink-muted">
          Такого глагола нет в списке из 30 глаголов тренажёра.
        </p>
        <Link
          to="/verbs"
          className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          ← Все глаголы
        </Link>
      </section>
    );
  }

  const handleDrill = () => {
    // Order-safe per the session controller contract: the Single-verb Drill
    // starts whether or not `DrillScreen` is mounted yet (ticket 18).
    startPinnedDrill(verb.id);
    navigate('/');
  };

  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Link
        to="/verbs"
        className="inline-flex min-h-11 items-center self-start rounded-lg px-1 text-sm font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        ← Все глаголы
      </Link>

      {/* Header metadata card (user story 39) */}
      <header className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
            <span dir="rtl" lang="ar" className="ar ar-prompt text-ink">
              {verb.citation}
            </span>
            <span className="text-lg font-semibold text-ink">{verb.ru}</span>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium tabular-nums ${
              stats.status === 'studied'
                ? 'bg-accent-tint text-accent'
                : 'bg-surface-muted text-ink-muted'
            }`}
          >
            {stats.status === 'studied'
              ? `${stats.mastered}/${FORMS_PER_VERB} · ${stats.accuracy}%`
              : 'Не изучался'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
          <span>
            Корень:{' '}
            <span dir="rtl" lang="ar" className="ar text-ink">
              {verb.root}
            </span>
          </span>
          <span>Порода: {MEASURE_LABELS[verb.measure]}</span>
          <a
            href={verb.reversoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-medium text-accent underline-offset-2 hover:text-accent-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Context Reverso ↗
          </a>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {verb.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-ink-muted"
              >
                {VERB_TAG_LABELS[tag]}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={handleDrill}
            className="min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Тренировать этот глагол
          </button>
        </div>
      </header>

      {/* Paradigm card: `Огласовки` toggle + grouped table (user stories 40–41) */}
      <section
        aria-label={`Таблица спряжения: ${verb.ru}`}
        className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-6"
      >
        <div className="flex justify-end">
          <HarakatToggle />
        </div>
        <ConjugationTable verb={verb} showHarakat={prefs.showHarakatInTable} />
      </section>
    </article>
  );
}
