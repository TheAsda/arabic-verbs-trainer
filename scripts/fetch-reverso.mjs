#!/usr/bin/env node
/**
 * fetch-reverso.mjs — Context Reverso sourcing tooling (ticket 13, spec §2).
 *
 * Semi-automated ONE-TIME verification workflow, never run during app build
 * or CI. It fetches each seed verb's conjugation page from
 * conjugator.reverso.net and compares the extracted vocalized forms against
 * the committed dataset `src/data/verbs.json`.
 *
 *   node scripts/fetch-reverso.mjs            # verify all 30 verbs
 *   node scripts/fetch-reverso.mjs kataba qala # verify a subset
 *
 * ⚠ Network note: this script REQUIRES access to conjugator.reverso.net.
 * Bare CLI HTTP clients get HTTP 403 (Reverso edge WAF); a standard browser
 * User-Agent works (verified during research — see
 * research/01-reverso-conjugation-structure.md). On machines without access
 * to conjugator.reverso.net the script fails at the network step by design —
 * the committed dataset was authored from canonical MSA paradigms instead.
 *
 * Extraction contract (per the research notes):
 *  - sections: `.blue-box-wrap` cards keyed by their `mobile-title`
 *    attribute: `Active Past`, `Active Present`, `Imperative ` (trailing
 *    space is significant!);
 *  - rows: `ul.wrap-verbs-listing > li`, mapped strictly by FIXED ROW INDEX:
 *      past/present rows 0..12 →
 *        1sg, 2sg_m, 2sg_f, 3sg_m, 3sg_f, 2du, 3du_m, 3du_f, 1pl,
 *        2pl_m, 2pl_f, 3pl_m, 3pl_f
 *      (rows 6 and 7 share the label `هُمَا` — 3du_m/3du_f are
 *      disambiguated BY INDEX, never by pronoun text);
 *      imperative rows 0..4 → 2sg_m, 2sg_f, 2du, 2pl_m, 2pl_f;
 *  - verb text lives in the first `i.verbtxt-term` of each row's Arabic
 *    (non-`.transliteration`) block;
 *  - every extracted string is normalized to Unicode NFC — Reverso mixes
 *    shadda+vowel combining orders (e.g. pronoun `أَنْتُنَّ` = fatha before
 *    shadda, verb `خَرَجْتُنَّ` = shadda before fatha);
 *  - politeness: ~1.5 s delay between requests; `robots.txt` allows this path.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const RATE_LIMIT_MS = 1500;

const P13 = [
  '1sg', '2sg_m', '2sg_f', '3sg_m', '3sg_f',
  '2du', '3du_m', '3du_f',
  '1pl', '2pl_m', '2pl_f', '3pl_m', '3pl_f',
];
const P5 = ['2sg_m', '2sg_f', '2du', '2pl_m', '2pl_f'];

const SECTIONS = {
  past: 'Active Past',
  present: 'Active Present',
  imperative: 'Imperative ', // trailing space is part of the attribute value!
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Normalize to Unicode NFC and collapse Reverso's irregular whitespace. */
function nfc(text) {
  return text.normalize('NFC').replace(/\s+/g, ' ').trim();
}

/** Decode the handful of HTML entities Reverso may emit. */
function decodeEntities(text) {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}

/** Extract the `.blue-box-wrap[mobile-title="…"]` cards as {title, html}. */
function extractSections(html) {
  const marker = /<div[^>]*class="[^"]*blue-box-wrap[^"]*"[^>]*>/g;
  const cards = [];
  let match;
  while ((match = marker.exec(html)) !== null) {
    const titleMatch = match[0].match(/mobile-title="([^"]*)"/);
    if (!titleMatch) continue;
    cards.push({
      title: titleMatch[1],
      // section content runs from after the opening tag to the next card's tag
      start: match.index + match[0].length,
    });
  }
  return cards.map((card, i) => ({
    title: card.title,
    html: html.slice(card.start, i + 1 < cards.length ? cards[i + 1].start : html.length),
  }));
}

/** Extract the vocalized Arabic form of every `li` row of a section. */
function extractRows(sectionHtml) {
  const rows = [];
  const liRe = /<li[^>]*>([\s\S]*?)<\/li>/g;
  let li;
  while ((li = liRe.exec(sectionHtml)) !== null) {
    const rowHtml = li[1];
    // skip the transliteration mirror block entirely
    if (rowHtml.includes('class="transliteration"')) {
      const arabic = rowHtml.split('class="transliteration"')[0];
      rows.push(firstVerbText(arabic));
    } else {
      rows.push(firstVerbText(rowHtml));
    }
  }
  return rows;
}

function firstVerbText(html) {
  const m = html.match(/<i[^>]*class="[^"]*verbtxt-term[^"]*"[^>]*>([\s\S]*?)<\/i>/);
  if (!m) return null;
  return nfc(decodeEntities(m[1].replace(/<[^>]*>/g, '')));
}

async function fetchPage(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function main() {
  const seed = JSON.parse(readFileSync(path.join(root, 'scripts', 'verbs-seed.json'), 'utf8'));
  const dataset = JSON.parse(readFileSync(path.join(root, 'src', 'data', 'verbs.json'), 'utf8'));
  const datasetById = new Map(dataset.map((verb) => [verb.id, verb]));

  const wanted = process.argv.slice(2);
  const verbs = wanted.length > 0
    ? seed.filter((v) => wanted.includes(v.id))
    : seed;

  let mismatches = 0;
  let fetched = 0;

  for (const [index, verb] of verbs.entries()) {
    if (index > 0) await sleep(RATE_LIMIT_MS);
    console.log(`\n=== ${verb.id} — ${verb.citation} (${verb.ru}) ===`);
    let html;
    try {
      html = await fetchPage(verb.reversoUrl);
    } catch (err) {
      console.error(`  ✕ FETCH FAILED: ${err.message}`);
      console.error('  (conjugator.reverso.net unreachable from this machine — expected; see script header)');
      process.exit(2);
    }
    fetched += 1;

    const sections = extractSections(html);
    const byTitle = new Map(sections.map((s) => [s.title, s.html]));

    const reference = datasetById.get(verb.id);
    if (!reference) {
      console.error('  ✕ verb missing from src/data/verbs.json');
      mismatches += 1;
      continue;
    }

    for (const [form, title] of Object.entries(SECTIONS)) {
      const sectionHtml = byTitle.get(title);
      if (!sectionHtml) {
        console.error(`  ✕ section "${title.trim()}" not found`);
        mismatches += 1;
        continue;
      }
      const rows = extractRows(sectionHtml);
      const expectedIds = form === 'imperative' ? P5 : P13;
      if (rows.length !== expectedIds.length) {
        console.error(`  ✕ ${title.trim()}: expected ${expectedIds.length} rows, got ${rows.length}`);
        mismatches += 1;
        continue;
      }
      const expected = form === 'imperative'
        ? expectedIds.map((p) => reference.conjugations.imperative[p].vocalized)
        : expectedIds.map((p) => reference.conjugations[form][p].vocalized);
      const line = expectedIds.map((p, i) => {
        const ok = rows[i] === expected[i];
        if (!ok) mismatches += 1;
        return `${p}: ${rows[i]}${ok ? '' : ` ≠ dataset ${expected[i]}`}`;
      }).join('  ');
      console.log(`  ${title.trim()}: ${line}`);
    }
  }

  console.log(`\nfetched ${fetched}/${verbs.length} pages · mismatches: ${mismatches}`);
  process.exit(mismatches === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
