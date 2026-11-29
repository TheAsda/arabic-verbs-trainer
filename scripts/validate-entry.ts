/**
 * Extraction-time validation suite for the curated dataset (ticket 13).
 *
 * Pure checks over `src/data/verbs.json` + `scripts/verbs-seed.json`, using
 * the REAL app logic (`src/lib/joinMorphemes.ts`, `src/lib/arabic.ts`).
 * Bundle with esbuild and run — `scripts/validate-verbs.mjs` does exactly that:
 *
 *   npx --yes esbuild scripts/validate-entry.ts --bundle --platform=node \
 *     --format=esm --outfile=/tmp/avt-validate.mjs && node /tmp/avt-validate.mjs
 *
 * Exits non-zero on any failure. NOT part of the app build.
 */

import { joinMorphemes } from '../src/lib/joinMorphemes';
import { normalizeArabic, stripHarakat } from '../src/lib/arabic';
import type {
  ConjugationEntry,
  ImperativePronounId,
  Measure,
  PronounId,
  Verb,
  VerbForm,
  VerbTag,
} from '../src/types/verb';

import dataset from '../src/data/verbs.json';
import seed from '../scripts/verbs-seed.json';

const P13: readonly PronounId[] = [
  '1sg', '2sg_m', '2sg_f', '3sg_m', '3sg_f',
  '2du', '3du_m', '3du_f',
  '1pl', '2pl_m', '2pl_f', '3pl_m', '3pl_f',
];
const P5: readonly ImperativePronounId[] = ['2sg_m', '2sg_f', '2du', '2pl_m', '2pl_f'];

// Spec §2 curated order: 12 × «3 буквы», 8 × «4 буквы», 10 × «исключения».
const SPEC_ORDER: readonly string[] = [
  'kataba', 'dhahaba', 'kharaja', 'dakhala', 'shariba', 'amila', 'darasa',
  'fahima', 'samia', 'fataha', 'jalasa', 'arafa',
  'allama', 'fakkara', 'safara', 'saada', 'shahada', 'arsala', 'akhbara',
  'tarjama',
  'qala', 'kana', 'akala', 'akhadha', 'qaraa', 'wasala', 'masha', 'jaa',
  'arada', 'aata',
];
const TAGS: readonly VerbTag[] = ['3 буквы', '4 буквы', 'исключения'];
const MEASURES: readonly Measure[] = ['I', 'II', 'III', 'IV', 'Iq'];

const verbs = dataset as unknown as Verb[];

let failures = 0;
function fail(msg: string): void {
  failures += 1;
  if (failures <= 40) console.error(`  ✕ ${msg}`);
}
function check(cond: boolean, msg: string): boolean {
  if (!cond) fail(msg);
  return cond;
}

// ---- 0. shape: 30 verbs × (13 + 13 + 5) = 930 entries, no extras ----------
const expectedKeysPast = [...P13] as string[];
const expectedKeysImp = [...P5] as string[];
for (const verb of verbs) {
  for (const form of ['past', 'present'] as const) {
    const keys = Object.keys(verb.conjugations[form]).sort();
    if (!check(
      keys.length === 13 && [...keys].sort().join() === [...expectedKeysPast].sort().join(),
      `${verb.id}.${form}: pronoun keys must be exactly the 13 canonical ids`,
    )) break;
  }
  const impKeys = Object.keys(verb.conjugations.imperative).sort();
  check(
    impKeys.length === 5 && impKeys.join() === [...expectedKeysImp].sort().join(),
    `${verb.id}.imperative: keys must be exactly the 5 imperative ids`,
  );
}
if (!check(verbs.length === 30, `expected 30 verbs, got ${verbs.length}`)) process.exit(1);
const total = verbs.reduce((n, v) => n
  + Object.keys(v.conjugations.past).length
  + Object.keys(v.conjugations.present).length
  + Object.keys(v.conjugations.imperative).length, 0);
check(total === 930, `expected 930 entries total, got ${total}`);
check(
  verbs.map((v) => v.id).join() === SPEC_ORDER.join(),
  'dataset order must equal the spec §2 curated order',
);

