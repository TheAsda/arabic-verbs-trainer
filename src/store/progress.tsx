/**
 * Progress store — `avt:progress` (spec §5, user stories 42–47).
 *
 * Per-conjugation stats keyed by the canonical ItemKey
 * `${verbId}:${verbForm}:${pronounId}`, written immediately after every
 * answer / `Не знаю` / pre-submit peek. Any item whose latest outcome is
 * `mistake` belongs to the cross-session Mistake Pool and graduates
 * instantly on one clean answer in any Drill Session.
 *
 * Read path is defensive: `version === 1` check, shape validation, unknown
 * item keys ignored safely; corrupted storage falls back to clean defaults
 * with an in-memory mirror (see `safeStorage.ts`).
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { PronounId, VerbForm } from '../types/verb';
import { PRONOUN_IDS } from '../lib/pronouns';
import { VERB_FORM_ORDER } from '../lib/labels';
import { readJson, removeRaw, writeJson } from '../lib/safeStorage';

/** `localStorage` key for per-conjugation progress (spec §5: split versioned keys). */
export const PROGRESS_STORAGE_KEY = 'avt:progress';

/** Canonical progress record key: `${verbId}:${verbForm}:${pronounId}`. */
export type ItemKey = `${string}:${VerbForm}:${PronounId}`;

/** Latest outcome of one conjugation: `clean` (mastering) or `mistake` (pool member). */
export type ItemOutcome = 'clean' | 'mistake';

export interface ItemProgress {
  attempts: number;
  cleanCorrect: number;
  lastOutcome: ItemOutcome;
  lastPracticedAt: number;
}

export interface StoredProgressV1 {
  version: 1;
  items: Record<ItemKey, ItemProgress>;
}

/** 30 curated verbs × 31 conjugations (13 past + 13 present + 5 imperative). */
export const TOTAL_FORM_COUNT = 930;

/** Conjugations per verb: 13 past + 13 present + 5 imperative. */
export const FORMS_PER_VERB = 31;

const VERB_FORM_VALUES: readonly string[] = VERB_FORM_ORDER;
const PRONOUN_ID_VALUES: readonly string[] = PRONOUN_IDS;

/** Build the canonical ItemKey for a drilled conjugation. */
export function makeItemKey(
  verbId: string,
  verbForm: VerbForm,
  pronounId: PronounId,
): ItemKey {
  return `${verbId}:${verbForm}:${pronounId}`;
}

/** Fresh empty progress record (clean defaults). */
export function createEmptyProgress(): StoredProgressV1 {
  return { version: 1, items: {} };
}

/** Does `key` parse as a known canonical ItemKey? Unknown keys are ignored safely. */
export function isKnownItemKey(key: string): key is ItemKey {
  const parts = key.split(':');
  if (parts.length !== 3) return false;
  return (
    VERB_FORM_VALUES.includes(parts[1]) && PRONOUN_ID_VALUES.includes(parts[2])
  );
}

function isItemProgress(value: unknown): value is ItemProgress {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.attempts === 'number' && Number.isFinite(v.attempts) && v.attempts >= 0 &&
    typeof v.cleanCorrect === 'number' && Number.isFinite(v.cleanCorrect) && v.cleanCorrect >= 0 &&
    (v.lastOutcome === 'clean' || v.lastOutcome === 'mistake') &&
    typeof v.lastPracticedAt === 'number' && Number.isFinite(v.lastPracticedAt)
  );
}

/**
 * Keep only known keys with well-shaped `ItemProgress` values; unknown item
 * keys and malformed entries are ignored safely.
 */
export function sanitizeProgressItems(
  raw: unknown,
): Record<ItemKey, ItemProgress> {
  if (typeof raw !== 'object' || raw === null) return {};
  const items: Record<string, ItemProgress> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isKnownItemKey(key)) continue;
    if (!isItemProgress(value)) continue;
    items[key] = value;
  }
  return items as Record<ItemKey, ItemProgress>;
}

/** Loose `version === 1` shape gate; field sanitization happens in `loadStoredProgress`. */
function isStoredProgressV1Shape(value: unknown): value is StoredProgressV1 {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return v.version === 1 && typeof v.items === 'object' && v.items !== null;
}

/**
 * Load progress from storage. Corrupted JSON or a foreign `version` falls
 * back to clean defaults; known-shaped items are sanitized per entry.
 */
export function loadStoredProgress(): StoredProgressV1 {
  const stored = readJson<StoredProgressV1>(
    PROGRESS_STORAGE_KEY,
    isStoredProgressV1Shape,
  );
  if (!stored) return createEmptyProgress();
  return { version: 1, items: sanitizeProgressItems(stored.items) };
}

