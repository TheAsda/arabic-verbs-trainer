# FINAL-NOTES.md — ticket 23: final polish, RTL/responsive audit & release verification

Release-gate sweep of the complete integrated app at the tip of
`t3/arabic-verbs-trainer-v1` (all 12 implementation tickets merged). Branch:
`ticket/23-final-polish`. Every screen's code was read in full
(`src/screens/*`, `src/components/*`, `src/lib/*`, `src/store/*`, `src/App.tsx`,
`src/index.css`, `index.html`, `vite.config.ts`, `README.md`) and cross-checked
against spec §6, §Testing Decisions and `GLOSSARY.md`.

## Verification gates

All four pass on the final commit:

- `node scripts/validate-verbs.mjs` — PASS (30 verbs · 930 entries · 930/930
  joinMorphemes round-trip · 2 fusion entries · stems/shared-pools/NFC/seed OK)
- `npx tsc --noEmit` — PASS (no errors)
- `npm run build` — PASS (`vite build`, ~1.2 s, dist emitted)
- `npm install` — clean (only npm install-scripts notices for esbuild)

Additional throwaway verification (run via esbuild-bundled scripts from /tmp,
**not committed** — v1 ships no automated test suite per §Testing Decisions):

- Persistence resilience, 13/13 PASS: corrupted (non-JSON) `avt:prefs` /
  `avt:progress` → clean defaults; valid-version + hostile field values →
  field-by-field sanitization (valid fields kept); foreign `version: 2` →
  reset; unknown item keys and malformed `ItemProgress` entries dropped;
  throwing `localStorage` (private mode) → silent in-memory fallback, no
  crash; missing keys → defaults; no-`window` environment → defaults.
  Global/verb stats math verified (`1/930 · 67%`, `M/31 · Y%`,
  `Не изучался`).
- Drill engine end-to-end, 15/15 PASS: mistake-graduation flow verified
  in full (wrong answer / «Не знаю» / pre-submit peek → mistake pool →
  `Повторить ошибки (N)` session → clean answer graduates the item);
  first-outcome-wins for pre-submit peek + later submission; summary math
  (`8 / 10 — 80%`); `Завершить` abort (0 answered) vs summary (≥ 1);
  zero back-to-back same-verb pairs across 200 sampled 30-item sessions;
  `Доступно форм` = 930 with defaults and the imperative × subset
  intersections (5/3/2); `أَ + أْ → آ` fusion round-trip with badge note.

## Checks performed and results

### 1. Arabic rendering audit (spec §6, stories 23–28, 49)

- All 27 `dir="rtl"` Arabic containers carry `lang="ar"` and the `.ar` class
  (`unicode-bidi: isolate` + Noto Naskh Arabic) — grep over every `.tsx`.
- Type scale matches spec §6 exactly: `.ar-preview` 2rem → 2.5rem @ 640px /
  line-height 2.0 (live preview, reveal, typing feedback rows);
  `.ar-prompt` 1.75rem → 2rem / 1.9 (prompt citation + pronoun, table page
  header, overlay header); `.ar-tile` 1.5rem / 1.9 (picker tiles, typing
  input); `.ar-cell` 1.375rem / 1.9 (table cells, verb cards, review list);
  all with `padding-block: 0.25rem`.
- **No `overflow: hidden` (or clip) exists anywhere in `src/`** — the only
  scroll container is the peek overlay's `overflow-y-auto` (scrolling, not
  clipping); `table-fixed w-full` guarantees no horizontal overflow around
  Arabic cells.
- Fusion badge: amber `fusion` tokens (`#92400e` / `#fef3c7` / `#fcd34d`
  via `--color-fusion*`) in both the live preview and post-submit feedback;
  exact spec copy `Слияние хамз: أَ + أْ → آ`.
- Typing diff spans carry **color + background-color only** (no padding,
  margin, border-radius, display or unicode-bidi overrides) — cursive shaping
  preserved; legend colors match feedback tokens.
- **FIXED** (see below): three mixed RU/AR strings rendered Arabic fragments
  without bidi isolation.

### 2. Responsive audit (stories 16, 40, 45, 50)

- Picker breakpoint `640px`: CSS `sm:` utilities + JS `matchMedia('(min-width:
  640px)')` agree; mobile stacks `1. Приставка` → `2. Основа` →
  `3. Окончание` (DOM order under `grid-cols-1`), desktop flips to a
  `dir="rtl"` 3-column grid so Приставка sits on the right; RTL order hint
  rendered desktop-only.
- Sticky mobile bottom bar: live preview + Ответить / Не знаю / Завершить,
  `sticky bottom-0`, backdrop blur, `pb-[max(env(safe-area-inset-bottom),
  0.75rem)]`; `viewport-fit=cover` set on the meta viewport.
- Table breakpoint `768px`: `md:table` 4-column unified table vs
  `md:hidden` 3-tab 2-column table; both `table-fixed w-full` → zero
  horizontal scroll; `Единственное → Двойственное → Множественное` group
  divider rows in both variants; imperative non-2nd-person cells render `—`.
- Touch targets: every one of the 25 `<button>`/`<a>`/`<select>`/`<input>`
  controls verified individually at `min-h-11` (44px) or taller
  (`min-h-12` primary actions, `h-11 w-11` icon buttons, `min-w-11` tabs,
  `sm:min-h-13`-scale tiles noted in PickerTile ergonomics). No bare
  small controls.
- `tabular-nums` present on **all** counters: Drill Setup progress strip
  (`Освоено форм: X / 930 · Точность: Y%`) and `Доступно форм: N`, Verb
  Library cards (`M/31 · Y%` / `Не изучался`) and result counter, Conjugation
  Table header progress badge, Active Drill `N / M` counter, Session Summary
  score (`8 / 10 — 80%`).