// ---- 1. NFC everywhere ----------------------------------------------------
const nfcFields = (verb: Verb): Array<[string, string]> => [
  ['citation', verb.citation],
  ['root', verb.root],
  ...verb.stems.map((s, i) => [`stems[${i}]`, s] as [string, string]),
  ...P13.map((p) => [`past.${p}.vocalized`, verb.conjugations.past[p].vocalized] as [string, string]),
  ...P13.map((p) => [`present.${p}.vocalized`, verb.conjugations.present[p].vocalized] as [string, string]),
  ...P5.map((p) => [`imperative.${p}.vocalized`, verb.conjugations.imperative[p].vocalized] as [string, string]),
  ...P13.flatMap((p) => {
    const m = verb.conjugations.past[p].morphemes;
    return [
      [`past.${p}.morphemes.prefix`, m.prefix] as [string, string],
      [`past.${p}.morphemes.stem`, m.stem] as [string, string],
      [`past.${p}.morphemes.suffix`, m.suffix] as [string, string],
    ];
  }),
  ...P13.flatMap((p) => {
    const m = verb.conjugations.present[p].morphemes;
    return [
      [`present.${p}.morphemes.prefix`, m.prefix] as [string, string],
      [`present.${p}.morphemes.stem`, m.stem] as [string, string],
      [`present.${p}.morphemes.suffix`, m.suffix] as [string, string],
    ];
  }),
  ...P5.flatMap((p) => {
    const m = verb.conjugations.imperative[p].morphemes;
    return [
      [`imperative.${p}.morphemes.prefix`, m.prefix] as [string, string],
      [`imperative.${p}.morphemes.stem`, m.stem] as [string, string],
      [`imperative.${p}.morphemes.suffix`, m.suffix] as [string, string],
    ];
  }),
];
for (const verb of verbs) {
  for (const [field, value] of nfcFields(verb)) {
    check(normalizeArabic(value) === value, `${verb.id}.${field}: not NFC`);
  }
}

// ---- 2. joinMorphemes round-trip (the real app logic), fusion-aware -------
let fusionCount = 0;
for (const verb of verbs) {
  const row = (
    form: VerbForm,
    p: string,
    entry: ConjugationEntry,
  ): void => {
    const { prefix, stem, suffix } = entry.morphemes;
    const joined = joinMorphemes(prefix, stem, suffix);
    check(
      joined.word === entry.vocalized,
      `${verb.id}.${form}.${p}: joinMorphemes(${prefix},${stem},${suffix}) = ${joined.word} ≠ ${entry.vocalized}`,
    );
    check(
      joined.fusionApplied === (entry.fusionRule === 'hamza_madda'),
      `${verb.id}.${form}.${p}: fusionRule/fusionApplied mismatch`,
    );
    if (joined.fusionApplied) fusionCount += 1;
  };
  P13.forEach((p) => row('past', p, verb.conjugations.past[p]));
  P13.forEach((p) => row('present', p, verb.conjugations.present[p]));
  P5.forEach((p) => row('imperative', p, verb.conjugations.imperative[p]));
}
// exactly the 1sg present of the two hamzated-initial verbs
check(fusionCount === 2, `expected exactly 2 fusion entries (akala/akhadha 1sg present), got ${fusionCount}`);

// ---- 3. stems: exact set used across the 31 conjugations, ordered unique --
for (const verb of verbs) {
  const used: string[] = [];
  const see = (s: string): void => {
    if (!used.includes(s)) used.push(s);
  };
  P13.forEach((p) => see(verb.conjugations.past[p].morphemes.stem));
  P13.forEach((p) => see(verb.conjugations.present[p].morphemes.stem));
  P5.forEach((p) => see(verb.conjugations.imperative[p].morphemes.stem));
  check(
    verb.stems.join('\u0000') === used.join('\u0000'),
    `${verb.id}: stems array must be exactly the first-occurrence-ordered set of used stems`,
  );
  for (const form of ['past', 'present', 'imperative'] as const) {
    for (const [p, entry] of Object.entries(verb.conjugations[form])) {
      check(
        verb.stems.includes(entry.morphemes.stem),
        `${verb.id}.${form}.${p}: stem ${entry.morphemes.stem} not in verb.stems`,
      );
    }
  }
}

