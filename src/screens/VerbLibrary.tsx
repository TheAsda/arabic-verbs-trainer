/**
 * Verb Library — the Глаголы tab (`#/verbs`) (spec §4, user stories 36–38, 45).
 *
 * A filter toolbar (single-select Verb Tag pills + live harakat-insensitive
 * search) over the curated 30-verb dataset in dataset order. Every card
 * shows the vocalized Citation Form, Russian gloss, Verb Tag chips and
 * compact per-verb progress (`M/31 · Y%` / `Не изучался`, tabular-nums).
 * Clicking a card opens `#/verbs/:id` (Conjugation Table, ticket 19);
 * «Тренировать» launches a pinned Single-verb Drill and navigates to the
 * Тренировка tab via ticket 18's session coordinator — the launch is parked
 * there and consumed right after `DrillScreen` mounts on `#/`.
 */

import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { allVerbs } from '../data/verbs';
import {
  DEFAULT_TAG_FILTER,
  TAG_FILTER_OPTIONS,
  filterVerbs,
  formatVerbProgress,
  hasActiveFilters,
  type TagFilter,
} from '../library';
import { startPinnedDrill } from './sessionController';
import { IsolatedArabicRuns } from '../components/IsolatedArabicRuns';
import { useProgress } from '../store/progress';
import type { Verb } from '../types/verb';

/**
 * One verb card. The whole card is a stretched `<Link>` to the Conjugation
 * Table (`#/verbs/:id`); the «Тренировать» button sits above it (`z-10`) so
 * both targets stay independently clickable and ≥ 44px tall.
 */
function VerbCard({ verb, onDrill }: { verb: Verb; onDrill(verbId: string): void }) {
  const stats = useProgress().verbStats(verb.id);
  const progressLabel = formatVerbProgress(stats);

  return (
    <li className="relative rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong">
      {/* Stretched link: the whole card opens the verb's Conjugation Table. */}
      <Link
        to={`/verbs/${verb.id}`}
        aria-label={`Открыть таблицу спряжения: ${verb.citation} — ${verb.ru}`}
        className="absolute inset-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p dir="rtl" lang="ar" className="ar ar-cell text-ink">
            {verb.citation}
          </p>
          <p className="mt-0.5 truncate text-sm text-ink-muted">{verb.ru}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <p className="text-xs tabular-nums text-ink-muted" aria-label={`Прогресс: ${progressLabel}`}>
            {progressLabel}
          </p>
          <button
            type="button"
            onClick={() => onDrill(verb.id)}
            className={[
              'relative z-10 min-h-11 rounded-lg bg-accent-tint px-4 text-sm font-medium text-accent',
              'transition-colors hover:bg-accent hover:text-white',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            ].join(' ')}
          >
            Тренировать
          </button>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {verb.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-ink-muted"
          >
            {tag}
          </span>
        ))}
      </div>
    </li>
  );
}

export function VerbLibrary() {
  const navigate = useNavigate();
  const [tag, setTag] = useState<TagFilter>(DEFAULT_TAG_FILTER);
  const [query, setQuery] = useState('');

  const filters = useMemo(() => ({ tag, query }), [tag, query]);
  const visibleVerbs = useMemo(() => filterVerbs(allVerbs, filters), [filters]);
  const showEmptyState = hasActiveFilters(filters) && visibleVerbs.length === 0;

  /** Pinned Single-verb Drill: park the launch, then move to the Тренировка tab. */
  function handleDrill(verbId: string) {
    startPinnedDrill(verbId);
    navigate('/');
  }

  function resetFilters() {
    setTag(DEFAULT_TAG_FILTER);
    setQuery('');
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {/* Filter toolbar (stories 37, 45) */}
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-xl font-bold tracking-tight text-ink">Глаголы</h1>
          <p className="text-sm tabular-nums text-ink-muted" aria-live="polite">
            {visibleVerbs.length === allVerbs.length
              ? `Глаголов: ${allVerbs.length}`
              : `Найдено: ${visibleVerbs.length}`}
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Поиск: перевод, арабская форма или корень…"
              aria-label="Поиск по переводу, арабской форме и корню"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className={[
                'min-h-11 w-full rounded-lg border border-border bg-surface ps-3 pe-11 text-sm text-ink',
                'placeholder:text-ink-muted/70 transition-colors hover:border-border-strong',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              ].join(' ')}
            />
            {query !== '' ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Очистить поиск"
                title="Очистить поиск"
                className={[
                  'absolute end-0 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center',
                  'rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                ].join(' ')}
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  ✕
                </span>
              </button>
            ) : null}
          </div>

          <div role="group" aria-label="Категории глаголов" className="flex flex-wrap gap-2">
            {TAG_FILTER_OPTIONS.map((option) => {
              const active = tag === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTag(option.value)}
                  className={[
                    'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors',
                    active
                      ? 'border-transparent bg-accent-tint text-accent'
                      : 'border-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  ].join(' ')}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs leading-5 text-ink-muted">
            {/* Mixed RU+AR hint: Arabic fragments bidi-isolated (user story 49). */}
            <IsolatedArabicRuns text="Поиск не зависит от огласовок: «كتب» найдёт «كَتَبَ». Корень можно вводить с дефисами." />
          </p>
        </div>
      </section>

      {/* Cards in curated dataset order (story 36) */}
      {showEmptyState ? (
        <section
          className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-surface p-8 text-center"
          aria-live="polite"
        >
          <p className="text-base font-medium text-ink">Ничего не найдено</p>
          <p className="max-w-prose text-sm text-ink-muted">
            Попробуйте изменить запрос или снять фильтр по категории.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className={[
              'min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-ink-muted',
              'transition-colors hover:bg-surface-muted hover:text-ink',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            ].join(' ')}
          >
            Сбросить фильтр
          </button>
        </section>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibleVerbs.map((verb) => (
            <VerbCard key={verb.id} verb={verb} onDrill={handleDrill} />
          ))}
        </ul>
      )}
    </div>
  );
}