/** Global strip stats for Drill Setup: `Освоено форм: X / 930 · Точность: Y%`. */
export interface GlobalStats {
  /** Conjugations whose latest outcome is `clean`. */
  mastered: number;
  totalForms: number;
  /** Round(Σ cleanCorrect / Σ attempts × 100); `null` when nothing attempted yet. */
  accuracy: number | null;
}

/** Per-verb stats for Verb Library cards / Conjugation Table headers: `M/31 · Y%`. */
export type VerbStats =
  | { status: 'unstudied' }
  | { status: 'studied'; mastered: number; accuracy: number };

/** Pure selector: global mastered count out of 930 + accuracy (`Точность`). */
export function computeGlobalStats(items: Record<ItemKey, ItemProgress>): GlobalStats {
  let attempts = 0;
  let cleanCorrect = 0;
  let mastered = 0;
  for (const item of Object.values(items)) {
    attempts += item.attempts;
    cleanCorrect += item.cleanCorrect;
    if (item.lastOutcome === 'clean') mastered += 1;
  }
  return {
    mastered,
    totalForms: TOTAL_FORM_COUNT,
    accuracy:
      attempts === 0 ? null : Math.round((cleanCorrect / attempts) * 100),
  };
}

/**
 * Pure selector: per-verb mastered `M/31` + accuracy, or `Не изучался`
 * (`unstudied`) when the verb has no recorded attempts.
 */
export function computeVerbStats(
  items: Record<ItemKey, ItemProgress>,
  verbId: string,
): VerbStats {
  const prefix = `${verbId}:`;
  let attempts = 0;
  let cleanCorrect = 0;
  let mastered = 0;
  for (const [key, item] of Object.entries(items)) {
    if (!key.startsWith(prefix)) continue;
    attempts += item.attempts;
    cleanCorrect += item.cleanCorrect;
    if (item.lastOutcome === 'clean') mastered += 1;
  }
  if (attempts === 0) return { status: 'unstudied' };
  return {
    status: 'studied',
    mastered,
    accuracy: Math.round((cleanCorrect / attempts) * 100),
  };
}

export interface ProgressContextValue {
  progress: StoredProgressV1;
  /** Writes immediately (spec §5) — call for every answer / `Не знаю` / pre-submit peek. */
  recordOutcome(key: ItemKey, outcome: ItemOutcome): void;
  /** Item keys with `lastOutcome === 'mistake'`, oldest practice first. */
  mistakePool: ItemKey[];
  globalStats: GlobalStats;
  verbStats(verbId: string): VerbStats;
  /** Deletes only `avt:progress`; `avt:prefs` is kept (user story 46). */
  resetProgress(): void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<StoredProgressV1>(loadStoredProgress);
  // Mirror for synchronous reads/writes: `recordOutcome` must persist
  // immediately even if called several times before a re-render.
  const progressRef = useRef(progress);

  const commit = useCallback((next: StoredProgressV1) => {
    progressRef.current = next;
    writeJson(PROGRESS_STORAGE_KEY, next);
    setProgress(next);
  }, []);

  const recordOutcome = useCallback(
    (key: ItemKey, outcome: ItemOutcome) => {
      const prev = progressRef.current;
      const existing = prev.items[key];
      const nextItem: ItemProgress = {
        attempts: (existing?.attempts ?? 0) + 1,
        cleanCorrect: (existing?.cleanCorrect ?? 0) + (outcome === 'clean' ? 1 : 0),
        lastOutcome: outcome,
        lastPracticedAt: Date.now(),
      };
      commit({ version: 1, items: { ...prev.items, [key]: nextItem } });
    },
    [commit],
  );

  const resetProgress = useCallback(() => {
    removeRaw(PROGRESS_STORAGE_KEY);
    const empty = createEmptyProgress();
    progressRef.current = empty;
    setProgress(empty);
  }, []);

  const mistakePool = useMemo<ItemKey[]>(
    () =>
      (Object.entries(progress.items) as [ItemKey, ItemProgress][])
        .filter(([, item]) => item.lastOutcome === 'mistake')
        .sort((a, b) => a[1].lastPracticedAt - b[1].lastPracticedAt)
        .map(([key]) => key),
    [progress.items],
  );

  const globalStats = useMemo(
    () => computeGlobalStats(progress.items),
    [progress.items],
  );

  const verbStats = useCallback(
    (verbId: string) => computeVerbStats(progress.items, verbId),
    [progress.items],
  );

  const value = useMemo<ProgressContextValue>(
    () => ({
      progress,
      recordOutcome,
      mistakePool,
      globalStats,
      verbStats,
      resetProgress,
    }),
    [progress, recordOutcome, mistakePool, globalStats, verbStats, resetProgress],
  );

  return (
    <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
  );
}

/** Consume the progress store. Must be used below `<ProgressProvider>`. */
export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) {
    throw new Error('useProgress must be used within <ProgressProvider>');
  }
  return ctx;
}