// ---- 4. shared prefix/suffix pools per form -------------------------------
const pools = (form: VerbForm): { prefixes: Set<string>; suffixes: Set<string> } => {
  const prefixes = new Set<string>();
  const suffixes = new Set<string>();
  for (const verb of verbs) {
    const rec = verb.conjugations[form] as Record<string, ConjugationEntry>;
    for (const entry of Object.values(rec)) {
      prefixes.add(entry.morphemes.prefix);
      suffixes.add(entry.morphemes.suffix);
    }
  }
  return { prefixes, suffixes };
};
for (const form of ['past', 'present', 'imperative'] as const) {
  const { prefixes, suffixes } = pools(form);
  for (const verb of verbs) {
    const rec = verb.conjugations[form] as Record<string, ConjugationEntry>;
    for (const [p, entry] of Object.entries(rec)) {
      check(prefixes.has(entry.morphemes.prefix), `${verb.id}.${form}.${p}: prefix not in shared pool`);
      check(suffixes.has(entry.morphemes.suffix), `${verb.id}.${form}.${p}: suffix not in shared pool`);
    }
  }
  console.log(`  pool ${form}: prefixes [${[...prefixes].join(' ')}] · suffixes [${[...suffixes].join(' ')}]`);
}
const pastPrefixes = pools('past').prefixes;
check(pastPrefixes.size === 1 && pastPrefixes.has(''), 'past prefix pool must be exactly ∅');

// ---- 5. metadata: ids, citation, roots, measures, tags, reversoUrl --------
for (const verb of verbs) {
  check(/^[a-z]+$/.test(verb.id), `${verb.id}: id must be an ascii slug`);
  check(
    verb.citation === verb.conjugations.past['3sg_m'].vocalized,
    `${verb.id}: citation must equal the 3sg_m past vocalized form`,
  );
  const rootParts = verb.root.split('-');
  check(
    (rootParts.length === 3 || rootParts.length === 4)
      && rootParts.every((part) => /^[\u0621-\u064A]$/.test(part)),
    `${verb.id}: root must be 3–4 Arabic letters joined by '-'`,
  );
  check(MEASURES.includes(verb.measure), `${verb.id}: invalid measure ${verb.measure}`);
  check(
    verb.tags.length === 1 && TAGS.includes(verb.tags[0]),
    `${verb.id}: tags must be exactly one of the spec VerbTags`,
  );
  check(typeof verb.ru === 'string' && verb.ru.length > 0, `${verb.id}: missing Russian gloss`);
  const urlPrefix = 'https://conjugator.reverso.net/conjugation-arabic-verb-';
  check(
    verb.reversoUrl.startsWith(urlPrefix) && verb.reversoUrl.endsWith('.html'),
    `${verb.id}: reversoUrl shape`,
  );
  try {
    const slug = decodeURIComponent(verb.reversoUrl.slice(urlPrefix.length, -'.html'.length));
    check(
      slug === stripHarakat(verb.citation),
      `${verb.id}: reversoUrl slug must be the unvocalized citation (got ${slug})`,
    );
  } catch {
    fail(`${verb.id}: reversoUrl is not percent-encoded`);
  }
}
const byTag = (tag: VerbTag): number => verbs.filter((v) => v.tags.includes(tag)).length;
check(byTag('3 буквы') === 12, `expected 12 «3 буквы» verbs, got ${byTag('3 буквы')}`);
check(byTag('4 буквы') === 8, `expected 8 «4 буквы» verbs, got ${byTag('4 буквы')}`);
check(byTag('исключения') === 10, `expected 10 «исключения» verbs, got ${byTag('исключения')}`);

// ---- 6. seed manifest ↔ dataset consistency ------------------------------
const seedList = seed as Array<{
  id: string; citation: string; ru: string; root: string;
  measure: Measure; tags: VerbTag[]; reversoUrl: string;
}>;
if (!check(seedList.length === 30, 'seed must list 30 verbs')) process.exit(1);
for (const [i, s] of seedList.entries()) {
  const v = verbs[i];
  check(v.id === s.id, `seed[${i}] id ${s.id} != dataset order ${v.id}`);
  check(v.citation === s.citation && v.ru === s.ru && v.root === s.root
    && v.measure === s.measure && v.tags.join() === s.tags.join()
    && v.reversoUrl === s.reversoUrl, `seed[${i}] metadata mismatch vs dataset`);
}

// ---- summary --------------------------------------------------------------
if (failures > 0) {
  console.error(`\nvalidate-verbs: FAILED — ${failures} problem(s)`);
  process.exit(1);
}
console.log('\nvalidate-verbs: PASS');
console.log(`  verbs: ${verbs.length} · entries: ${total} (13 past + 13 present + 5 imperative × 30)`);
console.log(`  joinMorphemes round-trip: 930/930 · fusion entries: ${fusionCount}`);
console.log(`  stems: exact-set invariant OK · shared pools: OK · NFC: OK · seed↔dataset: OK`);
