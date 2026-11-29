/**
 * Preferences store — `avt:prefs` (spec §5, user stories 12, 41, 46).
 *
 * UI/filter preferences persisted across sessions: Input Mode, the
 * Conjugation Table `Огласовки` toggle, and the last-used Drill Setup
 * filters. Every setter persists immediately; read path validates the shape
 * field-by-field and falls back to defaults for anything invalid, so
 * corrupted storage never crashes the app (see `safeStorage.ts`).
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
import type { VerbForm, VerbTag } from '../types/verb';
import type { PronounSubset } from '../lib/pronouns';
import { VERB_FORM_ORDER, VERB_TAG_ORDER } from '../lib/labels';
import { SESSION_LENGTH_OPTIONS, type SessionLength } from '../lib/drill/types';
import { readJson, writeJson } from '../lib/safeStorage';

/** `localStorage` key for UI/filter preferences (spec §5: split versioned keys). */
export const PREFS_STORAGE_KEY = 'avt:prefs';

/** Answer input mode: Morphological Picker (`Конструктор`) or typing (`Клавиатура`). */
export type InputMode = 'picker' | 'typing';

/**
 * Fixed Drill Session length presets; `'all'` runs the whole filtered pool.
 * Canonical type + preset list live in the drill engine (`lib/drill/types.ts`)
 * — re-exported here so the persisted prefs shape stays importable from one
 * place without redeclaring it.
 */
export type { SessionLength };

export interface DrillSetupPrefs {
  /** Active Verb Tags with OR (union) matching; never empty (user story 10). */
  tags: VerbTag[];
  /** Active Verb Forms; never empty (user story 10). */
  forms: VerbForm[];
  pronounSubset: PronounSubset;
  sessionLength: SessionLength;
}

export interface StoredPrefsV1 {
  version: 1;
  inputMode: InputMode;
  /** Conjugation Table `Огласовки` toggle (user story 41, ON by default). */
  showHarakatInTable: boolean;
  drillSetup: DrillSetupPrefs;
}

/**
 * Clean defaults (spec §5): picker input, harakat shown, all 3 tags / all 3
 * forms / `Все 13` / session length 10. Treat as immutable; setters always
 * produce new objects.
 */
export const DEFAULT_PREFS: StoredPrefsV1 = {
  version: 1,
  inputMode: 'picker',
  showHarakatInTable: true,
  drillSetup: {
    tags: [...VERB_TAG_ORDER],
    forms: [...VERB_FORM_ORDER],
    pronounSubset: 'all13',
    sessionLength: 10,
  },
};

function clonePrefs(prefs: StoredPrefsV1): StoredPrefsV1 {
  return { ...prefs, drillSetup: { ...prefs.drillSetup, tags: [...prefs.drillSetup.tags], forms: [...prefs.drillSetup.forms] } };
}

function isInputMode(value: unknown): value is InputMode {
  return value === 'picker' || value === 'typing';
}

function isPronounSubset(value: unknown): value is PronounSubset {
  return value === 'all13' || value === 'core8' || value === 'singular5';
}

function isSessionLength(value: unknown): value is SessionLength {
  return SESSION_LENGTH_OPTIONS.includes(value as SessionLength);
}

function isVerbTag(value: unknown): value is VerbTag {
  return (VERB_TAG_ORDER as readonly unknown[]).includes(value);
}

function isVerbForm(value: unknown): value is VerbForm {
  return (VERB_FORM_ORDER as readonly unknown[]).includes(value);
}

/** Keep known values in canonical order, deduplicated; empty/invalid → defaults. */
function sanitizeEnumList<T extends string>(
  raw: unknown,
  isValid: (value: unknown) => value is T,
  canonicalOrder: readonly T[],
  fallback: readonly T[],
): T[] {
  if (!Array.isArray(raw)) return [...fallback];
  const present = raw.filter(isValid);
  const ordered = canonicalOrder.filter((value) => present.includes(value));
  return ordered.length > 0 ? ordered : [...fallback];
}

function isStoredPrefsV1Shape(value: unknown): value is StoredPrefsV1 {
  return typeof value === 'object' && value !== null && (value as Record<string, unknown>).version === 1;
}