### 3. Persistence & resilience audit (stories 42–47)

- All `localStorage` access funnels through `src/lib/safeStorage.ts`
  (try/catch + silent in-memory mirror); no direct access elsewhere.
  Corrupted/missing/throwing-storage paths verified by the simulation above.
- `Сбросить прогресс`: inline 2-step confirm (Да/Нет), rendered only when
  ≥ 1 answer exists, deletes **only** `avt:progress`; `avt:prefs`
  (filters, Input Mode, `Огласовки`) untouched.
- Prefs persist immediately on every change (`commit()` in `PrefsProvider`)
  and are reloaded field-by-field on start.
- Mistake-graduation flow verified end-to-end at the engine level (above).

### 4. Routing & deployment audit (stories 1–3, 38)

- `HashRouter` with `#/`, `#/verbs`, `#/verbs/:id` + wildcard → `Navigate
  to="/" replace`; «Тренировка» tab uses `end` so it only matches `#/`;
  «Глаголы» stays active on `#/verbs/:id`.
- `vite build` output is fully subpath-safe with `base: './'`: verified
  `dist/index.html` references `./assets/…` and `./icon.svg`; no absolute
  `"/assets/…"` strings in the built JS/CSS; favicon copied to `dist/icon.svg`
  via `publicDir: 'assets'`.
- Single-verb Drill launch contract order-safe from any route
  (`startPinnedDrill` parks the launch; `DrillScreen` consumes on mount).
- **README verified accurate**: dev/build/preview/type-check commands,
  dataset validation gate, fetch-reverso caveat, GitHub Pages
  (`base: './'` + hash routing) instructions all match the code.

### 5. Consistency pass (spec §6 palette; GLOSSARY copy)

- Palette: **zero** raw hex/rgb literals in `src/**` — every color goes
  through the ticket-11 tokens in `src/index.css` (`@theme`).
- All required Russian copy verified verbatim: `Тренировка`, `Глаголы`,
  `Конструктор`, `Клавиатура`, `Таблица спряжения`, `Повторить ошибки (N)`,
  `Завершить`, `Не знаю`, `Огласовки`, `Сбросить прогресс`, plus `Начать
  тренировку`, `Ещё раз`, `Настройки`, `Тренировать`, `Тренировать этот
  глагол`, `← Все глаголы`, `Ничего не найдено`, `Сбросить фильтр`,
  `Прошедшее/Настоящее/Повелительное`, `Корень`, `Порода`,
  `Приставка/Основа/Окончание`, `Все 13 / Основные (8) / Единственное число
  (5)`, `Все / 3 буквы / 4 буквы / исключения`.

## Fixes made (in this ticket)

1. **Bidi isolation for mixed RU/AR strings (story 49)** — the Orthographic
   Fusion badge (`Слияние хамз: أَ + أْ → آ`) in `PickerPreview` and
   `PickerFeedback`, and the Verb Library search hint (`«кتب» найдёт
   «كَتَبَ»`), rendered Arabic fragments as bare text inside LTR paragraphs —
   the last un-isolated Arabic render spots in the app. New
   `src/components/IsolatedArabicRuns.tsx` splits a mixed string on maximal
   Arabic runs and wraps each in `<span dir="rtl" lang="ar" className="ar">`
   (isolation + Naskh); neutral separators stay in the LTR flow, so the
   visual segment order is unchanged.
2. **Dead «Ещё раз» / mistakes relaunch** — a `mistakes`-kind launch whose
   pool emptied before sampling (e.g. «Ещё раз» clicked right after a fully
   clean «Повторить ошибки» session — every mistake had graduated) sampled
   0 items and silently did nothing. `DrillScreen.startDrill` now falls back
   to the regular filtered setup session and records the effective launch.
3. **Header notch overlap** — the sticky header sat under the iPhone notch in
   landscape/standalone mode (`viewport-fit=cover`); added
   `pt-[env(safe-area-inset-top)]` to the header shell (inner 56px row
   unchanged).
4. **Deleted file** — removed unused scaffold leftover
   `src/components/PlaceholderPage.tsx` (no references since tickets 18–22
   replaced the placeholders).

## Deviations

- None functional. The two extra verification harnesses (persistence
  resilience, drill engine end-to-end) were run from `/tmp` and deliberately
  **not committed**, honoring §Testing Decisions (no automated test suite in
  v1). Everything else was fixed in place with granular commits.

## Review decisions (post-merge two-axis review, branch `review-fixes`)

Two review findings were documented-not-refactored — accepted for v1 with
rationale (regression risk outweighs the value of a restructure this late):

1. **Picker morpheme string-triple kept** — `PickerSelection` /
   `ResolvedPickerSelection` stay positional `{ prefix, stem, suffix }`
   strings keyed implicitly by `PickerSlotKey`, not a slot-keyed record with
   generic accessors. The shape mirrors the engine's `[prefix, stem, suffix]`
   tuple results (`PickerAttemptResult.slotResults`) and `joinMorphemes`'s
   three-argument signature; every consumer (ActiveDrill,
   MorphologicalPicker, pickerModel) already agrees on the order, and the
   story-23 tatweel work deliberately kept the shape untouched — changing it
   would ripple through validation, preview and feedback for no behavioral
   gain in v1.

2. **ActiveDrill.tsx kept as one file** (~600 lines) — the active-drill view
   owns attempt state, the Enter wiring, the peek overlay, and mobile/desktop
   branching that share state; splitting it would require threading ~10 props
   or new context boundaries through freshly-cut seams. The screen is stable,
   tsc-clean, and manually verified; a split is a v2 refactor, not a review
   fix. (Its only coupling outward — `pinnedVerb`/`onUnpin`, story 38 — went
   through two explicit props on the existing interface.)
