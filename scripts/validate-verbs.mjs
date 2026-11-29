#!/usr/bin/env node
/**
 * validate-verbs.mjs — extraction-time validation gate for the curated
 * dataset (ticket 13, spec §2 "Testing Decisions").
 *
 * Validates `src/data/verbs.json` + `scripts/verbs-seed.json` against the
 * REAL app logic in `src/lib/` (TypeScript), which it bundles with esbuild:
 *
 *   node scripts/validate-verbs.mjs
 *
 * Checks (exit non-zero on any failure):
 *  1. exactly 30 verbs × 31 entries = 930, canonical pronoun keys only;
 *  2. every stored Arabic string is Unicode NFC;
 *  3. joinMorphemes(prefix, stem, suffix) === vocalized for all 930 entries
 *     (imported from `src/lib/joinMorphemes.ts`, fusion-aware);
 *  4. `verb.stems` equals exactly the first-occurrence-ordered set of stems
 *     used across the verb's 31 conjugations, and every stem ∈ verb.stems;
 *  5. every prefix/suffix belongs to the shared per-form pool derived across
 *     all verbs (past prefix pool must be exactly ∅);
 *  6. metadata: ascii ids, citation = 3sg_m past, roots, measures, single
 *     spec tag, spec §2 dataset order, tag counts 12/8/10, percent-encoded
 *     reversoUrl of the unvocalized citation, seed↔dataset consistency.
 *
 * NOT part of the app build — manual dev tooling.
 */

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const entry = path.join(here, 'validate-entry.ts');
const require = createRequire(import.meta.url);

const outDir = mkdtempSync(path.join(tmpdir(), 'avt-validate-'));
const outfile = path.join(outDir, 'validate-verbs.bundle.mjs');

function runEsbuild(cliArgs) {
  const res = spawnSync(cliArgs[0], cliArgs.slice(1), { stdio: 'pipe', encoding: 'utf8' });
  if (res.status !== 0) {
    console.error((res.stderr || res.stdout || 'esbuild failed').trim());
    return false;
  }
  return true;
}

let bundled = false;
try {
  // Prefer the local esbuild (transitive via vite; resolvable after `npm install`).
  const esbuild = require('esbuild');
  esbuild.buildSync({
    entryPoints: [entry],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile,
    logLevel: 'silent',
  });
  bundled = true;
} catch {
  // Fall back to a one-shot npx esbuild (needs network on first use).
  bundled = runEsbuild([
    'npx', '--yes', 'esbuild', entry,
    '--bundle', '--platform=node', '--format=esm', `--outfile=${outfile}`,
  ]);
}

if (!bundled) {
  console.error('validate-verbs: could not bundle validate-entry.ts (esbuild unavailable).');
  console.error('Run `npm install` in the repo root and retry.');
  rmSync(outDir, { recursive: true, force: true });
  process.exit(1);
}

const res = spawnSync(process.execPath, [outfile], { stdio: 'inherit' });
rmSync(outDir, { recursive: true, force: true });
process.exit(res.status ?? 1);