/**
 * Field-by-field validation: a single invalid field falls back to its own
 * default while valid fields are kept (user story 47 resilience).
 */
export function sanitizeStoredPrefs(stored: StoredPrefsV1): StoredPrefsV1 {
  const raw = stored as unknown as Record<string, unknown>;
  const drill = (
    typeof raw.drillSetup === 'object' && raw.drillSetup !== null
      ? raw.drillSetup
      : {}
  ) as Record<string, unknown>;
  return {
    version: 1,
    inputMode: isInputMode(raw.inputMode) ? raw.inputMode : DEFAULT_PREFS.inputMode,
    showHarakatInTable:
      typeof raw.showHarakatInTable === 'boolean'
        ? raw.showHarakatInTable
        : DEFAULT_PREFS.showHarakatInTable,
    drillSetup: {
      tags: sanitizeEnumList(
        drill.tags,
        isVerbTag,
        VERB_TAG_ORDER,
        DEFAULT_PREFS.drillSetup.tags,
      ),
      forms: sanitizeEnumList(
        drill.forms,
        isVerbForm,
        VERB_FORM_ORDER,
        DEFAULT_PREFS.drillSetup.forms,
      ),
      pronounSubset: isPronounSubset(drill.pronounSubset)
        ? drill.pronounSubset
        : DEFAULT_PREFS.drillSetup.pronounSubset,
      sessionLength: isSessionLength(drill.sessionLength)
        ? drill.sessionLength
        : DEFAULT_PREFS.drillSetup.sessionLength,
    },
  };
}

/**
 * Load prefs from storage. Corrupted JSON or a foreign `version` falls back
 * to clean defaults; known-shaped prefs are validated field-by-field.
 */
export function loadStoredPrefs(): StoredPrefsV1 {
  const stored = readJson<StoredPrefsV1>(PREFS_STORAGE_KEY, isStoredPrefsV1Shape);
  if (!stored) return clonePrefs(DEFAULT_PREFS);
  return sanitizeStoredPrefs(stored);
}

export interface PrefsContextValue {
  prefs: StoredPrefsV1;
  /** Switches `Конструктор` ⇄ `Клавиатура`; persists immediately. */
  setInputMode(mode: InputMode): void;
  /** Toggles the Conjugation Table `Огласовки`; persists immediately. */
  setShowHarakatInTable(show: boolean): void;
  /** Patches Drill Setup filters (merged, validated upstream at call sites); persists immediately. */
  updateDrillSetup(patch: Partial<DrillSetupPrefs>): void;
}

const PrefsContext = createContext<PrefsContextValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<StoredPrefsV1>(loadStoredPrefs);
  // Mirror for synchronous reads/writes: setters persist immediately even if
  // called several times before a re-render.
  const prefsRef = useRef(prefs);

  const commit = useCallback((next: StoredPrefsV1) => {
    prefsRef.current = next;
    writeJson(PREFS_STORAGE_KEY, next);
    setPrefs(next);
  }, []);

  const setInputMode = useCallback(
    (mode: InputMode) => commit({ ...prefsRef.current, inputMode: mode }),
    [commit],
  );

  const setShowHarakatInTable = useCallback(
    (show: boolean) =>
      commit({ ...prefsRef.current, showHarakatInTable: show }),
    [commit],
  );

  const updateDrillSetup = useCallback(
    (patch: Partial<DrillSetupPrefs>) =>
      commit({
        ...prefsRef.current,
        drillSetup: { ...prefsRef.current.drillSetup, ...patch },
      }),
    [commit],
  );

  const value = useMemo<PrefsContextValue>(
    () => ({ prefs, setInputMode, setShowHarakatInTable, updateDrillSetup }),
    [prefs, setInputMode, setShowHarakatInTable, updateDrillSetup],
  );

  return (
    <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>
  );
}

/** Consume the preferences store. Must be used below `<PrefsProvider>`. */
export function usePrefs(): PrefsContextValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) {
    throw new Error('usePrefs must be used within <PrefsProvider>');
  }
  return ctx;
}
