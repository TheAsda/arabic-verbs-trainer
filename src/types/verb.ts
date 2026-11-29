/**
 * Canonical dataset type shape — Arabic Verbs Trainer v1 (spec §2).
 *
 * Pure types only: no React, no runtime code. Only Unicode NFC `vocalized`
 * strings are stored in the dataset; `unvocalized` is derived at runtime via
 * `stripHarakat()` from `src/lib/arabic.ts`.
 */

/** Learner-facing Russian verb category used for OR (union) drill filtering. */
export type VerbTag = '3 буквы' | '4 буквы' | 'исключения';

/** One of the three inflection paradigms practiced in v1. */
export type VerbForm = 'past' | 'present' | 'imperative';

/**
 * Classical Arabic morphological verb pattern (Forms I–X subset + quadriliteral),
 * stored as linguistic metadata for the Conjugation Table header, not a drill tag.
 */
export type Measure = 'I' | 'II' | 'III' | 'IV' | 'Iq';

/** The 13 canonical MSA grammatical persons used in v1. */
export type PronounId =
  | '1sg' | '2sg_m' | '2sg_f' | '3sg_m' | '3sg_f'
  | '2du' | '3du_m' | '3du_f'
  | '1pl' | '2pl_m' | '2pl_f' | '3pl_m' | '3pl_f';

/** Imperative uses only the 5 second-person pronouns. */
export type ImperativePronounId = '2sg_m' | '2sg_f' | '2du' | '2pl_m' | '2pl_f';

/**
 * Morpheme breakdown for the Morphological Picker (`Конструктор`).
 * Empty string `""` stands for the explicit ∅ («нет») slot selection.
 */
export interface MorphemeBreakdown {
  /** Display form; may carry an anchoring tatweel (`ـ`) which is stripped on join. */
  prefix: string;
  stem: string;
  /** Display form; may carry an anchoring tatweel (`ـ`) which is stripped on join. */
  suffix: string;
}

/** One conjugated cell of a verb for a (Verb Form, Pronoun) pair. */
export interface ConjugationEntry {
  /** Fully vocalized form, Unicode NFC. Unvocalized is derived via `stripHarakat()`. */
  vocalized: string;
  morphemes: MorphemeBreakdown;
  /** Set when Orthographic Fusion was applied while joining the morphemes. */
  fusionRule?: 'hamza_madda';
}

/** A curated dataset verb (30 verbs in v1). */
export interface Verb {
  id: string;
  /** Vocalized Citation Form (3sg_m Active Past), Unicode NFC. */
  citation: string;
  /** Russian gloss. */
  ru: string;
  /** Root skeleton displayed with separators, e.g. `ك-ت-ب`. */
  root: string;
  measure: Measure;
  tags: VerbTag[];
  reversoUrl: string;
  /** Ordered unique real Stems used across this verb's 31 conjugations (no decoys). */
  stems: string[];
  conjugations: {
    past: Record<PronounId, ConjugationEntry>;
    present: Record<PronounId, ConjugationEntry>;
    imperative: Record<ImperativePronounId, ConjugationEntry>;
  };
}
