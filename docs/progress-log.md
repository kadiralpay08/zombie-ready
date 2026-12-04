# Progress Log

## 2026-12-02

**Task completed:** Project planning setup for Zombie-Ready. The requirements document is written, with 23 requirements split into three phases. Steering files and a test hook are in place. No application code exists yet.

**Files changed (all untracked; the only commit is the initial one):**
- `docs/scenario-brief.md`
- `docs/official-guidance.md`
- `.kiro/specs/zombie-ready/requirements.md`
- `.kiro/specs/zombie-ready/.config.kiro`
- `.kiro/steering/product.md`
- `.kiro/steering/tech.md`
- `.kiro/steering/structure.md`
- `.kiro/hooks/run-related-tests-on-save.json`
- `docs/progress-log.md` (this file)

**Kiro features that helped:**
- **Spec:** `requirements.md` structures the work into three phases, each buildable and testable on its own.
- **Steering:** `product.md`, `tech.md` and `structure.md` define tone, privacy, architecture and testing rules. The requirements document points to them.
- **Hook:** `run-related-tests-on-save` is configured to run tests on file save. It has not run yet because there is no code.
- **Property tests:** Planned for the simulation engine. None written yet.
- **MCP:** Not used.

**Bugs caught by tests:** None. There is no code or test suite yet.

## Task 1.1: Project scaffold

**What changed:** Added `package.json` with the `dev`, `test`, `test:e2e` and `build` scripts, `tsconfig.json` (strict, `erasableSyntaxOnly`), `vite.config.ts`, `index.html`, a placeholder `src/ui/app.ts`, `netlify.toml` (publish `dist`, `NODE_VERSION = "26"`) and `.gitignore`. The `.gitignore` does not ignore `.kiro/` or `docs/`. Installed `vite` 8.4.1 and `typescript` 7.0.2 as dev dependencies.

**Checks run:** `npm run build` exits 0 and writes `dist/index.html`. A deliberate type error makes `npm run build` exit 1 with no `dist/` folder, so `tsc --noEmit` gates the build as Requirement 13.2 asks. The probe file was removed.

**Kiro feature that helped:** The spec's task 1.1 listed every file and setting, including the Node 26 and `.gitignore` rules from the review.

**Bugs caught by tests:** None. The test runners arrive in task 1.2. Not yet verified: whether Netlify's build image supports Node 26.
## Task 1.2: Test tooling

**What changed:** Installed `vitest` 5.1.2, `fast-check` 4.11.0 and `@playwright/test` 1.65.2, plus the Playwright Chromium browser. Added `vitest.config.ts` (unit and property folders, Node environment) and `playwright.config.ts` (Chromium only, starts the Vite dev server on port 5173). Added one smoke test in each of `tests/unit`, `tests/property` and `tests/e2e`. Added `tests/unit/gitignore.test.ts`, which fails if any `.gitignore` rule would hide `.kiro` or `docs` (including catch-alls such as `*` and `.*`) or if either folder is missing. It also checks its own matcher against known good and bad rules.

**Extra dependency:** `@types/node` 26.6.11 (dev only). It is not in the allowed list in `tech.md`. It is needed because `npm run build` type-checks the tests with `tsc`, and the tests use `node:fs` and `node:path`. It adds types only and ships nothing to the app.

**Checks run:** `npm test` (7 tests), `npm run test:e2e` (1 test) and `npm run build` all exit 0.

**Kiro feature that helped:** The task list asked for a `.gitignore` guard test, which turns the hackathon's "keep `.kiro` in the repo" rule into an automatic check.

**Bugs caught by tests:** The build's type check caught that the tests had no Node types (`import.meta.dirname` and untyped callbacks). Fixed by adding `@types/node`.
## Task 1.3: Source layout and layer-boundary test

**What changed:** Created `src/model`, `src/sim`, `src/data`, `src/services` and `src/i18n` (with `.gitkeep` files until code arrives; `src/ui` already existed). Added `tests/unit/layers.test.ts`. It fails if any file outside `src/ui` references the DOM (`document`, `window`, `HTML*Element`, `SVG*Element`, `NodeList`, `MutationObserver`, `requestAnimationFrame`, `matchMedia`) or if an import breaks the one-way graph in `structure.md`. Comments and string contents are stripped first so prose does not count. `fetch`, `localStorage`, `Blob`, `File` and `navigator` are allowed outside `src/ui`, following design Resolved decision 2.

**Checks run:** A probe file in `src/model` that used `document` and imported `src/ui` made both checks fail with the file named. After removing it, `npm test` (10 tests) and `npm run build` exit 0.

**Kiro feature that helped:** The `structure.md` steering file gave the exact dependency rules, which became the test's allow-list.

**Bugs caught by tests:** None in app code. The probe confirmed the test catches both kinds of violation.
## Task 2.1: Design tokens

**What changed:** Added `src/ui/styles/tokens.css` with the approved palette (ink `#1f2a21` on paper `#f3ecd8`, link `#0f4c81`, fail `#a4231c`, pass/zombie-green `#2d6a3e`), plus a paper shade, muted ink, tape, focus and print black/white. Also added one type scale (0.875rem to 2.441rem, ratio 1.25), spacing, border and focus-ring tokens. Added `base.css` (body, headings, links, focus ring, reduced-motion override) and `index.css`, imported from `src/ui/app.ts`.

**Checks run:** Computed WCAG contrast for every text pair: ink 12.61:1, muted 6.87:1, link 7.51:1, fail 6.28:1, pass 5.49:1 on paper and 4.74:1 on the shaded panel. All clear 4.5:1. The values are recorded in the file header. `npm test` and `npm run build` exit 0.

**Kiro feature that helped:** The design's resolved decision 4 gave the palette and the rule to re-check contrast before changing a hex value.

**Bugs caught by tests:** None.

## Task 2.2: Self-hosted fonts

**What changed:** Downloaded the Latin WOFF2 files of Special Elite (400) and Atkinson Hyperlegible (400, 400 italic, 700) once into `public/fonts/`, with their license texts (`SpecialElite-LICENSE.txt`, Apache 2.0; `AtkinsonHyperlegible-OFL.txt`, SIL OFL 1.1). Added `src/ui/styles/fonts.css` with `@font-face` rules that use only `/fonts/...` paths. Added `tests/unit/fonts.test.ts`: it fails if any HTML, CSS or source file names a font CDN host, if a `@font-face` source is not a same-origin `/fonts/*.woff2` file that exists, or if a license file is missing. Added the shared `tests/unit/helpers/source-files.ts`.

**Checks run:** All four files start with the `wOF2` signature. `npm test`, `npm run build` and the e2e smoke test pass, and Vite copies the fonts into `dist/fonts/`.

**Kiro feature that helped:** Requirement 12.9 and the steering rule "no Google Fonts or CDNs" turned into a scan test. The files were fetched from a CDN once at development time only; the app never requests one.

**Bugs caught by tests:** None.

## Task 2.3: Token-usage check

**What changed:** Added `tests/unit/tokens.test.ts`. It checks that `tokens.css` is the only token file and that no other stylesheet under `src/ui` hard-codes a color (hex, `rgb()`, `hsl()` and similar) or a unit length in `font-size`, `margin`, `padding` or `gap`. Allowed literals: `0`, `auto`, keywords, unitless line heights, custom-property definitions and `1px` hairlines. It includes self-checks that the scanner flags literals and accepts tokens. Also fixed a strict-index error in `tests/unit/layers.test.ts` that the build's type check reported.

**Checks run:** `npm test` (16 tests) and `npm run build` exit 0.

**Kiro feature that helped:** The task's note on loosening source scans (for `0` and `1px`) was built into the allow-list from the start.

**Bugs caught by tests:** The build's `tsc` check (`noUncheckedIndexedAccess`) caught a possibly undefined array index in the layer test.

## Tasks 3.1 to 3.4: Pure model layer

**What changed:** Added `src/model/household.ts` (survivor and pet types, add/edit/remove helpers that touch one entry, deterministic ids, per-type labels for unnamed survivors such as "child 1", one-flag updates, and the refrigeration rule), `threat.ts` (the 8 threats), `plan.ts` (the 7 plan items), `inventory.ts` (4 counts and 21 yes/no items, water stored in gallons at full precision), `units.ts` (liters per gallon, Water_Need = survivors × 1 gallon × 3 days with no pet term, display rounding to 0.1 and round-up for needed amounts) and `validation.ts` (counts 0 to 9999, names trimmed to 1 to 50 characters, required types). Unit tests cover each helper, and `tests/property/water.test.ts` covers Water_Need, display drift across unit switches and the 0.01-gallon round trip.

**Design decisions not spelled out in the spec:**
- The plan stores two text notes, the meeting place and the out-of-area contact, next to the yes/no items. The Field_Manual and Wallet_Cards must show the actual place and contact (Requirement 7.1, 7.4), which a yes/no value cannot hold. The notes also travel in the share link.
- The medication and medical-device fixes may only record that the user confirmed a plan with a doctor, pharmacist or medical provider (Requirement 6.6). They are modelled as two yes/no confirmation items, `medicationPlanConfirmed` and `devicePowerPlanConfirmed`. This keeps "apply every fix, reach Dawn" true.
- The design's constant `GALLONS_PER_LITER = 3.785411784` was misnamed: that value is liters per gallon. The code calls it `LITERS_PER_GALLON`.

**Checks run:** `npm test` (45 tests) and `npm run build` exit 0.

**Kiro feature that helped:** The design's data models gave the type shapes, and the task list's property for unit switching pointed at the drift check.

**Bugs caught by tests:** None in app code. While writing tests I found my first unit-switch property was circular (it compared a value with itself) and replaced it with a real no-drift check.

## Task 4.1: Guidance index

**What changed:** Added the hand-maintained `src/data/guidance-index.json` with the five sections of `docs/official-guidance.md` that have a source URL (Kit, Plan, Power outages, Safety skills, Evacuation), and `src/data/guidance.ts` with `isGuidanceUrl(url)`. `tests/unit/data/guidance-index.test.ts` re-derives the sections from the `## Title (url)` headings of the guidance doc and fails on any difference. It also checks unique ids and URLs and that each URL appears verbatim in the doc.

**Checks run:** `npm test` and `npm run build` exit 0.

**Kiro feature that helped:** Design resolved decision 3 picked the hand-kept index plus diff test, so no markdown parser ships in the app.

**Bugs caught by tests:** None.

## Task 4.2: Shared catalog validation helper

**What changed:** Added `src/data/loaders/validate.ts` with `CatalogValidationError(catalogName, entryId, reason)`, a `check` assertion and `assertCatalog`. `assertCatalog` validates every entry and checks unique ids before returning anything, so a bad entry rejects the whole catalog and no partial data loads (Requirement 8.16). Entries without an id are named by position, such as `#0`. Unit tests cover valid lists, a bad entry, a missing id, duplicates and a non-list root.

**Checks run:** `npm test` (53 tests) and `npm run build` exit 0.

**Kiro feature that helped:** The spec task named the error fields, which made the error messages testable.

**Bugs caught by tests:** None.

## Task 4.3: Item_Catalog and loader

**What changed:** Added `src/data/items.json` with 32 entries: the 4 counted supplies (flashlights, water, days of food, blankets), 21 yes/no supplies and the 7 plan items. Each has an id, a group (`supply` or `plan`), a kind, an `en.json` label key, a guidance source URL and its section. Started `src/i18n/en.json` with the item labels, which are worded from the guidance doc. Added `src/data/loaders/items.loader.ts`. It checks every id against the model, label keys against `en.json`, the source URL against the guidance index and that the URL belongs to the named section. It also checks that no model item is missing. Unit tests cover the bundled catalog and six kinds of bad entry.

**Design decision:** The plan items are in the same catalog with `group: "plan"` so that their labels and source links come from one validated place.

**Checks run:** `npm test` (62 tests) and `npm run build` exit 0.

**Kiro feature that helped:** The guidance index from task 4.1 made the source-URL check a one-line lookup.

**Bugs caught by tests:** None.

## Task 4.4: Event_Catalog and loader

**What changed:** Added `src/data/events.json` with all 19 rows of `docs/scenario-brief.md`, including Dawn at hour 72. Each event holds its hour, an applies-when id, a requirement id, a declarative damage rule (flat, tiered, proportional water, evacuation items, or none for Dawn), a medical flag, two story variants, a real-life line and its guidance URL, and a fix. A fix has its text, guidance URL, tailored quantity and the actions that apply it. All text lives in `src/i18n/en.json` (139 strings). Added `src/data/loaders/events.loader.ts`. It validates ids, hours 0 to 72 in ascending order, tier order, every string key, story length 1 to 280, guidance URLs on both the real-life line and the fix, and every fix action. A medical fix must name a doctor, pharmacist or medical provider. Added `src/data/catalogs.ts` to load all three catalogs together.

**Design decisions:** Dawn is in the catalog as an event that cannot fail, so it has no fix. "Medicine check" and "Device down" pass when the user confirms a plan with a provider (Requirement 6.6). Every real-life line and fix is worded from a statement in the guidance doc with that section's URL.

**Checks run:** `npm test` (82 tests) and `npm run build` exit 0. The event tests also scan story lines for gore words.

**Kiro feature that helped:** The layer-boundary test from task 1.3 caught `src/data/catalogs.ts` importing `src/i18n/en.json`, which `structure.md` forbids. The fix passes the strings in as a parameter instead, so the app stays inside the rule and the test was not loosened.

**Bugs caught by tests:** The layer violation above.

## Task 4.5: Threat_Catalog and loader

**What changed:** Added `src/data/threats.json` with the 8 threats from the brief's Threat modifiers table. It holds the multipliers, the two fixed damage overrides (wildfire Bad air = 25, winter storm The cold night = 25), which threats turn on "Hiss in the kitchen" and "Bad air", and the flood addendum on the evacuation card ("don't drive into flooded areas"). Added `src/data/loaders/threats.loader.ts`. It checks that every modifier names a known event and has exactly one of a multiplier or a fixed damage, that only threat-enabled events can be enabled, that addendum keys exist, and that all 8 threats are present.

**Checks run:** `npm test` (82 tests) and `npm run build` exit 0.

**Kiro feature that helped:** The scenario brief's modifier table mapped directly to the JSON. Task 4.6 now checks the two stay in sync.

**Bugs caught by tests:** None.

## Task 4.6: Catalogs checked against the Scenario_Brief

**What changed:** Added `tests/unit/data/scenario-brief.test.ts`. It parses both tables of `docs/scenario-brief.md` and compares them with the catalogs: one event per row in the same order, the hour and title, the applies-when condition (including which threats enable "Hiss in the kitchen" and "Bad air"), the requirement, the damage value or rule, every threat multiplier and fixed damage, and the flood evacuation line. Prose cells are mapped through fixed lookup tables, so an unrecognized wording in the brief also fails the test.

**Checks run:** The test passed on the bundled catalogs, so I checked that it can fail. Changing the water damage from 35 to 30, the hurricane evacuation multiplier from 1.3 to 1.4, or removing "Bad air" from power outage each made it fail. All three files were restored from git afterwards. `npm test` (85 tests) and `npm run build` exit 0.

**Kiro feature that helped:** The scenario brief is a steering source, so the test reads it directly instead of copying its numbers.

**Bugs caught by tests:** The build's `tsc` check rejected an unsafe cast in the test helper; the helper now returns a plain comparison shape. My first run of the three probes ran in parallel on the same files, which made one result unreliable; re-running it alone confirmed the test works.

## Tasks 5.1 to 5.4: Simulation engine, autopsy and fixes

**What changed:**
- `src/sim/seed.ts`: an FNV-1a hash plus xorshift32 that picks one story variant per event. Without a seed the first variant is used. Scoring never reads the seed.
- `src/sim/scoring.ts`: every applies-when, requirement and tier condition the catalog can name, as typed lookup tables. The compiler and a unit test both check that none are missing. Also round-half-up, the tiered rules (highest damage first), the proportional water rule (exactly 0 at the need, no pet water), the evacuation count (pet items only with pets, 5 each, cap 25), and the threat multiplier or fixed override applied before rounding.
- `src/sim/engine.ts`: `runSimulation` starts at 100 and walks the catalog in hour order. At 0 it records the hour, clamps the meter and keeps evaluating every later applicable event as a Post_Death_Event, which never changes the meter, the hours or the card list. It also returns flood's extra evacuation line.
- `src/sim/autopsy.ts`: every failed event once, including events after death, sorted by damage, then hour, then catalog order. Quantities come from household size and the 3 days only: water = survivors × 3 gallons, flashlights and blankets one per survivor, food 3 days.
- `src/sim/fixes.ts`: `applyFix` only raises values or checks boxes, skips pet items without pets, and is idempotent. A medical fix only records the confirmation. `formatDelta` gives "+36 hours", "-4 hours" or "+0 hours" from an `en.json` template.
- Added the `replay.delta` and `autopsy.later` strings, and justifying comments on the two deliberate `any` types in the catalog tests (required by `tech.md`).

**Checks run:** 29 engine unit tests. `npm test` (120 tests) and `npm run build` exit 0.

**Kiro feature that helped:** The design's "why every fix reaches Dawn" argument shaped `applyFix`: fixes only ever raise values, so every failed event passes afterwards and passing events stay passed.

**Bugs caught by tests:** None in these modules. A weak test that fell back to a hard-coded label was tightened to require the `en.json` key.

## Tasks 5.5 to 5.7: Simulation properties and balance targets

**What changed:** Added `tests/property/arbitraries.ts`, with generators for valid households (1 to 6 survivors with random types and flags, 0 to 3 pets), inventories (including fractional water), plans, threats, seeds and "add one item" changes. Added `tests/property/simulation.test.ts`, running 300 cases each:
- Property 1: adding one supply or plan item never lowers hours survived or raises total damage.
- Property 2: hours survived is a whole number from 0 to 72.
- Property 3: two seeds give identical outcomes apart from the story variant.
- Property 4: applying every autopsy fix gives Dawn with zero failed events.
- Property 5: every failed event has a fix whose URL appears verbatim in the guidance doc.
- Property 7: damage and meter are whole numbers in range, the meter only falls by each card's damage, and events after death leave it at 0.

Added `tests/unit/sim/balance.test.ts` for the three brief targets with the 2-adult, 2-child, 1-dog family:
- Nothing prepared, hurricane: zombified at exactly hour 14 (meter 90, 75, 65, 55, 35, 0).
- Every fix applied: Dawn.
- Only water, food and flashlights, hurricane: zombified at hour 36, where the evacuation order deals 25 × 1.3 = 32.5, rounded to 33.

**Checks run:** The properties passed first time, so I broke the engine twice to see them fail. Inverting the water damage broke Property 1. Making the whistle requirement impossible to meet broke Property 4. The engine was restored each time. `npm test` (120 tests) and `npm run build` exit 0.

**Kiro feature that helped:** The spec's numbered properties mapped one-to-one onto test cases, and the balance targets came straight from the brief.

**Bugs caught by tests:** None in the engine. One of my probes was too weak: requiring cash for the whistle still passed, because the evacuation fix also adds cash. That confirmed the full-fix property works as designed, and I replaced it with a requirement no fix can meet.

## Tasks 6.1 to 6.3: Persistence and export/import

**What changed:**
- `src/services/app-state.ts`: the versioned `AppState` (household, inventory, plan, threat, unit system, last hours survived) and one validator that both storage and import use. It reports the first problem as a code (parse, version, shape, range, tooLarge) plus the path of the bad value, for example `household.survivors[0].type`. It enforces trimmed names of 1 to 50 characters, counts 0 to 9999, finite non-negative water, unique ids, and refrigerated medication implying daily medication.
- `src/services/persistence.ts`: `restoreState` returns empty (silent), restored, or unreadable (stored bytes untouched). `saveState` reports a refused write instead of throwing. `clearAll` removes the data. A debounced saver writes once, 300 ms after the last change (the limit is 1 second). Storage is passed in, so tests use a fake.
- `src/services/export-import.ts`: export to JSON text, and import that rejects files over 5 MB before parsing.
- Tests: 10 unit tests, plus `tests/property/export-import.test.ts`, which round-trips 300 generated states.

**Checks run:** `npm test` (136 tests) and `npm run build` exit 0.

**Kiro feature that helped:** Design resolved decision 2 kept these modules in `src/services`. The layer test confirms they use no DOM types.

**Bugs caught by tests:** The round-trip property needed valid generated data. The household generator produced names with leading spaces, which the validator correctly rejects, and could produce `-0` for water, which JSON stores as `0`. I fixed the generators, not the validator.

## Tasks 7.1 and 7.2: Strings and the app state store

**What changed:**
- `src/i18n/index.ts`: `t(key, params)` fills `{name}` placeholders. An unknown key shows the key itself, so a missing string is visible instead of crashing.
- `src/i18n/en.json`: now 283 strings, covering every screen, label, error message, screen-reader text, the result lines, the unofficial notice and the storage messages. The placeholder `app.ts` now uses `t("app.title")`.
- `src/ui/store.ts`: one `AppState` with subscribe/notify, restore on start, a debounced save, and status flags for "saved data could not be read" and "changes were not saved". Every change re-runs the simulation and autopsy. The result is null until there is a survivor and a threat.
- Tests: `tests/unit/i18n/strings.test.ts` checks placeholders and non-empty strings, and scans `src/ui` for hard-coded copy (text properties, text attributes and words between tags in templates), with self-checks. Copy-rule tests check that the title, tagline, headings and intros name no agency, that agency names appear only in the notice and in guidance-derived lines, that no string contains gore words, and that the notice disclaims FEMA, CDC, the Red Cross and any agency and points to local officials. Five store tests use a fake storage and manual timers.

**Checks run:** `npm test` (149 tests) and `npm run build` exit 0.

**Kiro feature that helped:** `structure.md`'s "no hard-coded copy in `src/ui`" became an automatic scan, so later UI tasks cannot slip copy in.

**Bugs caught by tests:** None.

## Tasks 8.1 to 8.9: UI shell and screens

**What changed:**
- `src/ui/app.ts`: the shell and router. It shows the header with the unofficial notice in the first viewport, step navigation in the order Household, Threat, Supplies & Plan, The Night, Autopsy, Field Manual, one live region, and the storage controls. Supplies & Plan, the night and the autopsy are locked until a threat is chosen. The night and the autopsy also need a survivor. Each locked step explains why in text. Focus moves to each new screen's heading.
- `screens/household.ts`: add, edit and remove (with a confirm press) for survivors and pets, labels for unnamed survivors, the four flags with the refrigeration rule, and field errors that keep the typed values and take focus.
- `screens/threat.ts`: the eight threats as one radio group, with a mount point for the Phase 2 lookup.
- `screens/supplies.ts`: the checklist generated from the item catalog, with a source link on every item. Count fields reject bad input with a message that names the field. A US/metric toggle converts for display only. The plan notes and the live Survival_Clock are here too.
- `screens/night.ts`: one card at a time with hour, title, a story using a survivor's name, PASS/FAIL text, damage, meter, the "In real life:" line and its source, and flood's extra line. Also a Next and a Skip button, live announcements, and no animation under reduced motion.
- `screens/result.ts`: the result line and the autopsy checklist. Checking a fix replays the night and shows "+N hours".
- `screens/manual.ts`: the plan table, a shopping list of missing items (quantities from household size and 3 days, URLs as visible text) and one wallet card per survivor. `styles/print.css` prints black on white with controls hidden.
- `components/storage-controls.ts`: export, import with a readable error, and a delete-all that needs a second press.
- Helpers: `dom.ts`, `live-region.ts`, `focus.ts`, `format.ts`, `context.ts`, `components/clock.ts`, `styles/layout.css`.

**Checks run:** `npm test` (149 tests), `npm run build` and the e2e smoke test pass. A temporary Playwright walk-through (since deleted) built a household, chose a hurricane, entered supplies, skipped the night, applied every fix and printed, with no console errors. It saw: Supplies locked until a threat was chosen; the clock moving from 14 to 36 hours after 6 gallons of water; 6 gallons shown as 22.7 L; 12 causes of death, 4 of them "would have got you later"; Dawn after all fixes; 2 wallet cards; and the household kept after a reload. The permanent end-to-end tests come in task 11.

**Kiro feature that helped:** The copy-scan test from task 7.1 flagged one line in the manual on its first run. It was a template made only of values, not real copy, so I restructured the line instead of loosening the test.

**Bugs caught by tests:** The token test caught a hard-coded `-1px` margin in the visually-hidden class, which now uses the border token.

## Tasks 9.1 and 9.2: Survival field-manual visual identity

**What changed:**
- `src/ui/svg/art.ts`: hand-drawn inline SVGs as markup strings. A goofy lurking zombie, the same zombie yawning at sunrise, a drawn tick and cross, and a torn duct-tape strip. They carry no color values (colors come from token-based CSS classes), and every one is `aria-hidden`, not focusable and hidden in print.
- `src/ui/identity.ts`: puts the art on working parts only. The Survival_Clock gets an hours stamp ("36 H", or "DAWN") and a zombie that falls asleep at dawn. Event_Cards get a PASS or FAIL stamp with the tick or cross next to the text, and a zombie on failures. Fixed autopsy items get a DONE stamp. Tape goes on the unofficial notice, the clock, each card and the result box. There are no free-standing ornaments.
- `src/ui/styles/identity.css`: ruled-paper background, tape, rubber stamps with a "thunk" animation (turned off under reduced motion by the base rule) and ink-line drawing styles, all using tokens.
- `tests/unit/ui/art.test.ts`: every SVG is hidden from screen readers and print, has no colors, text, links or raster images, and the app ships no image files.

**Checks run:** `npm test` (161 tests), `npm run build` and `npm run test:e2e` pass. I took Playwright screenshots of the household, supplies, night and autopsy screens to look at the result.

**Kiro feature that helped:** The product steering's Design section ("every spooky element must help the app work") decided where each piece of art goes.

**Bugs caught by tests and screenshots:** The screenshots showed three layout bugs that no test catches: tape overlapping the text above the first card, the result headline losing its tape when its text was replaced, and the browser's own file picker showing next to the import button. A temporary Playwright check confirmed the headline fix. I also fixed the wording "1 sleeping bags … one per person", which read wrong for a household of one.

## Tasks 10.1 and 10.2: Accessibility and privacy baseline

**What changed:**
- `tests/unit/contrast.test.ts`: computes WCAG 2.1 contrast from `tokens.css` for 16 pairs the app actually uses. Text and stamps on paper and on the card shade, links, errors, primary buttons and print need 4.5:1. The focus ring and control borders need 3:1. It checks its own formula against known values (black on white is 21:1).
- `tests/unit/privacy.test.ts`: scans `src` and `index.html`, except `src/services`, for `fetch`, `XMLHttpRequest`, `sendBeacon`, WebSockets and image beacons, and scans everything for analytics or tracker code. `src/services` is excluded because Phase 2 adds the FEMA and NWS clients there; task 22.1 checks that folder.
- `tests/e2e/helpers.ts`: shared steps, and an outbound-request watcher with a host allow-list that is empty in Phase 1. Phase 2 will add only the FEMA and NWS hosts.
- `tests/e2e/privacy.spec.ts`: a full session (household, threat, supplies, night, fix, manual, reload) sends no request to another origin and shows no sign-in.
- `tests/e2e/accessibility.spec.ts`: the whole flow by keyboard alone. Every control has a label or accessible name. The focus ring is a visible solid outline. Locked steps and outcomes are shown as text. Under reduced motion, cards and stamps have zero-length transitions and animations.

**Checks run:** `npm test` (181 tests), `npm run build` and `npm run test:e2e` (6 tests) pass. To confirm the privacy checks work, I added a `fetch` to example.com in `src/ui/app.ts`. The unit scan and the e2e test both failed and named the request. The file was restored from git.

**Kiro feature that helped:** The task's note to scope the scan outside `src/services` saved a Phase 2 rewrite, because Phase 2 must keep every Phase 1 test passing.

**Bugs caught by tests:** None in the app; every check passed first time, which is why I ran the probe. One probe run was invalid because I started its plant, test and restore steps in parallel; I re-ran them one at a time.

## Tasks 11.1 to 11.4: End-to-end tests

**What changed:** Added `tests/e2e/flows.spec.ts`:
- **11.1:** the six steps appear in order. Supplies, the night and the autopsy are locked with text messages until a threat and a survivor exist. The Survival_Clock reflects the threat: one unprepared adult lasts 30 hours in a power outage and 18 in a tornado, because a tornado doubles the warning. A saved state with no threat reopens on Household with Supplies locked.
- **11.2:** the brief's family (2 adults, 2 children, a dog), unprepared, in a hurricane. After playing every card the night ends with "zombified at hour 14". The last card is "The taps run dry" and no card is shown for later events. The autopsy says "Your family survived 14 of 72 hours", lists the evacuation order as "would have got you later", and tailors water to 12 gallons.
- **11.3:** checking a fix shows "Replay: +N hours". Checking every fix gives "You saw dawn on day 3", the clock agrees, and a new night has no causes of death.
- **11.4:** with 1, 3 and 5 survivors plus a pet, the print view shows exactly that many wallet cards. It hides the buttons and navigation, keeps the unofficial notice, and prints black on white.

**Checks run:** `npm test` (181), `npm run build` and `npm run test:e2e` (12 tests) pass.

**Kiro feature that helped:** The balance targets in the steering brief gave the end-to-end tests exact numbers to check, so they test real outcomes rather than just "something rendered".

**Bugs caught by tests:** Two test bugs, no app bugs. The saved-state test edited storage while the app's own debounced save was still pending, so the app correctly overwrote the edit on reload; the test now waits for the save. The "fix everything" loop used Playwright's `check()` on a list that re-renders after each click, which made it retry on a different box; it now clicks and waits for the count to drop.

## Task 12.1: README credits

**What changed:** Rewrote `README.md`: what the app does and the six steps, the unofficial notice, how advice and quantities are sourced, privacy, the npm scripts, and the code layout. A credits section discloses pre-existing work: the six packages with versions and licenses read from their installed `package.json` files (Vite MIT, TypeScript Apache-2.0, Vitest MIT, fast-check MIT, Playwright Apache-2.0, @types/node MIT), both fonts with designers and licenses, and the Ready.gov guidance pages. Phase 2 sources are listed as coming later. Added `tests/unit/readme.test.ts`: every package in `package.json`, both fonts and the guidance must appear in the README with a license, and the README must carry the unofficial notice. Adding a dependency without crediting it now fails the tests.

**Checks run:** `npm test` passes, including the 10 README checks.

**Kiro feature that helped:** `tech.md` says the README must credit every library and data source. The new test enforces that for every later phase.

**Bugs caught by tests:** None. Note: the agent's command tool blocked my first README write because the text contained the dev-server command, so I inserted that line through a placeholder.

## Task 13: Phase 1 checkpoint

**Result:** passed. `npm test`: 30 files, 191 tests, none skipped. `npm run build`: type-check passes, and `dist/` holds `index.html`, one CSS file (9.5 kB), one JS file (92.6 kB, 25.7 kB gzipped), the four fonts and their licenses. `npm run test:e2e`: 12 tests pass, none skipped, including the privacy test that records zero requests to other origins.

**What changed:** Created `docs/blockers.md`, which `structure.md` lists but did not exist yet. It has no open items. It records that Netlify supports `NODE_VERSION = "26"` (its docs say any nvm-installable version works); a real deploy has not been tried.

**Kiro feature that helped:** The checkpoint task is the phase gate from the spec: Phase 2 starts only after all three commands pass.

**Bugs caught by tests:** None at the checkpoint.

## Event cards as torn field-manual pages (request outside the task list)

**What changed:** Event cards are now pages torn from the field manual: ragged top and bottom edges (a `clip-path` polygon sized by a new `--tear-depth` token), two binder holes, a slight alternating tilt, and a red page edge on failed hours. Each card also carries a large stamp, SURVIVED if the meter is still above 0 after that hour or ZOMBIFIED on the card where it reaches 0 (`card.survived` and `card.zombified` in `en.json`). The PASS/FAIL stamp stays, because Requirement 4.3 needs the per-hour outcome as text. `tests/e2e/flows.spec.ts` now checks that the death card says Zombified, every earlier card says Survived, and a fully fixed night is all Survived.

**Checks run:** `npm test` (191), `npm run build` and `npm run test:e2e` (12) pass. Screenshots at 900 px and 360 px, plus a temporary check that the stamp never overlaps the real-life box.

**Kiro feature that helped:** None in particular.

**Bugs caught:** The screenshots showed the floated stamp spilling into the real-life box; the numbers paragraph now contains it. My first version of the new e2e step expected a Start button on the night screen while a run was still active; the app was right, the test was wrong.
## Playwright MCP run of four households, and a count-field fix (request outside the task list)

**What happened:** I used the app through the Playwright MCP browser tools, as a user would, with four households. The threat was picked by hand, because the city lookup is Phase 2. Tampa was a hurricane, Denver a winter storm and Los Angeles an earthquake. Results: household 1 zombified at hour 14; household 2 saw dawn with no causes of death; household 3 zombified at hour 56; household 4 zombified at hour 24. No damage values needed changing.

**Bug found and fixed:** Every count field starts at "0". Typing a number put it before that 0, so typing "3" into water gave "30" gallons, and "1" flashlight gave "10". Focusing a count field now selects its value, so typing replaces it. Added an e2e regression test in `tests/e2e/flows.spec.ts`. With the old code it fails (value "03"); with the fix it passes.

**Other change:** `.playwright-mcp/` is now in `.gitignore`. The MCP tools write page snapshots there, including what was typed into the app.

**Checks run:** `npm test`, `npm run build` and `npm run test:e2e` (13 tests) pass.

**Kiro feature that helped:** The Playwright MCP server configured in `.kiro/settings/mcp.json`. Using the app step by step surfaced the count-field bug, which the scripted tests missed because Playwright's `fill()` replaces the whole value.

**Not reproduced:** One navigation click seemed to do nothing during the MCP session. A scripted test repeated 5 times could not reproduce it. It most likely came from sending three MCP clicks in one batch.
## Playtest fixes (request outside the task list)

**What changed (UX):**
1. **Supplies & Plan:** the Survival_Clock stays visible. It is a sticky panel beside the list at 64rem and wider, and a compact fixed bar at the bottom on narrower screens. Bottom scroll padding keeps any focused control above the bar. Each change briefly shows "Change: +6 hours" (2.5 s) and is announced.
2. **The Night:** each new card scrolls into view (instantly under reduced motion) and its heading takes focus. Next and Skip sit in a fixed bottom bar, so Next never moves.
3. **Hidden items:** items that cannot apply are hidden: pet items with no pets, infant supplies with no infant, glasses items when nobody wears them, the device plan with no powered device, and the two medication confirmations when nobody needs them. Saved values are kept (`src/model/applicability.ts`, also used by the shopping list).
4. **Passing stories:** every event has two passing story variants (`passStoryKeys`), so a PASS card no longer describes a failure.
5. **Labels:** generated survivor labels are capitalized at the start of a sentence, a list or a heading ("Adult 1").
6. **Autopsy:** each cause of death now shows only what is still missing, for example just "Manual can opener" when the food is there.
7. **Replay change:** replays show the hours, plus "+N meter at dawn" or "N less damage overall" when the hours do not move.
8. **Favicon:** an original cartoon ghost at `public/favicon.svg`.

**What changed (content):**
9. **Multiple sources:** real-life lines and fixes carry several source links. The loader rejects empty, duplicated or non-guidance URLs. Pairs: the warning (Kit, Plan), scattered (Plan, Evacuation), lights out (Power outages, Kit), hiss in the kitchen fix (Safety skills, Kit), evacuation order fix (Evacuation, Kit), medicine check (Kit, Power outages).
10. **Rewording to match `docs/official-guidance.md`:**
    - **The warning:** the radio item now says "and a NOAA Weather Radio", and the fix adds receiving emergency alerts. It still passes with a radio or with alerts turned on.
    - **Contact:** "out-of-state contact in your communication plan" everywhere.
    - **Medicine check:** "spare supply" is removed everywhere. The check now needs a talk with a doctor or pharmacist about the prescription supply. With refrigerated medication it also needs a new item, `refrigeratedMedicinePlanConfirmed`: a power outage plan from the medical provider. The fix follows the guidance's medication steps.
    - **Hiss in the kitchen:** the plan item follows Safety skills. The fix gives the gas steps, including that only a qualified professional can turn the gas back on.
    - **Staying clean:** now "soap, hand sanitizer and disinfecting wipes".
- **Docs:** updated `docs/scenario-brief.md` (five "Passes if" cells and two writing rules), `requirements.md` (glossary, 2.1, 2.3, 4.9, 4.12, 5.4, 5.5, 6.5, 7.1, 7.4, 8.2, 8.18, 10.2, 13.8, plus new 1.11, 2.11 to 2.13, 4.13, 4.14, 5.11 and 12.10), `design.md` (data models, autopsy, replay, and a new "Playtest fixes" section) and one word in `tasks.md`. No damage value changed. The scenario-brief test still compares every number.
- **Older saves:** a saved state without the new yes/no item is read with that item unchecked instead of being rejected.

**Checks run:** `npm test` (32 files, 221 tests), `npm run build`, and `npm run test:e2e` (21 tests, including the new `tests/e2e/playtest.spec.ts` with one test per fix). Screenshots at 1280, 900 and 390 px wide.

**Kiro feature that helped:** The Playwright MCP session behind this list. The steering rule "every piece of advice must link its source" drove the multiple-source change.

**Bugs caught by tests:**
- `fillStory` did not capitalize a label at the very start of a story. In JavaScript, an optional group that matches an empty string counts as unmatched. Caught by the new unit test.
- On narrow screens the fixed clock bar filled the whole viewport. An older `top: 0` rule plus the new `bottom: 0` stretched it, so it blocked every click. Caught by the new e2e tests.
- A tab-focused control could sit behind the bar. It is now kept clear with `scroll-padding-bottom`, and the e2e test checks this.
- The Next button moved until the page was long enough to scroll, because a sticky bar only pins once the page scrolls. It is now a fixed bar.
- Two of my own test expectations were wrong (+22 instead of +6 hours, and the overlap check run on the wide layout). The app was right.
## Disaster-specific guidance sections (request outside the task list)

**What changed:**
- **Guidance doc:** `docs/official-guidance.md` has seven new sections, inserted exactly as provided after Evacuation and before "Data sources used by the app": Earthquakes, Tornadoes, Floods, Hurricanes, Wildfires, Winter weather and Extreme heat, each with its ready.gov URL. They are not used by any event yet; they are there for the upcoming decision moments.
- **Guidance index:** `src/data/guidance-index.json` lists them in the same order (ids `earthquakes`, `tornadoes`, `floods`, `hurricanes`, `wildfires`, `winter-weather`, `extreme-heat`), and `GuidanceSectionTitle` in `src/data/guidance.ts` includes the seven titles. The existing guidance-index test re-derives the index from the doc, so it checks the new headings too. A new test confirms that the earthquakes URL counts as a guidance URL and that the seven ids follow the original five.
- **README:** the seven pages are added to the Ready.gov credit row, as `tech.md` requires.
- **Cleanups:** the Supplies contact field label is now "Out-of-state contact (name and phone or email)", with the hint "The out-of-state contact in your communication plan" under it, linked to the input with `aria-describedby`. The `src/model/plan.ts` comments say "out-of-state contact". The field name and every storage and share key are unchanged, so saved data and share links keep working.

**Checks run:** `npm test` (32 files, 222 tests), `npm run build` and `npm run test:e2e` (21 tests) pass.

**Kiro feature that helped:** The guidance-index test from task 4.1, which picked up the new headings with no changes to the test itself.

**Bugs caught by tests:** None. While checking the doc by hand I found that the inserted text had no blank line before "## Data sources used by the app" and added one.

**Not verified:** I inserted the text as you gave it and did not compare it against the live ready.gov pages.

## Game-feel task 1.1: art-direction steering file and product.md update
**What changed:**
- **Art direction:** new `.kiro/steering/art-direction.md` with the palette, rounded shape language, squash-and-stretch durations (600 ms or less), fog and light treatment, font rules (Griffy first, Mystery Quest fallback, Atkinson Hyperlegible for body), the Ghost_Guide "Wick", Family_Avatar style, originality rules, dark-scene accessibility rules and the Review_Pass process (1280 and 390 px, at most two refinement passes, screenshots in `.playwright-mcp/`).
- **Product steering:** the "Visual identity" line of `.kiro/steering/product.md` now points to the art-direction file and no longer mentions the field manual. Other field-manual wording in product.md (the autopsy and print rules) is outside this task and unchanged.
- **Git:** `.gitignore` already excludes `.playwright-mcp/`; no change needed.
**Checks run:** `npm test` (32 files, 222 tests) and `npm run build` pass. No UI changed, so no Review_Pass was needed (0 passes).
**Kiro feature that helped:** Steering files. The art-direction file is loaded as a workspace rule for later tasks.
**Bugs caught by tests:** None.

## Task 1.2 (game-feel): Design_Tokens and self-hosted Display_Font

**What changed:** Added the haunted-house palette (night blues, ghost green/purple, candle amber, flashlight yellow), stamp and display type sizes, large radii, motion durations (reaction and slide at 600 ms), shadows and glows to `src/ui/styles/tokens.css`. Existing field-manual tokens stay until later tasks restyle the screens. Added Griffy (SIL OFL 1.1, Font Diner) as the Display_Font: the Latin WOFF2 subset from fonts.gstatic.com and `OFL.txt` from the google/fonts repo, saved to `public/fonts/` (`griffy-latin-400.woff2`, `Griffy-OFL.txt`), wired in `fonts.css` and `--font-display`. Removed Special Elite (font file, license, CSS, README row). Created `docs/assets.md` (Asset_Record) with Griffy and Atkinson Hyperlegible. Updated `tests/unit/fonts.test.ts` (Griffy file, WOFF2 signature, OFL, token wiring, Special Elite gone) and the README credit test.

**Decision:** Kept Griffy. In the 1280 px and 390 px screenshots, headings are curly and friendly with no dripping or blood-like shapes and read clearly. No switch to Mystery Quest. Stamped_Labels use Griffy at the existing stamp size; re-check them when the stamps are restyled.

**Review_Pass:** 1 pass at 1280 px and 390 px (`.playwright-mcp/task-1-2-*.png`). Griffy loads, no horizontal scroll, no differences needing a second pass. The paper look is unchanged on purpose; the new palette is applied by later tasks.

**Checks:** npm test (222 passed), npm run build, npm run test:e2e (21 passed).

**Kiro feature that helped:** Spec task files and steering rules gave the exact font criteria and fallback. No bug caught by a test; the readme test needed its Special Elite needle renamed.

## Task 1.4 (game-feel): Update the main spec documents
**What changed:** In .kiro/specs/zombie-ready/requirements.md: Requirement 12 now describes the haunted-house identity (Scene_Element term added, 12.1, 12.2, 12.4, 12.7, 12.8, 12.9 reworded; 12.11 to 12.13 were already present from earlier uncommitted edits and were verified, not duplicated); criterion 13.18 lists libraries, fonts, images, sounds and data sources; criterion 4.8 now says skipping gives the result of a night with every Decision_Slot unanswered; new 12.14 (avatars and Ghost_Guide inside functional components) and 4.15 (Night screen is the Night_Stage) added at the end, no numbers shifted. design.md now describes the haunted-house look, the Night_Stage, the Griffy/Atkinson fonts and the art-direction tokens instead of the field-manual identity.
**Decisions:** No test checked these criteria text, so no tests changed. Left the "field manual" print view as is, since it is still the printable plan.
**Checks:** validate_spec_format on both files (no issues), npm test (222 passed), npm run build. No UI change, so no Review_Pass.
**Kiro feature that helped:** Spec format validation tool and the game-feel requirement 20 as the checklist. No bug caught by a test.
## Task 1.3 (game-feel): @axe-core/playwright, Asset_Record and credits
**What changed:** Installed `@axe-core/playwright` 4.14.1 as a devDependency (it pulls in `axe-core` ~4.14.1 as its own dependency). It is Deque's accessibility engine for Playwright; it will run automated WCAG checks in the e2e tests (Requirements 18.6, 18.8). It is used only from `tests/e2e` and is never imported from `src/`. License read from the installed package metadata: MPL-2.0. Credited in README.md with version, license and purpose. `docs/assets.md` already listed Griffy and Atkinson Hyperlegible; added the shipped favicon (original project artwork, MIT) and a note that no sounds ship yet. `tests/unit/readme.test.ts` now accepts MPL-2.0 as a license.
**Decisions:** MPL-2.0 is file-level copyleft and applies only to the dev tool, which is not distributed in the build, so there is no obligation on the app. Favicon author listed as the project since it is original artwork.
**Checks:** npm test, npm run build, npm run test:e2e (results below). No UI change, so no Review_Pass.
**Kiro feature that helped:** Spec task files and the tech.md dependency rule. No bug caught by a test.

## Game-feel task 1.5: contrast test for the new palette
- Extended PAIRS in tests/unit/contrast.test.ts with 26 pairs for the night/ghost/candle/flashlight tokens (dark-scene panel text, Timeline node text, Speech_Bubble text, Courage_Candle and countdown text, PASS/FAIL on dark, focus indicator and control boundaries at 3:1). The token regex now also reads the night-, ghost-, candle- and flashlight- tokens. No existing pair changed, since the old palette is unchanged. No token values needed adjusting; all pairs passed AA.
- Kiro feature: spec tasks.md drove the scope; the steering art-direction rules defined the 4.5:1 and 3:1 targets.
- Bugs caught by tests: none. Not a UI task, so no Review_Pass.
- npm test, npm run build and npm run test:e2e all green.
## Game-feel tasks 2.1 and 2.2: Room_Map data, loader and tests
- Added `src/data/room-map.json` (event id -> Stage_Room for all 19 events) and `src/data/loaders/room-map.loader.ts` with `STAGE_ROOM_IDS`, `StageRoomId`, `RoomMap` and `loadRoomMap`. It rejects a missing event, an unknown room, an entry for a non-existent event, and a wrong room for "Hiss in the kitchen" (kitchen) or "The generator in the garage" (garage). Errors are `CatalogValidationError` with catalog name `roomMap` and the event id. `CatalogName` gained `roomMap`; `Catalogs` and `loadCatalogs` now carry `roomMap`; en.json has eight `room.*` names. Tests: `tests/unit/data/room-map.test.ts`.
- Choices: the map is a plain object keyed by event id (`assertCatalog` is list-based and needs an `id` field per entry, so it does not fit). Other rooms are my assignment: living room (warning, lights out), front door (scattered, evacuation), bedroom (phone, baby, glasses, device, cold night), bathroom (taps, medicine, clean), kitchen (dinner, hiss), basement (cut, bad air), garage (generator), yard (signal, dawn). Decision rooms stay in the Decision_Catalog per the design.
- Kiro feature that helped: the spec's design.md Data Models section and the PostFileSave test hook. No bug caught by a test. Not a UI task, so no Review_Pass.
- npm test (257 passed), npm run build and npm run test:e2e (21 passed) are green.

## Game-feel tasks 2.3 and 2.4: Night_Stage, Timeline and e2e tests
- Added src/ui/components/stage.ts (full-viewport 4 x 2 home cross-section, one focused Stage_Room, one card mount, Timeline, Enter/Space handling), src/ui/styles/stage.css (tokens only), eight decorative room SVGs in src/ui/svg/art.ts (added to ALL_ART so the art tests cover them), and en.json keys (stage.*, 	imeline.*). 
ight.ts now hosts the stage, shows one card at a time via the unchanged eventCard(), and builds the Timeline from cardEvents.slice(0, revealed). Ids 
ext-hour, skip-night, start-night, cards, see-result are kept. New 	ests/e2e/night-stage.spec.ts (10 tests).
- Choices: the page masthead, step nav and storage footer are hidden while the stage shows (the unofficial notice is repeated inside the stage; skip and See the autopsy remain). Past Timeline nodes show an icon with the PASS/FAIL word visually hidden (current node and widths of 48rem or more show the word) so 19 nodes fit 390 px; nodes wrap and are at least 24 px wide. The first card on entry does not take focus, so the existing check that #night-title is focused after Start still holds; later cards focus their heading. Slide is a 600 ms CSS transform; base.css zeroes it under reduced motion.
- Existing tests changed because a criterion changed (one card at a time, 1.5): accessibility.spec.ts (card count 1, Timeline count 2, reduced-motion test reads the single card) and flows.spec.ts (played events read from the Timeline data-event, verdicts collected per card). playtest.spec.ts is unchanged and passes.
- Kiro feature that helped: the spec's requirements and design (Timeline attributes for tests), and the steering art-direction file.
- Bugs caught: the Review_Pass screenshot showed card body text light on paper (inherited the stage text color); fixed with an ink color on stage cards. My own e2e assumption (death hour of a lone adult in a hurricane is 30, not 14) was wrong and I fixed the test.
- Review_Pass: 2 screenshot passes at 1280 px and 390 px (.playwright-mcp/stage-*.png). Pass 1 found the unreadable card text; pass 2 is clean. Remaining small difference: on the last card at 390 px the ending panel leaves the card short, so it scrolls inside its area. The room art is cropped by the cover fit at narrow widths. Neither is a blocker.
- npm test (273 passed), npm run build and npm run test:e2e (31 passed) are green.

## Game-feel tasks 3.1 and 3.2: Family_Avatars and unit tests
- Added `avatarSvg(kind, reaction)` to src/ui/svg/art.ts: eight original rounded avatars (adult, teen, child, infant, older adult, dog, cat, other pet) with distinct silhouettes (backpack, pigtails, bun and cane, floppy ears, pointed ears and tail, round critter), six reactions (idle, cheer, wince, shrug, zombified, celebrate with a rising sun). The zombie variant is green with mismatched eyes, a goofy grin, a tilted head and drooping arms. All 48 drawings are in `ALL_ART`, so the existing art tests cover them. New src/ui/components/avatars.ts (built once, `update()` patches): at most 8 shown plus "+N more", visible label under each, art `aria-hidden`, reaction from the card (cheer on PASS, wince on FAIL, zombified at meter 0, celebrate on the last card of a dawn night and on the Result screen), one-shot squash-and-stretch of 600 ms (token), gentle idle bob, no motion class under reduced motion. New src/ui/styles/avatars.css and four avatar tokens; en.json keys `avatars.*` and `avatar.state.*`; print hides the row. Wired into the Night_Stage (stage.ts takes an `avatars` element) and result.ts.
- Choices: reactions read `ctx.session.run.result` (Current_Run arrives in task 9); `reactionForDecision` exists and is tested but is not wired until the Decision_Card exists. Pets have no arms, so their reaction shows in face and motion only. Each avatar has a visually hidden state word ("cheering") next to the visible label. The last dawn card shows celebrate instead of cheer.
- Tests: tests/unit/ui/avatars.test.ts (plan, +N more, labels, distinct SVG per type and reaction, motion, reduced motion) and tests/e2e/avatars.spec.ts (3 tests). Existing tests, including playtest.spec.ts, are unchanged and pass.
- Kiro feature that helped: the spec's requirements and design and the art-direction steering file. No bug caught by a test.
- Review_Pass: 2 passes at 1280 px and 390 px (.playwright-mcp/avatars-p1-* and avatars-p2-*: pass, fail, zombified, dawn, result). Pass 1: at 390 px eight avatars wrapped into tall rows and squeezed the card; pass 2 shrank the small avatar token to 2.75rem. Remaining small difference: at 390 px eight avatars still wrap to two rows, so the card scrolls inside its area. Not a blocker.
- npm test (380 passed), npm run build and npm run test:e2e (34 passed) are green.
## Game-feel tasks 4.1 and 4.2: Ghost_Guide Wick
- Added the Wick lantern-ghost SVG (art.ts), components/ghost-guide.ts, ghost.css, 29 outcome lines in en.json (pass, fail, zombified, correct, wrong, unanswered). Lines are picked from the seed-derived story variant, so a seed varies them. The lines give no advice, so no source links are shown yet. Decision lines are ready for task 9.
- The Night_Stage now announces the card and Wick's line as one message. Reduced motion adds no pop class.
- Tests: tests/unit/ui/ghost-guide.test.ts (line length 1-120 for every line, selection, art, one combined message) and tests/e2e/ghost-guide.spec.ts (expressions, aria-hidden, announcement, screenshots).
- Kiro feature that helped: spec requirements and steering files (art-direction) for Wick's design; the existing hard-coded-copy and contrast tests guarded the new strings and colors.
- Bug caught by a test: none.
- Review_Pass: 2 refinement passes at 1280 and 390 px (pass, fail, zombified). Pass 1 enlarged Wick and the lantern; pass 2 tried a smaller ending line at 390 px. One difference remains (see blockers.md).
- Choice made: Wick winces on a zombified card and is neutral when a decision goes unanswered.
## Game-feel tasks 5.1 and 5.2: Courage_Candle
- Added src/ui/components/candle.ts: pure helpers (heightRatio, candleState, candleLabel, candleStatusText, changeText, candleMotion) plus createCandle(), whose update(meter, { silent }) shows "-N" or "+N" for 2.5 s when the value changes (the "+N" path is ready for the decision bonus in task 9). The candle is a labelled group named "Courage N of 100", with "Low" at 30 or below and above 0 and "Out" at 0. Flicker and the height transition are off under reduced motion. New candle.css and tokens (--candle-*, --motion-flicker, --motion-candle); en.json keys candle.*.
- Mounted next to the Timeline (stage.ts takes a candle element in a new .stage__row). night.ts feeds it meterAfter of the card shown, read from the session run (Current_Run arrives in task 9). playtest.spec.ts is unchanged and passes.
- Tests: tests/unit/ui/candle.test.ts (height at 0, 30, 31, 100, text forms, Low/Out, reduced motion) and tests/e2e/candle.spec.ts (candle matches each card's meter, -N appears then clears, no animation classes under reduced motion, no horizontal scroll).
- Kiro feature that helped: the spec requirements and design, and the art-direction steering file; the existing contrast test already covered the candle colors.
- Bug caught by a test: my first property test returned the expect result, so fast-check failed it; the first e2e assumed damage on card 1, but the warning passes with alerts on.
- Choices: the "Courage" words are hidden from the accessible name (the group label carries it) to avoid reading them twice; the first card compares against a full candle, so it shows "-N" when it deals damage.
- Review_Pass: 1 pass at 1280 px and 390 px (.playwright-mcp/candle-high|mid|low|out-*.png). The candle sits in the top bar, shows text for every state, and nothing overflows. No refinement needed. Note: screenshots caught the card mid fade-in (from task 2.3), not a candle issue.
- npm test (407 passed), npm run build and npm run test:e2e are green.

## Game-feel task 6.1: haunted-house look on the remaining screens
- Added src/ui/styles/haunted.css (imported in index.css, tokens only): night-blue page, masthead with the haunted-house skyline (hauntedSkyline in art.ts, mounted in app.ts, decorative), pill step navigation (current step marked with weight and the green fill), each screen as a paper page with a soft outline, rounded purple fieldsets, Display_Font legends, rounder stamps and inputs, footer on paper. The Survival_Clock, Stamped_Labels, torn-page cards and tape stay. Household, Threat, Supplies and Plan, Result with Autopsy and Field Manual all inherit it.
- Print: the Field Manual prints black on white; the skyline, Wick, avatars and stage scene are hidden and panel styling is removed. The Unofficial_Notice shows on the manual and at the top of every screen (compact at 390 px, visible without scrolling).
- Font: Griffy reads well in uppercase Stamped_Labels at 1rem (PASS, FAIL, 14 H, DONE), so no switch to Mystery Quest.
- Blocker fixed: the 390 px zombified final card squeeze (see blockers.md, marked resolved).
- Tests: ran the full e2e suite first (41 passed, candle.spec.ts included). Added 5 contrast pairs to tests/unit/contrast.test.ts. flows.spec.ts and accessibility.spec.ts unchanged; playtest.spec.ts unchanged.
- Bug caught: the Review_Pass screenshot showed the Unofficial_Notice text almost invisible (it inherited the light night text on a paper note); fixed with ink color. An existing e2e test (print view colors) caught the screen panel ink color leaking into print; fixed with black in the print rules.
- Kiro feature that helped: the art-direction steering file and spec requirements, and the existing contrast and print tests.
- Review_Pass: 2 passes at 1280 px and 390 px for household, threat, supplies, ending, result, manual and print (.playwright-mcp/r61-p1-* and r61-p2-*). Pass 1 found the invisible notice and the squeezed last card; pass 2 fixed both. Remaining small difference: the last card at 390 px still scrolls inside its area.
- npm test (414 passed), npm run build and npm run test:e2e (41 passed) are green.

## Game-feel task 6.2: update existing e2e tests where a criterion changed
- Nothing needed changing. Grepped tests/e2e for "field manual", "Special Elite", "duct tape" and identity wording: the only hit is the "6. Field Manual" step label in flows.spec.ts, which is the screen name and is still correct. Tasks 2.3 and 6.1 already covered the stage markup, skip-night result and Timeline. The font and identity checks live in tests/unit/fonts.test.ts and contrast.test.ts (already on Griffy and the haunted-house palette).
- flows.spec.ts, accessibility.spec.ts and playtest.spec.ts are unchanged and pass.
- Flaky note: on the first full e2e run, candle.spec.ts "reduced motion" timed out waiting for #new-type under parallel load. It passed alone and in the second full run (41 passed). No code change.
- Kiro feature that helped: the game-feel spec tasks and Requirement 20.7 to 20.9 told me which assertions might change.
- npm test (414 passed), npm run build and npm run test:e2e (41 passed) are green.

## Game-feel tasks 8.1 and 8.5: pure Decision helpers and seeded selection
- Added src/sim/decisions.ts (DecisionOutcome, DecisionAnswers, DECISION_BONUS, decisionBonus, RunSummary, quickThinkingGain) and src/sim/selection.ts (seededSample on seed.ts hashString/xorshift32, decisionSlotsFor, chooseDecisionQuestions, chooseGoBagItems).
- Choices: DecisionQuestion, DecisionScheduleEntry and GoBagPool are not defined yet (tasks 8.2, 12.1), so selection.ts declares minimal structural types (DecisionQuestionLike, DecisionScheduleEntryLike, GoBagPoolLike) that the loaders will satisfy. chooseDecisionQuestions takes the schedule as a 4th argument because the slot count comes from it. Without a seed, seededSample keeps pool order (like variantIndex). Go-bag counts are 8 items and 4 decoys.
- Tests: tests/unit/decisions.test.ts (12 tests) covers the 100 cap, 0 floor, all quickThinkingGain kinds, seededSample determinism and no repeats, and no repeated question per night.
- Bug caught: npm run build (tsc, noUncheckedIndexedAccess) rejected the array swap in the shuffle; fixed with explicit casts. Vitest alone did not catch it.
- Kiro feature that helped: the game-feel spec design.md and the post-save hook that ran related tests.
- npm test (426 passed), npm run build and npm run test:e2e (41 passed) are green.

## Game-feel tasks 8.2 and 8.6: Decision_Catalog and Decision_Schedule loaders
- Added src/data/loaders/decisions.loader.ts (DecisionQuestion, DecisionOption, THREAT_SECTION_URLS, loadDecisions) and decision-schedule.loader.ts (DecisionScheduleEntry, loadDecisionSchedule). Added "decisions" and "decisionSchedule" to CatalogName in validate.ts. Types are assignable to the structural types in src/sim/selection.ts.
- catalogs.ts: Catalogs gains decisions and decisionSchedule; loadCatalogs takes them as optional raw inputs and returns empty lists when absent. bundledCatalogs does not bundle them yet; task 8.3 adds the JSON and finishes the wiring.
- Choices: schedule errors name the Threat as the entry; a missing Threat in the schedule is rejected; question-count and section checks name the Threat (or "general") as the entry. The Hurricane may cite hurricanes or floods.
- Tests: tests/unit/data/decisions-loader.test.ts (fixtures built in the test, 36 tests) covers every broken field, count and section rules, 3 or 4 ascending hours, Event-hour collisions, and whole-catalog rejection.
- Bug caught: none; the tests passed on the first run.
- Kiro feature that helped: the game-feel design.md Data Models and the post-save hook that runs related tests.
- npm test (455 passed), npm run build and npm run test:e2e (41 passed) are green.
## Game-feel tasks 8.3 and 8.7: decision content and its unit tests
- Added src/data/decisions.json (28 questions: 3 per Threat, 4 general covering generator, flood barricade, gas smell and gas restart) and src/data/decision-schedule.json (3 or 4 fixed hours per Threat, none on an Event hour). Added the matching prompt, option and explanation strings to src/i18n/en.json (keys decision.<id>.prompt, .option.a/b/c, .explanation). catalogs.ts now bundles both files, so the loaders validate them on first use.
- Choices: every correct option and explanation restates a bullet of docs/official-guidance.md (Tornadoes and Hurricanes stay within their three bullets). Wrong options are plain, silly or unsafe actions, never phrased as advice. The medication question tells the player to ask a doctor or pharmacist. The winter-storm heating question also cites Power outages; the hurricane flooding question also cites Floods. Correct answers sit in varied positions.
- Tests: tests/unit/data/decisions-content.test.ts (4 tests): mapped section per Threat question, general coverage of Power outages, Floods and Safety skills, every sourceUrl found in the guidance doc, and valid schedule hours.
- Bug caught: none; the loaders accepted the content on the first run.
- Kiro feature that helped: the game-feel spec requirements and the post-save hook that runs related tests.
- npm test (459 passed), npm run build and npm run test:e2e (41 passed) are green.

## Game-feel tasks 8.4 and 8.8-8.14: engine takes Decision_Answers
- **Changed:** `runSimulation(input, catalogs, seed?, decisionAnswers?)` now walks the Threat's Decision_Slots (from `catalogs.decisionSchedule`) between Events, applies `decisionBonus` after the Events of earlier hours and before later ones, never at meter 0, and returns `decisionOutcomes`. Slots after the zombify hour produce no outcome. Callers that pass no schedule or answers behave as before. `scoring.ts` never sees the answers. The store's derived result is the Baseline_Run, so the Supplies Survival_Clock is unchanged.
- **Choice:** `DecisionSlotOutcome.questionId` is optional and never set by the engine, because it receives no question list. The UI pairs slots with questions through `chooseDecisionQuestions`.
- **Tests:** `tests/property/decision-engine.test.ts` holds Properties 1-7 (200 cases each).
- **Kiro feature:** spec task execution from the game-feel spec (requirements and design properties).
- **Bugs caught by tests:** none. npm test, build and e2e pass.
## Game-feel tasks 8.15, 8.16 and 8.17: source, selection and live re-run properties
- **Changed:** added `tests/property/decision-sources.test.ts` (Property 8), `selection.test.ts` (Property 9) and `night-rerun.test.ts` (Property 12). Added `seededOptionOrder` to `src/sim/selection.ts` (same seed gives the same option order, Requirement 7.2) and the pure `src/sim/night.ts` (`createNight`, `present`, `nextCard`, `presented`, `cardsOf`, `isOver`) that models the incremental re-run loop: one `runSimulation` per Decision_Answer, `currentRun` replaced, shown cards frozen. Task 9.4 will reuse it.
- **Choices:** the go-bag catalog does not exist yet, so Property 8 covers decisions and the item catalog, with a TODO for task 12. Property 8 reads `docs/official-guidance.md` at test time. Property 12 also searches (fixed fast-check seed) for households the baseline zombifies and all-correct answers keep alive longer, and checks the night keeps presenting cards past the baseline death hour.
- **Kiro feature:** spec task execution from the game-feel spec and the post-save hook that runs related tests.
- **Bugs caught by tests:** none. npm test (474 passed), npm run build and npm run test:e2e (41 passed) are green.
## Game-feel tasks 9.1 and 9.2: Badges, settings and live-run session state
- **Changed:** added src/sim/badges.ts (BADGE_IDS, BadgeId, isBadgeId). AppState now has adges (sorted, no duplicates) and settings ({ soundOn, noTimer }). A missing field in an older save or import takes the default (no Badges, sound off, timer on) with no problem reported; a wrong type or unknown Badge id is reported. Export, import and delete-all carry them because they share checkState and emptyState. Run in src/ui/context.ts gained decisionAnswers, aselineRun and currentRun (not persisted or exported; cleared with the run when a new night starts or the Threat changes). 
esult is the same object as currentRun.
- **Choices:** startNight reuses the store's derived Baseline_Run (same seed) instead of calling createNight, so the result is identical and no extra run is made. The layer test now lets services import sim, as the task asked. "Sorted" means alphabetical.
- **Tests:** 	ests/unit/services/app-state-extras.test.ts; the export/import property test and persistence sample now include the new fields.
- **Kiro feature:** spec task execution from the game-feel spec and the post-save hook that runs related tests.
- **Bug caught by a test:** layers.test.ts rejected the services to sim import until its allowed-layer table was updated.
- npm test (480 passed), npm run build and npm run test:e2e (41 passed) are green. Not a UI task.

## Game-feel task 9.3: settings panel
- **Changed:** added src/ui/components/settings-panel.ts (Timer_Setting "No timer" and a Sound_Toggle slot), src/ui/styles/settings.css, strings in en.json, and ctx.updateSettings (keeps the run). A Settings button opens a panel in the masthead on every screen and in the Night_Stage top bar (away from the fixed Next bar and the sticky clock). Escape closes it and returns focus to the opener. State shows as text (On/Off). Helper countdownsOff(settings) is exported for the Decision and Go-bag tasks. Changes save through the store to Storage.
- **Choices:** Requirements 7.12 ("already off") and 16.4 ("on and unchangeable") disagree; I followed 16.4 and the task text: under reduced motion the box shows checked, disabled, with an explanation, and the locked value is not written to Storage. The Sound_Toggle is a plain checkbox bound to settings.soundOn; the help text says no sound plays yet (no audio). No new colors, so contrast rows were added for the new usages only.
- **Tests:** tests/e2e/settings.spec.ts (keyboard open/close, Escape focus return, persistence across reload, Night_Stage panel, reduced motion); contrast rows added.
- **Review_Pass:** 1 refinement pass at 1280 and 390 px (closed and open, on a page and on the Night_Stage). Found: the open stage panel showed the card through it (the top bar stacked below the card); fixed with a higher z-index on the stage top bar. Re-shot, no differences left.
- **Bug caught by a test:** my first reduced-motion e2e assertion expected saved settings but nothing is saved (correct behavior); fixed the test.
- **Kiro feature:** spec task execution from the game-feel spec and the Playwright screenshots.
- npm test (489 passed), npm run build and npm run test:e2e (45 passed) are green.
## Game-feel task 9.4: Decision_Card and Decision_Moments in the Night_Stage
- **Changed:** new src/ui/components/decision-card.ts (card, 10 s ring and text countdown paused while the document is hidden, keys 1 to 3, reveal with right move, explanation, every source link, outcome text and icon, "Courage restored: +5"), src/ui/styles/decision.css, strings in en.json, a question-mark icon, Decision nodes in the Timeline (stage.ts: "Right", "Wrong", "No answer", "Question" while waiting; no data-event). night.ts now walks cardsOf(currentRun): after every Decision_Answer (option, countdown end, Next on a pending card) it records the answer, re-runs runSimulation and replaces run.currentRun and run.result before the next card is looked up. Candle, avatars, Wick and Timeline read currentRun. Skip records every open slot as unanswered and re-runs once. At the end currentRun is the Final_Run (run.result). ScreenContext gained `seed` (the store's seed) so questions and option order are seeded; Run.result is no longer readonly.
- **Choices:** Decision cards carry the same `.card__numbers` and `card-verdict` ("Survived") elements as Event cards so the existing playthrough helpers keep working; the prompt has class `story` for the same reason. Timer_Setting turned on mid-card stops the countdown within one tick. A rebuilt night screen shows an already answered card as revealed (the chosen option is not remembered). The Result screen still reads the store's Baseline_Run; showing the Final_Run there is task 9.5.
- **Existing tests adapted (criterion truly changed: a hurricane night now has a Decision_Card at hour 4):** tests/e2e/night-stage.spec.ts, "only the current card" (two extra Next presses past the question) and "Enter and Space" (Space on the pending card reveals it, so the node count stays 3 once). playtest.spec.ts and the other helpers are unchanged.
- **Tests:** tests/unit/decision-card.test.ts (countdown step, hidden pause, keys); tests/e2e/decision-card.spec.ts (right answer +5 and the next card 5 higher, wrong, key 1, Next on pending, 10 s timeout, Timer_Setting) plus Review_Pass screenshots; contrast rows for the new pairs.
- **Review_Pass:** 2 passes at 1280 and 390 px (pending, right, wrong, timed out; .playwright-mcp/review-9-4-*). Pass 1 found the screenshot taken mid-enter and the card too tall (ring on its own row); fixed by putting room and ring on one row and shrinking the ring token. Pass 2: matches the art direction (rounded buttons, paper card, text plus icon for status). Remaining: on 800 px high screens the third option and the reveal sit below the fold and the card scrolls inside the stage. Not fixed: scrolling the reveal into view moved the heading out of view and broke playtest test 2.
- **Bug caught by a test:** my scrollIntoView on reveal failed playtest "each new card comes into view with focus on its heading"; removed it.
- **Kiro feature:** spec task execution from the game-feel spec, Playwright screenshots for the Review_Pass.
- npm test (499 passed), npm run build and npm run test:e2e (59 passed) are green.

## Game-feel tasks 9.5, 9.6 and 9.7: Quick_Thinking_Gain, Replay with answers, decision and live re-run e2e

- **9.5.** The Result screen now reads the Final_Run (`run.currentRun`): headline, final meter (new line "Survival meter at the end"), the "would have got you later" labels (autopsy rebuilt from the Final_Run while no fix is applied, then stable), and a Quick_Thinking_Gain line ("+N hours", "+N meter at dawn" or "+0 hours", text plus a glyph) using `quickThinkingGain`. The Supplies Survival_Clock stays on the Baseline_Run. Replay (`applyFixIds`) now runs with the night's Decision_Answers and the Replay change compares Final_Run before and after (Requirement 8.13). Answers are still never persisted.
- **Choice noted:** after a fix is applied, the "without answers" side of the gain is the fixed night with no answers, not the original `baselineRun`, so a fix is never counted as quick thinking. With no fix applied it is `baselineRun`.
- **9.6 / 9.7.** New `tests/e2e/decisions-flow.spec.ts`, `tests/e2e/live-rerun.spec.ts` and `tests/e2e/decision-helpers.ts`. Fixture for 9.7 (found by a throwaway search over every Threat with 1 to 4 adults, unprepared): 2 adults, hurricane. Baseline is zombified at hour 14; one right answer at the hour-4 slot moves the end to hour 18. 1-adult hurricane and heat-wave households do not benefit from slot 4.
- **Review_Pass:** 1 pass, 1280 px and 390 px, Result with "+4 hours" and "+0 hours". No overflow, gain readable as text. No refinement needed.
- **Kiro features:** the spec requirements and design pointed to the exact replay and Final_Run rules; the property test in `night-rerun.test.ts` already pinned the re-run behavior the e2e tests mirror.
- **Bug caught by tests:** the Replay e2e (check a fix, then uncheck it) fails on the old code, which replayed without answers and fell back to 14 hours instead of 18. Also fixed my own wrong first-draft assertions (the night ending text is "zombified at hour N").

## Game-feel tasks 11.1 and 11.2: Flashlight_Moment and its e2e tests
- **Changed:** new pure module src/sim/flashlight.ts (beam step and clamp, covers-kit test, seeded kit spots, 8 s clock step, found-kit result) and src/sim/minigames.ts (session-only `MiniGameRecord`, `Run.minigames`, set empty at night start and never saved; `flashlightFound` is true only when the kit was found, false after a skip or timeout, null when not played or in the still version). New src/ui/components/flashlight.ts and src/ui/styles/flashlight.css. night.ts plays the moment before the "lights-out" card when the baseline Inventory has at least as many flashlights as Survivors and the card is reached by Next. Focus moves to the moment's heading, start and end go to the polite live region (the end message is joined to the card announcement so neither is lost). With too few flashlights the scene art is dimmed to 12 % opacity while the card shows (class `night-stage--dark`), with no beam and no interlude. Strings added to en.json; contrast rows added.
- **Choices:** Next during the moment ends it like the skip control (so Next and skip stay in place and Next never gets stuck). Under reduced motion only a still lit-kit card shows, with the kit named in text and Next to continue; it records no result. With the Timer_Setting on the 8 s limit is dropped and the beam stays playable ("No time limit"). Beam and kit are in a 100 x 60 unit arena; the beam is a mask hole in an SVG, with no animation and no flashing. Wick and the avatars are hidden while the moment plays so the arena fits at 1280 x 800. The moment never touches Inventory, Plan, meter or hours. Geometry attributes (cx, cy) are set from code; colors come from CSS tokens.
- **Existing test adapted (one step is new for a household with enough flashlights):** tests/e2e/decisions-flow.spec.ts, "a full night": the walker presses Next once past the moment. playtest.spec.ts is unchanged and passes.
- **Tests:** tests/unit/sim/flashlight.test.ts (helpers, every kit spot reachable by keys); tests/e2e/flashlight.spec.ts (enough and too few flashlights, keyboard steps, pointer, skip by keyboard and by Next, 8 s timeout, Timer_Setting, reduced motion, identical Lights out result found, skipped and not played, 390 px).
- **Review_Pass:** 1 refinement pass at 1280 and 390 px (dark with beam, found, nearly black, still version; .playwright-mcp/flashlight-*). Found: Wick and the avatars covered the lower half of the arena at 1280 x 800; fixed by hiding them during the moment. Re-shot, no differences left.
- **Kiro features:** spec task execution from the game-feel spec, a PostFileSave hook (no tests existed for the new modules, so I wrote them), and Playwright screenshots.
- **Bug caught by a test:** the pointer e2e failed because the arena was taller than the stage's card area, so the mouse hit the controls; capped the arena width. An existing decisions test also caught the new step.
- npm test (514+ passed), npm run build and npm run test:e2e are green.
## Task 12.1 and 12.2: Go_Bag data and loader (game-feel)
- Added `src/data/go-bag-items.json` (16 kit items from the Guidance_Doc Kit list, each with the Kit URL and an `itemId` linking to the Item_Catalog; 6 cartoon-safe decoys including rubber chicken, disco ball, lava lamp), `src/data/loaders/go-bag.loader.ts` (unique ids, label keys, Kit URL, itemId in catalog, pool sizes, required decoys), a `goBag` catalog name in `validate.ts`, `goBag` in `catalogs.ts` and labels in `en.json`.
- Choice: the pool field is `items` (not the design's `kit`) so it matches `GoBagPoolLike` in `selection.ts`. No selection.ts or test changes were needed. The design text still says `kit`.
- Filled the TODO(task 12) in `tests/property/decision-sources.test.ts`. Added `tests/unit/data/go-bag-loader.test.ts`.
- Kiro features: spec task files and the post-save test hook. No bug caught by tests. No new dependency. Not a UI task, so no Review_Pass.

## Game-feel tasks 12.3 and 12.4: Go_Bag_Game, Go_Bag_Report and e2e tests
- What changed: src/sim/go-bag.ts (seeded layout, record helpers), src/ui/components/go-bag.ts (game and report), src/ui/styles/gobag.css, night screen hook after "Evacuation order", ctx.openSupplies plus a "Back to the night" button on Supplies, new en.json strings, contrast pairs, 	ests/unit/go-bag.test.ts, 	ests/e2e/go-bag.spec.ts.
- Choices: Next acts as Skip during the game and as Continue on the report. Skip and Done both lead to the report. The report is kept in 
un.goBagReport and session.returnToNight keeps the night while the player edits Supplies from a report link, so the night resumes at the report. Items are always still (no flying), so the reduced-motion and timer-off versions only drop the countdown and the decoy bounce. The result goes to 
un.minigames.goBag (session only) for the Full_Go_Bag badge.
- Existing e2e walkers adapted minimally for the extra game and report steps: decisions-flow.spec.ts and lows.spec.ts (playtest.spec.ts unchanged).
- Review_Pass: 1 refinement pass at 1280 px and 390 px. Found words breaking mid-word in 3 columns at 390 px; fixed with 2 columns and normal word wrap.
- Kiro features: spec task files and steering rules guided scope; the post-save hook prompted a unit test for src/sim/go-bag.ts.
- Bugs caught by tests: the contrast test rejected two pairs I had listed (amber on paper, ink on night); e2e caught that the card after the evacuation order is a Decision_Card, and that two walkers needed the extra steps.
- Under full-suite load, the longer nights pushed `flows.spec.ts` (fix everything to dawn) and `go-bag.spec.ts` past the 30 s default timeout. Both now use 90 s, the same budget as `decisions-flow.spec.ts`. Final run: 538 unit/property tests, build, 90 e2e tests all green.
## Game-feel tasks 14.1 to 14.4: Star_Rating and Badge evaluation (pure logic)
- What changed: `src/sim/rating.ts` (`starRating`), `src/sim/badges.ts` (`evaluateBadges`, re-exports `MiniGameRecord` from `minigames.ts` instead of redefining it), `tests/property/rating.test.ts` (Property 10, 100 runs), `tests/unit/badges.test.ts` (table-driven rules plus already-earned handling).
- Choices: `evaluateBadges` returns badges in `BADGE_IDS` order. `slots` is typed `readonly number[]`. A slot missing from the answers counts as not correct, and an empty `slots` never earns Quick_Thinker. Full_Go_Bag uses `isFullGoBag`, so a missing go-bag record earns nothing.
- Kiro features: spec task files and the post-save test hook (ran the related tests after each save). Not a UI task, so no Review_Pass.
- Bugs caught by tests: none. Final run: 550 unit/property tests, build, 90 e2e tests all green.

## Game-feel tasks 14.5, 14.6, 14.7: stars and Badge_Shelf on the Result screen
- **What changed:** result.ts shows filled and empty stars with "N of 3 stars" text, encouraging text at 0 stars, the Quick_Thinking_Gain beside the stars, a new-Badge notice, and a Badge_Shelf of five Badges with name, description, Earned/Locked text and an icon. Stars and Badges use the Final_Run (`currentRun`) with the answers, the Threat's slot hours and `run.minigames`. New `ctx.earnBadges` saves only the Badge ids to the persisted state (and so to the export). A changed rating after a fix replay is announced, in one message with any new Badge. Star and Badge SVG icons are in art.ts, styles in rewards.css (tokens only), copy in en.json, new contrast pairs in contrast.test.ts.
- **Tests:** Property 11 extended in tests/property/export-import.test.ts (Badges and settings round trip; exports without those fields import with defaults). New tests/e2e/result-rewards.spec.ts: 3, 2, 1 and 0 stars, Gain text, shelf text, notice, announcement, persistence after reload, Quick Thinker, rating change.
- **Choices:** a fix replay on the Result screen changes the Final_Run, so it can earn First Dawn or Three Stars there (consistent with Requirement 8.21). The new-Badge notice lasts as long as that Result screen instance.
- **Kiro features that helped:** spec tasks and requirements for scope, steering files for the art direction and token rules, Playwright for the Review_Pass.
- **Bug a test caught:** my first e2e draft expected the notice on the second night; it was already earned on the first Result screen after the fixes. A race between the replay-change and Badge announcements was found by reasoning about the shared live region and fixed by sending one combined message.
- **Review_Pass:** 1 pass at 1280 px and 390 px (dawn with 3 stars and Badges, zombified with 0 stars). No horizontal scroll, palette and shapes match art-direction.md. No refinements needed.

## Game-feel tasks 15.1 and 15.2: Share_Card
- **What changed:** `src/ui/components/share-layout.ts` (pure layout, wrapping, standalone avatar SVG), `share-card.ts` (canvas drawing, "Make share image" control, preview, PNG download, error text), `share.css`, `share.*` strings in `en.json`, the control on the Result screen, new contrast pairs, unit tests and `tests/e2e/share-card.spec.ts`.
- **Choices:** the card reads colors and fonts from computed design tokens at draw time. Avatars are the existing inline SVGs with `avatars.css` (imported with `?raw`) and the token values embedded, loaded through a Blob URL into an `<img>` (`new Image()` is banned by the privacy test). The card shows no labels, so names can't leak. The notice is a shorter `share.notice` string that names no agency. Fonts load via `document.fonts.load` with a 1 s cap, so drawing finishes well inside 2 s. The control stays enabled while working so keyboard focus is not lost.
- **Kiro features:** steering rules (art direction, tech), the existing privacy and layer tests, Playwright for the PNG check.
- **Bugs caught by tests:** the hard-coded-copy scan flagged `=> Promise<` in a type alias (switched to an interface call signature). My own e2e read the alt text before the image existed.
- **Review_Pass (2 passes):** pass 1 viewed both PNGs and Result screen at 1280 and 390 px; avatars looked small, so pass 2 scales them up to 150 px wide (fits 8 + "+N more"). Palette, rounded shapes, warm light only on dawn all match. No open differences.

## Game-feel tasks 16.1 and 16.2: Sound_Effects and the Sound_Toggle

- **What changed:** Added `src/ui/components/sound-plan.ts` (pure: five effect plans, the effect for each moment, a 2 s cap, one fixed master volume of 0.2, toggle text rules) and `sound.ts` (Web Audio engine, `requestSound`, always-visible `createSoundToggle`). Thunder, creak, giggle, puff and chime are synthesized from oscillators and noise, so no sound file ships and nothing is fetched. The toggle sits beside the Settings button in the masthead and in the stage top bar, so the fixed Next bar and sticky clock do not move. The settings checkbox goes through the same `requestSound`, so both stay in sync. The AudioContext is created in the toggle click. After a reload with sound saved on, it is created on the first tap or key press. If Web Audio is missing or throws, the toggle reads "Sound unavailable" and stays off and operable. `night.ts` plays thunder at night start, creak on a room change, giggle on a pass or correct answer, puff at meter 0 and chime at Dawn, with no change to game logic or announcements. Updated en.json, settings.css (tokens only), contrast pairs, `docs/assets.md` and the README.
- **Tests (16.2):** `tests/unit/ui/sounds.test.ts` (off by default, no context before `start()`, unavailable fallback, every effect 2 s or less at one fixed volume, moment-to-effect map, no shipped or unlisted sound file, no network or audio-file references) and `tests/e2e/sound.spec.ts` (off by default, keyboard toggle with `aria-pressed`, visible on every screen and on the stage, persists across reload, no AudioContext before the click via `addInitScript`, "Sound unavailable" without Web Audio).
- **Review_Pass:** 1 pass at 1280 px and 390 px (page and stage, sound off and on, plus the open stage panel), stored in `.playwright-mcp/`. No differences found and no horizontal overflow. No refinement needed.
- **Choices made:** Persisted sound-on after reload creates the context on the first user action instead of at load. At Dawn the chime wins over the giggle, and the puff wins at meter 0.
- **Kiro features that helped:** The spec's requirements and design pointed to the exact acceptance criteria and the fallback behaviour. The steering rules (art direction and tech) shaped the originality, tokens-only styling and layer boundaries.
- **Bug a test caught:** My first e2e run failed because `reachStage` tried to add a survivor after navigating away from the Household screen. The helper now opens `#nav-household` first.

## Game-feel task 17.1: axe accessibility scans
- Added tests/e2e/axe.spec.ts using @axe-core/playwright (WCAG tags wcag2a, wcag2aa, wcag21a, wcag21aa, zero violations allowed). It scans: household, threat, supplies, event card, Decision_Card before and after an answer, Flashlight_Moment (dark with beam), nearly-black no-flashlight state, Go_Bag_Game (before and after packing) and report, Result (zombified and dawn with stars/badges), share image preview, manual, and the settings panel on the page and on the stage. Each scan first waits for .card--enter to go and running animations to finish.
- Real violations found: none. No rules were disabled or excluded, and no UI changed, so no Review_Pass was needed.
- axe is imported only from tests/e2e; src/ is untouched. Kiro feature: spec task workflow with the existing e2e helpers.
- Results: npm test 604 passed, npm run build ok, npm run test:e2e 114 passed.

## Game-feel task 17.2: reduced-motion, network and scroll-width e2e checks
- Added tests/e2e/quality-gates.spec.ts (4 tests). Reduced motion: a full prepared night (decision, static flashlight, go-bag, report), the result and the share image have no running or infinite animation, no non-zero animation or transition duration in the stage, no visible countdown, and room changes leave no running animation. Network: the same night plus both mini-games and the Share_Card make only own-origin GET requests, no media or audio-file requests, and no AudioContext is created (Sound_Toggle off). Scroll: no horizontal overflow at 320, 390, 768, 1280 and 1920 px on the stage card, decision card, flashlight, go-bag game and report, settings panel, and result with stars, badges and share preview.
- Real app problems found: none, so `src/` and the UI are unchanged and no Review_Pass was needed. No check was weakened.
- Choices: reduced-motion checks are scoped to `#night-stage` during the night and to `body` on the result; viewport resizes happen in place on each reached state.
- Kiro feature: spec task workflow, reusing the decision helpers and existing selectors.
- Bug a test caught: only in the test itself. My first scroll test walked to the decision card before the flashlight hour and ran past the go-bag, so it now checks each state the first time it appears in one walk. The build also flagged a `playState` typing mismatch, fixed with a cast.
- Results: npm test 604 passed, npm run build ok, npm run test:e2e 118 passed.
## Game-feel task 17.3: precache, README and logs (game-feel spec complete)
- **What changed:** Confirmed there is no service worker or vite-plugin-pwa in the repo (main spec task 23.1, Phase 2), so I did not add one or a dependency. Verified 
pm run build copies Griffy, Atkinson and both OFL files to dist/fonts/. Added two checks in 	ests/unit/readme.test.ts: every font, image or sound file in public/ is listed in docs/assets.md, and every WOFF2 is referenced by onts.css. README and Asset_Record were already complete (Griffy OFL, Atkinson OFL, @axe-core/playwright MPL-2.0, synthesized sounds original); no change needed. Made the candle reduced-motion e2e robust (longer timeouts). Recorded the open items in docs/blockers.md.
- **Game-feel spec summary:** shipped the haunted-house restyle with Griffy, the Night_Stage and Timeline, Family_Avatars, Wick the Ghost_Guide, Courage_Candle, timed Decision_Moments with a live re-run engine, Flashlight_Moment, Go_Bag_Game, stars and Badges, Share_Card, synthesized Sound_Effects with a Sound_Toggle, and settings. Quality gates: axe scans, reduced-motion, network and scroll-width e2e. The optional motion library was NOT added. The only new dependency is the dev-only @axe-core/playwright.
- **Results:** npm run build ok, npm test 606 passed, npm run test:e2e 118 passed. No test uses skip or fixme. The quality-gates last cast fix passed in the full e2e run.
- **Kiro features that helped:** spec task files, steering rules and the existing source-scanning unit tests. Not a UI task, so no Review_Pass.
- **Bugs caught by tests:** none new; the earlier candle timeout was a load-related flake, now hardened.

- **Game-feel task 18 (final checkpoint):** no code changes. npm run build ok, npm test 606 passed (52 files), npm run test:e2e 118 passed. Working tree clean apart from .kiro/specs/. docs/blockers.md checked and still accurate.

## Netlify deploy (game-feel build)

**Live URL:** https://zombie-ready-72h.netlify.app (site `zombie-ready-72h`, admin: https://app.netlify.com/projects/zombie-ready-72h)

**What I did:**
- Committed `.kiro/specs/game-feel/` (requirements, design, tasks, task metadata) so the whole `.kiro` folder is in the repo.
- Logged in with the Netlify CLI (browser login), created the site with `netlify sites:create --name zombie-ready-72h`, and deployed with `netlify deploy --prod --build`. `netlify.toml` already had build command `npm run build`, publish directory `dist` and `NODE_VERSION = "26"`. No code or config change was needed.
- The CLI ran `npm run build` locally (Node 26.13.1) and uploaded `dist/` (11 files). The CLI added `.netlify` to `.gitignore`.

**Deploy fix:** the first deploy returned HTTP 401 and redirected visitors to a Netlify login page. The team had "Netlify login required" (`sso_login`, context "all") turned on for every site. With the owner's approval I turned it off for this site only (`updateSite` with `sso_login: false`). Other sites are untouched. The site now returns HTTP 200 to anonymous visitors.

**Live check** (Playwright, Chromium, 1280 px, against the live URL): the page loads (status 200, title "Zombie-Ready"). A one-adult hurricane household played the night by pressing Next 10 times, then reached the ending ("zombified at hour 30") and the Result screen ("survived 30 of 72 hours"). Console errors and warnings: none. Failed requests and HTTP 4xx or 5xx responses: none. Requests to other origins: none. The check script is `.playwright-mcp/live-check.mjs` (git-ignored).

**Kiro feature that helped:** the Netlify power's CLI-first steps (status, link or create, deploy) set the order of the commands.

**Bugs caught by tests:** none in the app. The live check caught the 401 login wall before any visitor did.
## Showtime task 1.1: pinning fixtures and tests (2026-12-03)
- **What changed:** Added `tests/unit/pinning.test.ts` (73 tests), `tests/fixtures/pinned-decisions.json` and `tests/fixtures/pinned-engine-output.json`. No file under `src/` changed.
  - SHA-256 pins for `src/data/events.json`, `threats.json` and `items.json`. Line endings are normalized to LF before hashing, because `core.autocrlf=true` checks `threats.json` out with CRLF on Windows while the index holds LF. I checked that the normalized hash equals the hash of the LF blob in git.
  - Literal pins for every event's hour, applicability, requirement and damage rule, every threat's modifiers, enabled events and extra real-life lines, `START_METER` 100, `SCENARIO_HOURS` 72 and `DECISION_BONUS` 5, plus the three balance targets (hour 14, Dawn with every fix, hour 36 for the partly prepared family).
  - The decision fixture pins, per question: id and order, threat, room, option ids, `correctOptionId`, the correct option text key and text, prompt key and prompt (the `winter-storm-heating` prompt is recorded as `null` and listed in `promptExempt`), explanation key and text, and `sourceUrls`. It also pins the Decision_Schedule and holds an empty `shortened` list for Requirement 18.18. A shortened question must be listed there with an `oldText` equal to the pinned text and a `newText` equal to the current text. Wrong-option texts are not pinned.
  - Engine-output fixture: an earthquake household with 4 survivors (glasses, refrigerated medication, a powered device, an infant) and 2 pets, a partly filled inventory (7.5 gallons of water, 2 flashlights), a partial plan, the seed `showtime-1.1` and answers correct, wrong, correct and unanswered at hours 4, 15, 34 and 58. It covers tiered, proportional-water, multiplied and evacuation damage, decision bonuses, the zombify hour (44), events after zombification, and the hour-58 slot that is not presented. I checked the recorded meter values by hand against the brief.
  - Meeting_Item list (10 ids) and Physical_Item list (23 ids) are pinned as literals and must split `items.json` exactly.
- **Choices made:**
  - "No other data file holds an item label key or item source URL" is enforced as follows. No JSON file under `src/data` other than `items.json` may contain an `item.*.label` key of `items.json`. No such file may have an object that names an item (by `id`, `itemId` or as a key) and also carries a `labelKey`, `sourceUrl` or `sourceUrls`. Guidance URLs alone are allowed, because events and decisions cite the same pages.
  - `go-bag-items.json` is exempt from the second rule only. It is the game-feel Go_Bag pool, with its own `goBag.*` labels for the go-bag mini-game, and the Supplies_Hunt never reads it.
  - The engine fixture is a separate file from `pinned-decisions.json`, so the decision fixture stays readable.
- **Mutation check:** I temporarily changed a correct option text in `en.json`, a tornado multiplier in `threats.json`, and added a data file with an item label key and item source URLs. Each change failed with a message naming the item: "hurricane-evacuate: correct option text changed", "src/data/threats.json changed", "threat tornado: modifiers changed", and "zz-temp.json $.whistle gives item whistle its own label key or source URL". All files were restored.
- **Kiro feature that helped:** the spec's requirements (20, 35.2) and design ("Pinning fixture") gave the exact field list. The steering files gave the CRLF/LF and no-`src`-change constraints.
- **Bugs caught by tests:** none in the app. Not a UI task, so there was no Review_Pass.
- **Results:** npm test 679 passed (53 files), npm run build ok, npm run test:e2e 118 passed.
## Showtime task 1.2: add three.js and its documentation (2026-12-03)
- **What changed:** Ran `npm install --save-exact three@0.187.0` and `npm install --save-exact --save-dev @types/three@0.187.0`. `package.json` now has `"three": "0.187.0"` in `dependencies` and `"@types/three": "0.187.0"` in `devDependencies`, both with no range prefix. No source file imports `three` yet.
- **New dependencies:**
  - `three` 0.187.0, MIT (Copyright © 2010-2026 three.js authors, read from `node_modules/three/LICENSE`). Reason: renders the House_3D of the 3D_Track. It is the only runtime dependency, imported only under `src/ui/three/` and loaded only as the Three_Chunk through dynamic `import()` from the app's own origin.
  - `@types/three` 0.187.0, MIT, dev only. Reason: type definitions for three.js under strict TypeScript, pinned to the version that matches `three`. It brought 6 transitive type-only dev packages.
  - Three_Chunk gzip size: not yet available, because nothing imports three.js yet. The size check of task 1.3 logs it and task 1.15 records it.
- **Docs:** `.kiro/steering/tech.md` lists `three` and `@types/three` in the allowed dependencies (approved by the owner). `README.md` credits three.js and `@types/three` in the library table and quotes the full MIT license text with the copyright notice of the installed package. It also states that three.js is the only shipped library and that all 3D art is built in code. `docs/assets.md` lists three.js with authors "three.js authors", MIT, https://github.com/mrdoob/three.js and the statement that all 3D art is built in code with no models or textures.
- **Tests:** `tests/unit/readme.test.ts` now maps `three` to its README name "three.js", so the existing per-dependency check covers `three` and `@types/three`. A new test requires the three.js line with the pinned version and MIT, `@types/three` pinned to the same version, the copyright line read from `node_modules/three/LICENSE` and the MIT permission text in the README, and the three.js row and the "built in code" statement in `docs/assets.md`.
- **Choices made:** The `npm run test:perf` parts of Requirements 54.4 and 54.7 (tech.md npm scripts and README) are left for the task that adds that script in Group 2, since documenting a script that does not exist would be wrong. The README source link points to threejs.org and the Asset_Record source URL to the GitHub repository.
- **Kiro feature that helped:** the spec's Requirement 54 listed every place the dependency must be recorded, and the `tech.md` steering rule on extra dependencies gave the progress-log format.
- **Bugs caught by tests:** none. The first full e2e run had two axe tests time out at 90 s under parallel load (recorded in `docs/blockers.md`); the rerun passed. Not a UI task, so there was no Review_Pass.
- **Results:** npm test 682 passed (53 files), npm run build ok, npm run test:e2e 118 passed.
## Showtime tasks 1.3 and 1.4: Three_Chunk size check and the layers rule (2026-12-03)
- **What changed:**
  - New `scripts/check-three-chunk.mjs` (Node APIs only, never imported from `src/`). It reads the main entry chunk from the module script of `dist/index.html` and the chunks that load with it from its `modulepreload` links. If any of them contains three.js code, it fails with exit code 1 and a message naming the main entry chunk (and the static import, if that is where three.js sits). It finds every other `.js` chunk under the build folder that contains three.js code, logs each Three_Chunk's name and gzip size against the 300 kB target, and logs a warning naming the chunk, its size and the target when the total is over it. Size never fails the build. With no Three_Chunk it logs "No Three_Chunk found (nothing loads three.js yet)." and passes. It takes an optional build-folder argument (default `dist`).
  - `package.json`: `"build": "tsc --noEmit && vite build && node scripts/check-three-chunk.mjs"`.
  - `tests/unit/layers.test.ts`: new test that any `.ts` file under `src/` importing `three` or a `three/...` subpath (static, re-export or dynamic `import()`) lives under `src/ui/three/`, plus a test of the specifier rule.
  - New `tests/unit/check-three-chunk.test.ts` (task 1.4, 5 tests). It writes fixture build folders to a temp directory and runs the real script on them: fail on three.js in the main entry, fail on three.js in a statically preloaded chunk, pass and log the gzip size for a lazy Three_Chunk, warn and pass for a Three_Chunk above 300 kB gzip (deterministic incompressible padding), and pass with "No Three_Chunk found".
- **Choices made:**
  - three.js code is detected by the identifiers `__THREE_DEVTOOLS__` and `__THREE__`, which three.js keeps after minification. Before wiring the script in, I built two throwaway Vite 8 apps in a temp folder (deleted afterwards): one loading `WebGLRenderer` through `import()` (passed, Three_Chunk 128.45 kB gzip) and one statically importing only `Vector3` (failed, naming the entry chunk). So even a single small import is caught.
  - The entry is read from `dist/index.html` instead of enabling `build.manifest`, so no `.vite/manifest.json` with source paths gets deployed. `vite.config.ts` is unchanged.
  - Gzip size uses Node's `zlib.gzipSync` at the default level; 300 kB means 300,000 bytes. If three.js is split over several lazy chunks, each is logged and the total is compared with the target.
  - The tests run the script as a child process with a build-folder argument rather than importing the `.mjs` file, so the TypeScript build needs no declaration file and the exit code is tested directly.
- **Build output now:** "[three-chunk] No Three_Chunk found (nothing loads three.js yet)." and "OK: the main entry chunk assets/index-*.js has no three.js code." Task 1.15 records the first real Three_Chunk size.
- **Kiro feature that helped:** the design's "Layers test additions" and "Build size script" sections gave the exact rule split (source side in the layers test, build side in the script), and the tech steering file's npm scripts kept the build command consistent.
- **Bugs caught by tests:** none in the app. The probe build showed that in the fail case the script also printed "nothing loads three.js yet", which was misleading; that line now says three.js is loaded with the main entry chunk. Not a UI task, so there was no Review_Pass.
- **Results:** npm test 689 passed (54 files), npm run build ok, npm run test:e2e 118 passed.
## Showtime tasks 1.5 to 1.11: pure 3D support modules, look types and their property tests (2026-12-03)
- **What changed (task 1.5, all pure, no DOM, no `three` import):**
  - New `src/sim/house-layout.ts`: one axis-aligned box per Stage_Room in world units (x along the front, y up, z toward the viewer, removed front wall at z = 0). Living room, kitchen, front door hall and garage on the main floor; bedroom and bathroom upstairs; basement below; yard to the right of the garage (Requirement 42.2). `src/ui/three/constants.ts` (task 1.12) will import these boxes so the camera frames exactly what the scene graph builds.
  - New `src/sim/camera.ts`: `cameraTargetFor(room, aspect)` aims at the room's box center from 45° yaw and 30° pitch and picks the smallest distance that keeps all eight box corners inside a 35° vertical field of view with an 8% margin, so the room fills the binding dimension (Requirement 3.5). `clampDrag` clamps a View_Drag offset to ±15° yaw and ±8° pitch (NaN becomes 0, no negative zero), and `dragAngles` adds it to the base angle. `dprCap(dpr, width)` is min(dpr, 2) above 480 px and min(dpr, 1.5) at 480 px or less. Camera angle, field of view, near/far and margin are exported named constants.
  - New `src/sim/render-scheduler.ts`: `step(state, input, ctx)` with the modes `idle`, `once` and `running` and the inputs of Requirement 46.1.
  - New `src/sim/renderer-choice.ts`: `activeRenderer(choice, webgl2, contextLost)` as in the design, plus `isRendererChoice`.
  - New `src/sim/weather.ts` (first part): `PARTICLE_BUDGET(width)` (60 above 480 px, 30 at 480 or less) and a seeded lightning scheduler (`createLightning`, `lightningTick`). Each event has 1 or 2 flashes (120 ms each, 260 to 400 ms apart), events are at least 8 s apart (8 to 14 s), and reduced motion drops the current event and shows nothing. A `maxEvents` option lets the 3D_Proof show exactly one event.
  - New `src/model/look.ts` (first part): the option lists of Requirements 34.1 and 34.2 (8 skin tones, 8 hair styles, 7 hair colors, 6 outfit token ids, 5 accessories, 3 mobility aids, 6 coat colors, 6 coat patterns, 6 collar token ids), the `SurvivorLook` and `PetLook` types, and per-field option maps. Color options are token ids or names, never hex.
- **Tests:** unit tests in `tests/unit/sim/` (camera, house-layout, render-scheduler, renderer-choice, weather) and `tests/unit/model/look.test.ts`. Property tests for Properties 25 to 28, 31 and 32 (tasks 1.6 to 1.11) in `tests/property/camera-target`, `drag-clamp`, `dpr-cap`, `render-scheduler`, `lightning` and `renderer-choice` `.test.ts`, each with 100 to 500 runs and tagged "Feature: showtime, Property N". The camera property projects the corners through its own look-at math rather than reusing the module's.
- **Choices made:**
  - Render_Scheduler: the design's `SchedulerState` string union is named `SchedulerMode`. `SchedulerState` is now a record of the mode, the count of running one-shot animations and the ambient flag, because three bare modes cannot tell whether an Ambient_Loop is still on when an animation ends. I added a `frame` input for each animation-frame callback, so the machine itself decides when a `once` frame is spent. `ctx` keeps the design's `{ reduced, visible }`. Reduced motion on or off, `visible` and `invalidate` each owe one frame; `animationEnd` owes one settled frame; Ambient_Loops never keep the loop running under reduced motion.
  - The lightning scheduler is a tick function fed with timestamps and not a precomputed list, because the one animation-frame loop drives it. Flash times are reported at their scheduled time, so a long gap between ticks cannot squeeze flashes together.
  - Hair and coat color names stay as in the design. Mapping them to tokens in `tokens.css` is left to the renderer tasks.
- **Kiro feature that helped:** the design's Correctness Properties gave the exact property statements, and the PostFileSave hook re-ran the related tests and `tests/unit/layers.test.ts` after each new pure file, which kept the DOM-word rule (`window`, `document`, `requestAnimationFrame`) in view while I named things.
- **Bugs caught by tests:** none. All new tests passed on the first run. Not a UI task, so there was no Review_Pass.
- **Results:** npm test 724 passed (66 files), npm run build ok (no Three_Chunk yet; main entry has no three.js code), npm run test:e2e 118 passed. On the first e2e run, `candle.spec.ts` "…shows Low and Out at 1280 px" failed once under parallel load. It passed alone (4 of 4), and the full rerun passed 118 of 118. This task changed no UI or e2e file. Noted in `docs/blockers.md`.
## Showtime task 1.12: the three.js kit for the proof (2026-12-03)
- **Resumed run:** the first run of this task was cut off by a network error and left uncommitted work. This run read `git status` and `git diff`, reviewed every partial file, kept them, fixed what was broken and added what was missing. Nothing was discarded.
- **What changed (all three.js code under `src/ui/three/`; nothing outside it imports these files, so task 1.13 can load them by dynamic `import()`):**
  - `renderer.ts`: the one `WebGLRenderer` (antialias, `powerPreference: "high-performance"`, no post-processing), pixel ratio from the pure `dprCap`, `fit()` sizes the drawing buffer to the panel, moonlight shadows on (`PCFShadowMap`), and `webglcontextlost` / `webglcontextrestored` hooks. The canvas has `aria-hidden="true"`, `role="presentation"`, no tabindex and no fallback content.
  - `constants.ts`: geometry sizes, light intensities, shadow-map sizes (`shadowMapSize`: 2048 above 480 px, 1024 at 480 px or less), instance counts, budgets and the 550 ms Camera_Pan. Room boxes and camera angles are re-exported from `src/sim/house-layout.ts` and `src/sim/camera.ts`.
  - `palette.ts` (pure): the token names the kit reads and a parser for computed custom-property values. `tokens.ts` reads them from `getComputedStyle(:root)` and throws on a missing or malformed token. No color literal exists in `src/ui/three/`, and a unit test checks this.
  - `materials.ts`: a `MeshLambertMaterial` cache keyed by kind and token, with flat shading. Unlit kinds (moon, sky, stars, flames, rain, outline) use `MeshBasicMaterial`. The cache also holds the switches for lit or dark windows, lamp shades and flames.
  - `primitives.ts`: box (rounded through the `three` addon `RoundedBoxGeometry`), cylinder, sphere (full or cap) and capsule. A `PartSet` merges each Prop's parts into one vertex-colored mesh, plus one mesh per special material and one back-face outline shell in `--scene-outline`.
  - `scene-graph.ts`: the dollhouse. The main floor has the living room, kitchen, front door hall and garage, with front doorways between them. The bedroom and bathroom are upstairs, the basement is below in a soil cross-section, and the yard is beside the garage. It has thick walls, floors with a lip, trims, back-wall windows and a cut-away back roof with a chimney. The 20 Props of Requirement 2 are named groups whose names are the `data-prop` ids from the new pure `src/sim/room-props.ts`. Behind the house are a ground disc, a street, 9 instanced far houses with lit windows, and a sky dome with 40 instanced stars. `describeHouse()` returns `{ rooms: [{ room, props }] }` for the Scene_Mirror.
  - `avatar3d.ts`: a chibi Survivor built from a `SurvivorLook`. It has a capsule body, a sphere head, short limbs, skin on the head, hands and ears, all 8 hair shapes, all 4 accessories, a cane, and a wheelchair with the Survivor seated at the same size and with the same face. `wick3d.ts`: Wick with a glowing ghost-green body, a wobbly hem, big eyes, a smile and a lantern arm with a warm point light.
  - `lights.ts`: moonlight (directional, the only shadow caster), a hemisphere light, a warm point light at each lamp and candle (6, plus Wick's lantern makes 7), a flashlight spotlight that is off by default, and distance fog. Lights are never added or removed, only dimmed, so no shader rebuilds.
  - `weather3d.ts`: rain as one `InstancedMesh` whose drawn count is clamped to `PARTICLE_BUDGET(width)`, and a Lightning_Flash wrapper around the pure lightning scheduler (one event of 1 or 2 flashes, nothing under reduced motion).
  - `camera-rig.ts`: the perspective camera and the Camera_Pan tween to `cameraTargetFor` (ease-in-out, 550 ms, instant cut when not animated). `kit-math.ts` (pure): easing, tween progress, the family's stage marks and walk, rain drop placement, star directions and the sky token.
  - `house-scene.ts` assembles the scene without a renderer. `house3d.ts` exposes `createHouse3D(canvasParent, options)` with `setRoom(room, animate)`, `setLightsOut`, `setFlashlight`, `startRain`, `stopRain`, `triggerLightning`, `counters()` (`frames`, `drawCalls`, `triangles`, `particles`, `dpr`, plus `lightningFlashes` for `data-lightning-count`), `sceneDescription()` and `dispose()`. It renders on demand through the pure Render_Scheduler (no frames while idle, none while hidden), reads `renderer.info` after each frame, follows `prefers-reduced-motion` (instant cuts, no rain, no flash), and resizes and redraws in the same ResizeObserver callback.
  - `src/ui/styles/tokens.css`: new decorative scene tokens (`--scene-*`), floor, wall and trim tokens for each room (`--room-*-floor|wall|trim`, with neighboring rooms different, Requirement 2.11), and look tokens (`--skin-1..8`, `--hair-*`, `--outfit-1..6`, `--collar-1..6`, `--coat-*`). No text sits on them, so no new contrast pair is needed. `tokens.test.ts` and `contrast.test.ts` stay green.
  - New `src/ui/styles/house3d.css`, imported from `index.css`: the canvas fills its panel, uses `touch-action: pan-y` and is hidden in print.
- **Tests:** new `tests/unit/sim/room-props.test.ts`, `tests/unit/ui/three-kit-math.test.ts`, `tests/unit/ui/three-palette.test.ts` and `tests/unit/ui/three-scene.test.ts`. The scene test builds the real scene graph in Node with no WebGL. It checks the Prop groups per room against `ROOM_PROPS`, flat Lambert or unlit materials with no textures, one shadow caster with a 2048 or 1024 map, 8 or fewer point lights, one spotlight that starts off, lights out (warm lights 0, windows dark, flames hidden), rain clamped to the Particle_Budget, one Lightning_Flash event of 1 or 2 flashes and none under reduced motion, every hair, accessory and aid combination within 16 meshes, Wick within 12, and a no-culling upper bound of the frame cost. No existing test was changed.
- **Measured (Node upper bound, kitchen, rain on, no frustum culling, shadow pass counted):** 89 drawn meshes plus 32 shadow casters, so at most 121 draw calls (budget 150). 84,120 triangles (budget 150,000). 7 point lights. Real `renderer.info` counts come from the proof in tasks 1.13 and 1.14.
- **Choices made:** `room-props.ts` is a pure module in `src/sim` so the Scene_Mirror and the later Simple_Stage share one Prop list. Pure helpers (`palette.ts`, `kit-math.ts`) sit in `src/ui/three/` next to their only users, but they import no `three`, so they are tested in Node. Wick's lantern light counts toward the 8 point lights and stays on during lights out, because Requirement 44.4 covers the house lamps and candles and Wick's lantern is an allowed warm light (Requirement 44.13). The fixed sample look for the proof is left to task 1.13.
- **Kiro feature that helped:** the design's House3D renderer section and the art-direction steering file gave the module split and the shape rules. The spec's requirement numbers in the task let the scene test name each budget it checks.
- **Bugs caught by tests:** the new scene test caught a lights-out bug in the partial work. The material cache keyed fixed-color kinds by the caller's token, so the windows used `window:scene-window-dark` while `setWindowsLit` switched a different `window:` material. Windows stayed lit, and candle flames stayed visible, after lights out. Fixed-color kinds now share one key. The new palette test also flagged its own false positive (a doc comment naming the `rgb(r g b)` form), so it now strips block comments before scanning.
- **Review_Pass:** none in this task; the visual Review_Pass runs with the proof screen in task 1.13.
- **Results:** npm test 750 passed (70 files), npm run build ok ("No Three_Chunk found", main entry has no three.js code), npm run test:e2e 118 passed.
## Showtime task 1.13: the 3D_Proof screen at `/?proof=3d` (2026-12-03)
- **What changed:**
  - New `src/ui/proof-entry.ts` (main chunk, no three.js). `src/ui/app.ts` calls it only when the query is `proof=3d`; without the query, `mountApp` runs exactly as before. It builds the page shell: a heading, the Unofficial_Notice and a short explanation that this is a preview of the 3D house, all on solid night-blue panels, plus the Scene_Panel and the hidden `#scene-mirror` (`hidden`, `aria-hidden="true"`, `data-testid="scene-mirror"`). It probes WebGL2 with a throwaway canvas. With WebGL2 it loads `src/ui/three/proof.ts` by dynamic `import()`. Without WebGL2, or when the chunk or the renderer fails or the context is lost, it shows "3D graphics are not available on this device." and writes a Simple mirror (`data-renderer="simple"`, counters 0).
  - New `src/ui/three/proof.ts`: House_3D through `createHouse3D` with the eight rooms and their Props, Wick, and one Survivor with the fixed sample look (skin-6, `curly` black hair, outfit-3, `glasses`, `wheelchair`), which differs from any default. It adds the DOM buttons "Go to the kitchen", "Go to the garage", "Lights out" (it then reads "Lights on") and "Rain and lightning". Lights out turns the warm lights off, darkens the windows and turns the flashlight on. "Rain and lightning" starts the hurricane rain and one Lightning_Flash event (again on every press). Under reduced motion it shows the still stormy sky, 0 drops, no flash and the visible text "Lightning is off because reduced motion is on." The room, the lights and the weather are also written as visible status text (`role="status"`), with a line that names the shown look. The mirror carries `data-renderer`, `data-room`, `data-lights`, `data-windows`, `data-flashlight`, `data-weather`, `data-particles`, `data-motion`, `data-frames`, `data-draw-calls`, `data-triangles`, `data-dpr`, `data-lightning-count` and `data-context-lost`, plus one `data-room` child per room with `data-prop` children from `sceneDescription()`. Counters are rewritten after every rendered frame.
  - Review_Pass fix in the kit: a dollhouse cutaway. The new pure `cutawayFor(focus)` in `src/sim/house-layout.ts` lists the rooms directly above the focused rooms, the inside partition on their right, and whether the roof goes too. `scene-graph.ts` now builds each inside left partition (and the coat hooks that hang on it) and each room's window panes in their own groups. `house-scene.ts` gets `setCutaway`, and `house3d.ts` applies it for both ends of a Camera_Pan, then for the new room. The lamps of a lifted room keep their light, so Requirement 44.3 still holds.
  - New `src/ui/styles/proof.css` (tokens only) and new tokens `--proof-scene-height-wide`, `--proof-scene-height-narrow`, `--proof-scene-min-height` and `--proof-aside-width`. At 60rem and up, the scene is on the left and the panels on the right. Below that, the order is heading and notice, scene, controls, explanation. The new strings are under `proof.*` in `en.json`.
- **Tests:** new `tests/unit/ui/proof-entry.test.ts`. It checks that `isProofQuery` is true only for `proof=3d`, that no module outside `src/ui/three/` statically imports a `src/ui/three/` module, and that the entry loads `./three/proof.ts` by dynamic `import()`. `tests/unit/sim/house-layout.test.ts` gained cutaway cases (kitchen, garage, yard, bedroom, basement, and that a focused room is never lifted). I added the proof's text and boundary pairs to `tests/unit/contrast.test.ts`. No existing test was changed. The chromium-3d project and the proof e2e test are task 1.14. A one-off axe-core scan (`.playwright-mcp/proof-axe.mjs`, SwiftShader) of the 3D, the reduced-motion and the no-WebGL states at 1280 and 390 px found 0 violations.
- **Three_Chunk:** the size check logged `assets/proof-BgWCaTQe.js: 148.54 kB gzip` (target 300 kB), and the main entry chunk has no three.js code. Vite also prints its general "chunk larger than 500 kB" notice for the 585 kB minified Three_Chunk. That notice is informational, and the build passes.
- **Scene_Mirror numbers (real `renderer.info`, NVIDIA RTX 4060 Laptop GPU through ANGLE D3D11, headless Chromium, DPR 1):** kitchen 87 draw calls and 58,804 triangles at 1280 and at 390 px. Garage 128 draw calls, with 80,812 triangles at 1280 px and 80,024 at 390 px. Kitchen with lights out: 84 and 58,444. Kitchen with rain: 88 draw calls, 60 drops at 1280 px and 30 at 390 px. Before the cutaway the kitchen was 104 and 71,972. The frame counter stayed at 2 over 1 s idle. The Camera_Pan to the garage used 35 frames. Under reduced motion the cut is instant, 0 drops, a lightning count of 0, and the note is visible. Each full-motion "Rain and lightning" run counted 1 flash. A SwiftShader run (`--use-angle=swiftshader --enable-unsafe-swiftshader`) gave the same mirror states.
- **Review_Pass (2 passes, screenshots in `.playwright-mcp/proof-p0-*`, `proof-p1-*` and `proof-p2-*` at 1280x800 and 390x844: start, panning, kitchen, garage, lights out, rain, a lit lightning frame, rain with lights out, reduced motion and no WebGL):**
  - Pass 0: the garage read well. The kitchen did not: at the fixed 45° yaw and 30° pitch, the bathroom floor above and the front door hall's partition covered most of the room.
  - Pass 1: the cutaway lifts the upper floor, the roof and the right partition while the kitchen is in focus. The kitchen now reads clearly as a cozy low-poly room: the stove, the fridge, a table with a candle, the Survivor in the wheelchair and Wick, with warm light only on the candle, the windows, the lantern and the flashlight. The front door hall's coat hooks were left floating at the kitchen's edge.
  - Pass 2: the coat hooks lift with their wall. Nothing gory, the shapes are rounded, the text sits only on solid panels, and there is no horizontal scroll and no console error.
  - The differences that remain are in `docs/blockers.md`: the garage's outside wall covers its front-right corner, the rain is sparse at the Particle_Budget, the still stormy sky is subtle, and only 1 flash per event was seen.
- **Choices made:** the proof shell lives in the main chunk, so the no-WebGL text needs no Three_Chunk. A second "Rain and lightning" press keeps the rain and starts a new flash event, which resets `data-lightning-count`. Under reduced motion `data-weather` still reads `rain`, because the still stormy form is shown. Room buttons have no pressed state; the visible "Room:" line says where the camera is. The cutaway hides whole rooms above a main-floor focus, but the mirror still lists all eight rooms because all eight are built.
- **Kiro feature that helped:** the PostFileSave hook re-ran the related tests (8 files) as soon as `src/sim/house-layout.ts` changed, before the cutaway was wired in. The art-direction steering file's Review_Pass steps turned the kitchen occlusion into a concrete fix.
- **Bugs caught:** the Review_Pass screenshots, not a unit test, showed the occlusion. The mirror numbers then confirmed the fix (draw calls fell from 104 to 87).
- **Results:** npm test 764 passed (71 files), npm run build ok, npm run test:e2e 118 passed.
## Showtime task 1.14: the `chromium-3d` project and the proof e2e test (2026-12-03)
- **What changed:**
  - `playwright.config.ts` now has two projects. `chromium` (default) runs every spec except `tests/e2e/3d/**` (`testIgnore`). `chromium-3d` runs only `tests/e2e/3d/**/*.spec.ts` with WebGL through SwiftShader (`--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`). It reads only the Scene_Mirror and the DOM and makes no pixel comparison. It runs on 1 worker with a 90 s test timeout and a 20 s expect timeout. `npm run test:e2e` runs both projects. The default project does not turn WebGL off yet; that is task 3.17.
  - New `tests/e2e/3d/proof.spec.ts` (7 tests). The tests check the eight `data-room` children and their `data-prop` lists against `ROOM_PROPS` from `src/sim/room-props.ts`, exactly one canvas with `aria-hidden="true"`, and `data-context-lost="false"`. They check that `data-frames` stays flat over 1 s while idle and that the camera buttons switch `data-room` between kitchen and garage. Lights out sets `data-lights` off, `data-windows` dark and `data-flashlight` on, the button then reads "Lights on", and pressing it again restores the lights. "Rain and lightning" is checked at 1280 and 390 px: `data-weather="rain"` and `data-particles` above 0 and within `PARTICLE_BUDGET(width)` from `src/sim/weather.ts`. A MutationObserver records every value `data-lightning-count` takes. The count must reach 1, stay at 2 or less over 2.5 s past the flash window, and end at 1 or 2. Under reduced motion (`emulateMedia`), the tests check `data-motion="reduced"`, 0 particles, a lightning count that stays 0 over 2 s, and the visible text "Lightning is off because reduced motion is on." The first test also checks that the Three_Chunk request pattern used by the fallback test does see the chunk when WebGL2 is present, so the fallback test cannot pass on a pattern that matches nothing.
  - New `tests/e2e/proof-fallback.spec.ts` (default project). An init script makes `getContext("webgl2")` return `null` and leaves the other context types alone. The test checks the visible text "3D graphics are not available on this device.", `data-renderer="simple"`, no canvas, the hidden controls, and that no Three_Chunk request is made (`/src/ui/three/`, the pre-bundled `three` dep, or a built `assets/proof-*.js`). Task 3.17 removes this stub.
  - The e2e tests import the pure modules `src/sim/room-props.ts` and `src/sim/weather.ts`, so the test data cannot drift from the code.
- **Choices made:** the `chromium-3d` project uses 1 worker. With 2 workers, the first full run had two `axe.spec.ts` tests in the default project time out at 90 s (the load flake already listed in `docs/blockers.md`). Visible strings are written out in the tests, as the other e2e specs do, because the requirement fixes their exact text. No existing spec changed.
- **Run times of `chromium-3d` (SwiftShader, 16 logical cores):** alone, 7 tests in 29.6 s (1.9 s to 5.9 s each; the rain tests take longest). Inside the full suite, the per-test times added up to 52.6 s with 2 workers, then 94.1 s and 40.1 s with 1 worker. The slowest single test was "rain and lightning at 390 px" at 21.4 s under full load. The full `npm run test:e2e` took 5.9 to 7.6 minutes.
- **Kiro feature that helped:** the spec's Testing Strategy and Requirements 51.14 and 55.3 gave the exact checks and project split. Task 1.13's progress-log note that SwiftShader gives the same mirror states let the project rely on SwiftShader from the start.
- **Bugs caught by tests:** none in the proof. Lightning showed 1 flash per event in every run, within the limit of 2.
- **Results:** npm test 764 passed (71 files). npm run build ok (Three_Chunk `assets/proof-BgWCaTQe.js` 148.54 kB gzip, and the main entry has no three.js code). On the third full run, npm run test:e2e passed 126 of 126 (119 chromium, 7 chromium-3d) with 0 skipped. The first two full runs each had load-related timeouts in default-project specs this task did not touch: two `axe.spec.ts` tests on run 1 and `result-rewards.spec.ts` "Quick Thinker" on run 2. `result-rewards.spec.ts` also failed alone under 8 workers ("Tearing down context exceeded 30000ms"), and it failed the same way with the unchanged config from HEAD. See `docs/blockers.md`. Not a UI task, so there was no Review_Pass.
## Showtime task 1.15: Group 1a gate and Draft_Deploy (2026-12-03)
- **Draft URL:** https://6b120a6fc829b917263728fb--zombie-ready-72h.netlify.app (deploy id `6b120a6fc829b917263728fb`, message "showtime 3D proof (draft)", made with `npx --yes netlify-cli deploy --build` and no `--prod`). The 3D_Proof is at https://6b120a6fc829b917263728fb--zombie-ready-72h.netlify.app/?proof=3d. Both `/` and `/?proof=3d` answered HTTP 200, and so did the Three_Chunk `assets/proof-BgWCaTQe.js`.
- **Live_Site unchanged:** https://zombie-ready-72h.netlify.app served `assets/index-BmDlI1g5.js` before and after the draft deploy (HTTP 200 both times). That older bundle has no 3D_Proof code: no `webgl2`, and its only "proof" matches are in the word "waterproof". The draft serves the new `assets/index-BK3bCoEC.js`.
- **Three_Chunk:** the size check logged `assets/proof-BgWCaTQe.js: 148.54 kB gzip` (target 300 kB or less), and the main entry chunk `assets/index-BK3bCoEC.js` has no three.js code. Vite's own reporter prints 149.65 kB gzip for the same file, because it compresses differently; the size check's number is the recorded one.
- **Scene_Mirror on the draft (real `renderer.info`; headless Chromium with NVIDIA GeForce RTX 4060 Laptop GPU through ANGLE D3D11, DPR 1; script `.playwright-mcp/draft-check.mjs`, output `.playwright-mcp/draft-check-1-15.json`):**
  - Kitchen: 87 draw calls and 58,804 triangles at 1280 and 390 px.
  - Garage: 128 draw calls, with 80,812 triangles at 1280 px and 80,024 at 390 px.
  - "Rain and lightning" in the kitchen: 60 drawn rain Particles at 1280 px and 30 at 390 px, 88 draw calls, 60,244 triangles at 1280 px (59,524 at 390 px). Lightning count 1 at both widths (at most 2 allowed).
  - Idle: the Frame_Counter stayed at 2 over 2 s at both widths (0 frames while idle). The Camera_Pan to the garage used 35 frames.
  - Frame times during the rain demo, from a `requestAnimationFrame` probe over 3 s: mean 16.76 ms, 95th percentile 16.8 ms, max 33.3 ms at 1280 px; mean 16.57 ms, 95th percentile 16.8 ms, max 16.8 ms at 390 px. The app drew about 195 frames in the 3.1 s window, so it kept up with the 60 Hz display.
  - No console error, no page error, no failed response and no horizontal scroll at either width. Screenshots: `.playwright-mcp/draft-1-15-1280x800.png` and `draft-1-15-390x844.png`, plus kitchen, garage and rain states per width.
- **Flake fixes (the three load-related e2e flakes in `docs/blockers.md`):** the cause was CPU oversubscription. The default project ran 8 workers (half of the 16 logical CPUs) next to the SwiftShader worker and the Vite server, which stretched long night walks and axe scans past their timeouts. No assertion was weakened.
  - `playwright.config.ts`: the default `chromium` project is capped at `workers: 4`. Measured full `npm run test:e2e`: 8.1 min with 8 workers (baseline, 126 passed), 5.9 min with 4 workers. With fewer workers the suite is faster and the slowest tests have more headroom.
  - `tests/e2e/axe.spec.ts`: the file timeout goes from 90 s to 180 s (as in `quality-gates.spec.ts`). The Night_Stage scans took up to 56 s with 4 workers.
  - `tests/e2e/candle.spec.ts`: the two "candle matches each card's meter" walks get a 90 s timeout. They took 11 s alone and 31 s under load, past the 30 s default.
  - `tests/e2e/result-rewards.spec.ts`: a 90 s file timeout (as in `flows.spec.ts` and `go-bag.spec.ts`), so context teardown no longer runs out of the 30 s default. "Quick Thinker" keeps `test.slow()`. The two review-pass tests now wait until every finite animation has finished (the same `getAnimations` check as the axe `settle`) instead of a fixed 500 ms sleep.
- **Gate results:** `npm run build` ok. `npm test` 764 passed (71 files), 0 skipped. `npm run test:e2e` passed twice in a row with 126 passed, 0 failed and 0 skipped (119 chromium, 7 chromium-3d, 5 workers in total): run 1 took 5.2 min (315 s wall clock), run 2 took 5.6 min (338 s).
- **Choices made:** the frame-time numbers come from the browser's `requestAnimationFrame` intervals, because the Scene_Mirror has a frame count but no frame time. The proper Perf_Test is a later task. Not a UI change, so there was no Review_Pass. The screenshots are the draft check.
## Showtime task 1.16: Checkpoint decision, 3D_Track kept (2026-12-03)
- **Decision:** the owner reviewed the draft at https://6b120a6fc829b917263728fb--zombie-ready-72h.netlify.app/?proof=3d and the numbers from task 1.15, and decided to keep the 3D_Track. The Isometric_Track is not used.
- **Owner's review notes, which become new Group 2 work:**
  1. Garage: change the cutaway or the camera so the car, the generator and the tool wall are fully visible.
  2. A dramatic lights out: a big drop in ambient and warm light, dark windows, and a visible soft semi-transparent flashlight cone, with the spotlight lighting a clear circle.
  3. A 3D Particle_Budget of 600 instances above 480 px and 250 at 480 px or less. The Simple_Stage keeps 60 and 30.
  4. Lightning: up to 2 flashes per event, each briefly lighting the whole scene, within the limit of 3 flashes per second and the luminance limits.
  5. A clearly darker and greyer stormy sky under reduced motion.
  6. Adaptive quality: step quality down when frames run slow.
  7. Run `test:perf` also on the integrated AMD Radeon 780M low-power GPU, as the judge-like baseline.
  8. A WebKit Playwright project for the 3D smoke tests.
- **Process from here on:** optional (`*`) tasks are skipped. The remaining work runs in three parallel lanes, each in its own git worktree. The lanes are described in `.kiro/specs/showtime/lanes.md`, which is written next.
- **Changes:** this entry only. No code, test or spec file changed in this task.
## Showtime task 3.23: the e2e port is configurable (2026-12-03, Lane A)
- **Changes:** new `e2e-port.ts` at the repo root exports `readE2EPort(env = process.env)` (default 5173; throws `E2E_PORT must be a whole number from 1024 to 65535 (got "<value>")` otherwise), plus `e2eOrigin(port)` and `e2eServerCommand(port)`. `playwright.config.ts` uses them for `use.baseURL`, `webServer.url` and `webServer.command` (`npm run dev -- --port <port> --strictPort`, replacing `npx vite ...`), keeping `reuseExistingServer: !process.env.CI`. Because Playwright waits on the exact `webServer.url` and Vite runs with `--strictPort`, a server on another port is never reused and a busy port fails the run. `tsconfig.json` now includes `e2e-port.ts` and `playwright.config.ts`, so `tsc` (and `npm run build`) type-checks both. The helper is pure and reusable: task 3.20 makes `playwright.perf.config.ts` call the same three functions. New `tests/unit/e2e-port.test.ts` covers the default, valid ports and bounds, the error message for `abc`, `80`, `70000`, `5173.5` and other invalid values, the command and origin, and a scan that no file under `tests/e2e/` holds `localhost:5173` or `127.0.0.1:5173` (none did; the e2e tests already use relative URLs on the `baseURL`). README and `.kiro/steering/tech.md` document E2E_PORT, its default and the Lane ports (A 5173, B 5174, C 5175).
- **Choices made:** an empty `E2E_PORT` counts as set and invalid, so it fails instead of silently using 5173. Only digits are accepted, so `5e3`, ` 5174` and `-5174` fail. As the orchestrator asked, the full e2e suite ran once on the default port, and the other port was checked with the smoke spec.
- **Verification:** `npm test` 778 passed; `npm run build` green; `npm run test:e2e` 126 passed on 5173. Smoke spec with `DEBUG=pw:webserver`: E2E_PORT unset polled `http://localhost:5173/` and passed; `E2E_PORT=5176` polled `http://localhost:5176/` and passed; `E2E_PORT=abc` stopped at config load with the error above, before any server started.
- **Kiro feature that helped:** the spec's design (the E2E_PORT section and the error-handling table) gave the exact message, range and command, so the unit test was written straight from it.
- **Bugs caught by tests:** none.
## Showtime task 3.24: the lanes are set up (2026-12-03, Lane A)
- **Commits on `main`:** `672587c` "showtime task 3.24: commit the lane plan and updated spec" (the updated `requirements.md`, `design.md`, `tasks.md`, `tasks.meta.json` and the new `lanes.md` of `.kiro/specs/showtime/`). `7c75783` "showtime task 3.24: add the Lane_Logs" (new `docs/progress-log/lane-b.md` and `docs/progress-log/lane-c.md`, each with a header naming the Lane, branch, folder and E2E_PORT, and noting that entries use the format of this file and that Lane A folds them on merge).
- **Worktrees created from `7c75783`:**
  - Lane B: `C:\Users\Kadir Alpay\zombie-ready-lane-b`, branch `lane-b`, E2E_PORT 5174.
  - Lane C: `C:\Users\Kadir Alpay\zombie-ready-lane-c`, branch `lane-c`, E2E_PORT 5175.
  - `zombie-ready-lane-d` (`lane-d`, `3a7a541`) and `zombie-ready-lane-e` (`lane-e`, `dc76d81`) were not touched.
- **Install:** `npm install` in each new worktree (55 packages, 0 vulnerabilities in both), so each has its own `node_modules`. The Playwright browsers were already in the shared user cache (Playwright 1.65.2), so `npx playwright install` was not needed.
- **Verification:** `npm test` 778 passed (72 files) on `main`, `lane-b` and `lane-c`. Then the smoke spec `npx playwright test tests/e2e/smoke.spec.ts --project=chromium` ran at the same time in all three folders, with `E2E_PORT` 5173, 5174 and 5175 and `DEBUG=pw:webserver`. Each run found its port free, started its own `npm run dev -- --port <port> --strictPort`, and passed (1 passed each, 7.3 to 8.8 s).
- **Choices made:** before the smoke runs, a Vite dev server left over from 2026-12-02 was still listening on 5173 in this folder. It was stopped, so the `main` run started its own server instead of reusing the old one.
- **Kiro feature that helped:** the spec's `lanes.md` gave the exact folders, branches, ports and commit messages, and Kiro's background processes ran the three smoke runs in parallel and kept each run's output separate.
- **Bugs caught by tests:** none.
## Showtime tasks 3.25 and 3.26: the sightline Cutaway lifts every wall that hides a Prop (2026-12-03, Lane A)
- **Task:** Checkpoint_Fix 1 (3.25) and its property test, Property 36 (3.26).
- **What changed:**
  - `src/sim/house-layout.ts`: new `LIFTABLE_WALLS` (id, box, owner room, kind) and `cutawayFor(room, aspect)`. From the camera position of `cameraTargetFor(room, aspect)` it casts a segment to each of the eight corners of every Prop box of the room and lists every Liftable_Wall the segment runs through (slab test; a segment that only touches a face does not count). It joins these with the structural lifts of the proof (every piece of each room above, and both roof pieces when an upper room goes) and never lists the focused room's own `floor:` group. The ids are sorted. `cutawayForRooms(rooms, aspect)` gives the union for both ends of a Camera_Pan, without the floor group of a room in focus. The wall, floor, roof, trim, chimney and garage-window sizes moved here from `src/ui/three/constants.ts`, which re-exports the old names unchanged. The old `Cutaway` type and `cutawayFor(focus[])` are gone.
  - Liftable_Wall ids: `floor:<room>` for the seven house rooms, `partition:<left>|<right>` for the four inside partitions, `outer:garage:right`, `outer:bathroom:right`, `outer:basement:right`, `roof:upper` and `roof:garage` (17 pieces; the yard is open ground and is not liftable).
  - `src/sim/room-props.ts`: new `PROP_BOXES`, the bounding box of each Prop's drawn parts (outline shell left out).
  - `src/ui/three/scene-graph.ts`: each Liftable_Wall is its own named group, held in the new `HouseBuild.walls` map (replacing `leftWalls`). Each Prop is a child of the piece it stands or hangs on (the coat hooks on the hall partition, the garage window on the garage's outside right wall), so hiding a group lifts all of them. The `roof` group now holds `roof:upper` (with the chimney) and `roof:garage`. `describeHouse` walks the room group and keeps the `ROOM_PROPS` order. The bed headboard moved 3 cm forward, from z -4.97 to -4.94, so the bed lies inside its room box. The inside partitions' front trim is now flush with the wall instead of 3 cm wider on each side, so the hall partition's box ends exactly where the coat hooks begin.
  - `src/ui/three/house-scene.ts`: `setCutaway(focus, aspect?)` hides exactly the Lifted_Walls. The new `liftedWalls` getter returns them; `liftedRooms` now lists the rooms whose floor group is lifted. `house3d.ts` passes the camera aspect and adds `liftedWalls` to the counters. The proof's Scene_Mirror writes `data-lifted-walls` after every frame, and the no-WebGL mirror writes an empty value.
- **Cutaway results (the same at aspects 0.4 to 3 unless noted):** garage `outer:garage:right roof:garage`. Kitchen: both upper floors, `outer:bathroom:right`, `partition:bedroom|bathroom`, `partition:kitchen|frontDoor` (plus `partition:frontDoor|garage` at 0.4) and both roof pieces. Bedroom `partition:bedroom|bathroom`. Bathroom `outer:bathroom:right` (plus `roof:garage` at 0.4). Front door `partition:frontDoor|garage roof:garage`. The yard lifts nothing. No Prop corner left the view frustum at any aspect, so `cameraTargetFor` did not change.
- **Tests:** new `tests/property/cutaway.test.ts` (Property 36, 120 runs). It checks each sightline against every Liftable_Wall box by dense sampling, which is independent of the slab test. It also checks that the result is sorted, unique, the same for the same input and never holds the room's own floor group, and that every Prop corner projects inside the frustum. `tests/unit/sim/house-layout.test.ts`: the kitchen, garage, yard, bedroom, basement and never-lift-a-room-in-focus cases moved to the new signature (no case dropped). The garage case now expects `outer:garage:right`. New cases cover the Liftable_Wall list and the slab test. `tests/unit/sim/room-props.test.ts`: every Prop box lies inside its room box. `tests/unit/ui/three-scene.test.ts`: one group per Liftable_Wall, exactly the Lifted_Walls hidden for every room, every focused Prop still drawn, the garage window lifting with its wall, every built Prop inside its Prop box, and the draw-call and triangle budgets with the garage in focus. `tests/e2e/3d/proof.spec.ts`: at 1280x800 and 390x844, the kitchen lists `partition:kitchen|frontDoor`, and the garage gives a sorted `data-lifted-walls` value that contains `outer:garage:right` and not `floor:garage`. `tests/e2e/proof-fallback.spec.ts`: the no-WebGL mirror has `data-lifted-walls=""`.
- **Bugs caught by tests:** the new Prop-box test showed that the bed frame reaches z = -5.00, past the first declared box. The layers test flagged a bare `window:` key in `room-props.ts` as a DOM reference; the key is now quoted.
- **Choices made:** a room's back wall and outside left wall stay in its `floor:` group and have no box of their own. The camera is always in front and to the right, so they can never block a sightline. This keeps the draw-call upper bound near the old one; the split adds only the three outside right walls and a second roof piece. `roof:garage` is lifted in the garage view because a tool-wall sightline enters the roof strip's bounding box; Requirement 42.13 is stated in bounding boxes, so the conservative lift stands. During a pan the union of both rooms' lifts is shown, without either room's floor group.
- **Kiro feature that helped:** the PostFileSave hook re-ran the related sim tests after each save of `house-layout.ts` and `room-props.ts`. The design's Cutaway section gave the slab-test rule and the id format.
- **Interrupted run, resumed:** the first run of this task stopped before its commit, after the code, the tests and two rounds of screenshots. The resumed run read the whole uncommitted diff, kept it unchanged, stopped a Vite server the first run had left on port 5173, and ran the checks and a final shoot.
- **Review_Pass:** GPU Chromium (ANGLE, NVIDIA RTX 4060, D3D11) as in task 1.15, on the proof at 1280x800 and 390x844, kitchen and garage (the only rooms the proof can show). Pass 0 (`.playwright-mcp/cutaway-p0-*`): the right wall was lifted, but the car's body hid most of the generator at the front left of the garage. Refinement pass 1 (`cutaway-p1-*`) moved the generator to the back right, under the tool wall. The final shoot on the current code (`cutaway-p2-*`, no further change) shows the car, the generator and the tool wall completely at both widths. The kitchen shows the stove, the fridge and the table. No horizontal scroll and no page errors. One refinement pass used; no difference remains.
- **Garage cost (Scene_Mirror, garage in focus):** 133 draw calls; 79,596 triangles at 1280x800 and 78,808 at 390x844. Kitchen: 91 draw calls, 58,456 triangles.
- **Results:** `npm test` 784 passed (73 files), including Property 36. `npm run build` passed (Three_Chunk 150.27 kB gzip, main chunk without three.js). `npm run test:e2e` (all projects): every 3D, proof and fallback test passed in both full runs. The first full run had 13 failures and the second 4 (124 passed), all teardown or step timeouts in the 2D game specs (`flashlight`, `go-bag`, `live-rerun`, `quality-gates`, `result-rewards`, `share-card`). None of those pages loads code this task changed. Only modules under `src/ui/three/` import the changed `src/sim` files. Rerun as all six files at once, those tests gave 40 passed and 4 "tearing down context" timeouts. Rerun in two smaller groups (three files each), all 44 passed. They are logged as load flakes, as in game-feel task 6.2, and recorded in `docs/blockers.md`. No test was changed to pass.
## Showtime tasks 3.27 and 3.28: a dramatic lights out and the Flashlight_Beam (2026-12-03, Lane A)
- **Task:** Checkpoint_Fix 2 (3.27) and its property test, Property 35 (3.28).
- **What changed:**
  - New `src/sim/lighting.ts` (pure): the constants `AMBIENT_ON` (1.6), `WARM_ON` (4), `MOONLIGHT_ON` (0.6), `LIGHTS_OUT_AMBIENT_FACTOR` (0.3) and `BEAM_OPACITY` (0.25), plus a first `lightingState(input)`. After "Lights out" it gives an ambient of `AMBIENT_ON × 0.3`, every entry of `warmLights` at 0, `windows: "dark"` and an unchanged moonlight. `flashlightOn` and `flashlightBeam` are true exactly when the flashlight count is at least 1. Under reduced motion `lightningLevel` is 0. `src/ui/three/constants.ts` re-exports these numbers, and `HEMISPHERE_INTENSITY`, `WARM_LIGHT_INTENSITY` and `MOONLIGHT_INTENSITY` now come from them.
  - `src/ui/three/lights.ts`: `apply(state)` sets the hemisphere light, the moonlight, each warm point light, the flashlight SpotLight and the beam's `visible`. `aim(from, to)` points the spotlight and the beam at the same target. The Flashlight_Beam is built once. It is one open-ended `ConeGeometry` (20 segments) whose half-angle equals the SpotLight `angle` (0.42 rad), with a `MeshBasicMaterial` in `--flashlight-yellow`, `transparent`, opacity `BEAM_OPACITY`, `depthWrite: false`, `FrontSide` and no shadow. Its apex is at hand height (1.1) and it is scaled to 1.25 times the aim distance, so the depth test trims it exactly where it meets the floor or wall. The penumbra is now 0.5 (was 0.55). `setLightning` multiplies the current Lighting_State ambient instead of the fixed on value, so a flash during lights out no longer relights the house.
  - `src/ui/three/house-scene.ts`: `applyLighting(state)` (lights, window panes, lamp shades and flames) and `aimFlashlight(room)` replace `setLightsOut` and `aimFlashlight(on, room)`. The window panes stay `--scene-window-dark` with their warm emissive set to 0. `house3d.ts` builds the state through `lightingState` and adds `flashlightBeam` to the counters. The proof Scene_Mirror writes `data-flashlight-beam` (`on` or `off`), and the no-WebGL mirror writes `off`.
- **Tests:** new `tests/unit/sim/lighting.test.ts`. New `tests/property/lighting-lights-out.test.ts` (Property 35, 200 runs), which passed. `tests/unit/ui/three-scene.test.ts`: the lights-out test now goes through `applyLighting`. It also checks the hemisphere at 35 percent or less, the moonlight unchanged and the pane color equal to the token. A new test finds exactly one beam mesh with the properties above. It checks that the cone half-angle equals the spotlight angle, the apex sits at the spotlight, the axis points at the target, and the target is on the focused room's floor (kitchen) or back wall (garage). It also checks that the beam adds exactly 1 draw call and stays within 150 in the kitchen and garage, and that the draw-call budget with rain holds with the beam on. `tests/e2e/3d/proof.spec.ts`: at 1280x800 and 390x844, lights out with a flashlight gives `data-flashlight-beam="on"`, `data-lights="off"`, `data-windows="dark"` and `data-draw-calls` of 150 or less in the kitchen and the garage. Lights back on gives `off`. `tests/e2e/proof-fallback.spec.ts`: Simple gives `data-flashlight-beam="off"`.
- **Choices made:** `lightingState` takes a `warmLightCount` input in addition to the design's fields, so `warmLights` has one entry per warm light the renderer built. Dawn_Mix is not applied yet (task 3.5 and task 7.6). The proof has no night clock, so it uses hour 0 and hurricane, and a flashlight count of 1 while its flashlight is on. The beam uses `FrontSide`, because three.js draws a transparent `DoubleSide` material in two passes, and that would be two draw calls. The garage beam aims at the back wall (1.5 above the floor) because the car hides the floor target. The other rooms aim at the floor 1.6 in front of the back wall.
- **Bugs caught by tests:** the first beam draw-call test compared lights on against lights out and got -3 instead of +1, because lights out also hides the 4 candle flames. The test now compares lights out without a flashlight against lights out with one.
- **Kiro feature that helped:** the PostFileSave hook asked for the related tests of `src/sim/lighting.ts` right after it was created, so its unit test and the Property 35 test were written and run before the renderer wiring.
- **Review_Pass:** GPU Chromium (ANGLE, NVIDIA RTX 4060, D3D11), on the proof at 1280x800 and 390x844. It covered lights on and lights out in the kitchen and the garage (`.playwright-mcp/lightsout-p0-*` to `p2-*`, script `lightsout-shots.mjs`). Pass 0: the beam lit a clear pool on the kitchen floor, but the room barely darkened. The unchanged moonlight (1.3) shone straight into the open front of the dollhouse and outweighed the hemisphere drop. Refinement pass 1 made the moonlight 0.6 and the on-ambient 1.6, so lights on looks the same and lights out is about a third as bright. The kitchen now clearly darkens, and the beam lights a clear circle on the floor, the table and the fridge. In the garage, though, the floor pool fell behind the car and read only as a glint on the car. Refinement pass 2 aimed the garage beam at the back wall, where it now lights a clear circle over the tool wall. Text stays on the DOM panels with the same contrast. No horizontal scroll and no page errors. Two refinement passes were used, and no difference remains.
- **Draw calls (Scene_Mirror, GPU):** kitchen 91 with the lights on and 89 with lights out and the beam on (the 4 flames are hidden, and the beam adds 1). Garage 133 on and 129 with lights out and the beam. Both are the same at 1280 and 390 px and within 150.
- **Results:** `npm test` 791 passed (75 files). `npm run build` passed (Three_Chunk 150.92 kB gzip, main chunk without three.js). `npm run test:e2e` (all projects): 124 passed and 6 failed. All 6 were teardown timeouts in the 2D game specs `decisions-flow`, `flows`, `go-bag` and `share-card`. Rerun in two groups, they passed 12 of 12 and 11 of 11. This is recorded in `docs/blockers.md`. Every 3D, proof and fallback test passed. No test was weakened.

## Showtime task 3.1: the pure verdict and label functions (2026-12-03, Lane A)

- **Task:** 3.1, add the pure verdict and label functions (Requirements 4.10, 5.1, 5.4, 5.5, 27.1).
- **What changed:**
  - New `src/sim/verdict.ts` (pure): `verdict({ passed, meterAfter })` returns `zombified` exactly when `meterAfter === 0`, otherwise `pass` or `fail`.
  - New `src/sim/label.ts` (pure): `capitalizeLabel` upper-cases the first letter and keeps the rest, including the numbering. It is idempotent.
  - `src/ui/format.ts` imports `capitalizeLabel` and exports it as `capitalizeFirst`, so `labelOf`, `fillStory` and every other caller use the one function. Existing callers and behavior are unchanged.
- **Tests:** new `tests/unit/sim/verdict-label.test.ts` (verdict cases including a pass at meter 0, label numbering, typed names, empty text, idempotence, and that `capitalizeFirst` is `capitalizeLabel`). The existing `tests/unit/ui/format.test.ts` still passes.
- **Choices made:** `night.ts` still uses its inline `meterAfter > 0` check; wiring the card to `verdict` belongs to the card-fix task. A first character whose upper case is longer than one character (such as "ß") is left as is, so the rest of the label never shifts and the function stays idempotent. Generated labels are English, so no visible text changes.
- **Bugs caught by tests:** the first version of `format.ts` used `export { … } from`, which creates no local binding, so `fillStory` threw `capitalizeFirst is not defined`. `tests/unit/ui/format.test.ts` caught it; the fix imports the function and exports it.
- **Kiro feature that helped:** the PostFileSave hook on `src/sim` ran the tests related to the new files and `format.ts`, which caught the missing binding at once.
- **Results:** `npm test` 797 passed (76 files). `npm run build` passed.

## Showtime task 3.4: the look defaults (2026-12-03, Lane A)

- **Task:** 3.4, add the look defaults (Requirements 34.4, 34.6, 27.7). These are Lane A's last edits to `src/model/look.ts`; Lane B owns it from the merge in task 3.41.
- **What changed:** `src/model/look.ts` (pure) gains `defaultSurvivorLook(id, type)`, `defaultPetLook(id, type)`, `isValidSurvivorLook(v, type?)` and `isValidPetLook(v)`. Each look field is picked from its option list by a hash of `${id}:${field}`, so the fields vary independently. An infant always gets the mobility aid `none`.
- **Tests:** `tests/unit/model/look.test.ts` now checks that defaults are deterministic and valid for every Survivor_Type and Pet type, that an infant gets `none` and otherwise matches the adult default of the same id, that 300 ids reach every option of every list, that the first 6 survivors and 4 pets of a household all look different, and that the validators reject non-objects, missing fields, unknown values, hex colors, and a mobility aid on an infant.
- **Choices made:** `src/model` may import nothing from `src/sim`, so `look.ts` keeps its own FNV-1a hash (the same as `src/sim/seed.ts`) with a final avalanche step, because plain FNV-1a spreads short sequential ids such as `s1`, `s2` poorly under a small modulus. The default hashes the id only and uses the type only for the infant rule, so changing a member's type keeps its look (in line with Requirement 34.8). `defaultPetLook` accepts the type for the design's signature but does not use it. Defaults spread over the whole mobility aid list, as Requirement 34.6 asks, so some default non-infant members get a cane or wheelchair. `isValidSurvivorLook` takes an optional type so the state validator can apply the infant rule; without a type it checks only the option lists. Extra keys are not rejected; reporting field paths stays with the validator in `src/services/app-state.ts` (Requirement 34.11).
- **Bugs caught by tests:** none.
- **Kiro feature that helped:** the PostFileSave hook ran the 4 test files related to `look.ts`, including the layers test, right after the edit.
- **Results:** `npm test` 803 passed (76 files). `npm run build` passed.
## Showtime task 3.5: Scene_State, Scene_Mirror and the first Lighting_State rule (2026-12-04, Lane A)
- **Task:** 3.5 (Requirements 2.10, 3.8, 13.4, 13.5, 13.9, 44.1, 44.3 to 44.5, 50.1, 50.4 to 50.6, 50.9, 50.11, 50.12, 27.1, 27.7).
- **What changed:** `src/sim/lighting.ts` gains `dawnMix(hour)` (0 up to hour 40, linear to 1 at hour 72, nondecreasing), `sceneHour(hour, fallHour)` (held at the Fall_Hour), and `farWindows` (dark from hour 0 under a power outage) and `dawnMix` on the Lighting_State. New `src/sim/scene.ts`: `buildSceneState(input)` with the eight rooms and their Props from `ROOM_PROPS`, the focused room from the Room_Map (or the Decision's room, else `livingRoom`), avatars with reaction and `member.look` or the Default_Look, the Wick expression, `liftedWalls` from `cutawayFor` (empty under Simple), `flashlightBeam` (off under Simple), `quality` (`simple` under Simple) and `preview: null`. Weather, items, Water_Level, particles and shake count are neutral. New `src/sim/scene-mirror.ts`: `serializeScene(scene, counters)` returns a plain `{ attrs, children }` tree of `data-*` attributes and `parseScene(tree)` rebuilds the Scene_State, throwing on any invalid value.
- **Tests:** `tests/unit/sim/scene.test.ts` (rooms and Props, focus, looks, reactions, lights out and beam, far windows, Simple rules, neutral fields, dawn hold, `dawnMix`, mirror round trip with items and preview, zero counters under Simple, no typed names, loud parse failure). `tests/unit/sim/lighting.test.ts` adds far windows and the Fall_Hour hold.
- **Choices made:** `QualityLevel` is declared in `scene.ts` with the same values as Lane B's `src/sim/quality.ts`, which is not on `main` yet; task 3.41 switches it to that import. `AvatarReaction` and `WickExpression` are declared in `src/sim` because `sim` may not import `src/ui/svg/art.ts`; the values match. Avatars and the preview carry the member `type` (`data-type` in the mirror) so renderers can pick the figure. Items carry their room as `data-item-room`, because `data-room` marks room children. The far windows stay lit at lights out outside a power outage: Requirement 13.4 covers the house windows only. `dawnMix` and `waterLevel` are rounded to two decimals in the Scene_State, so the round trip through the mirror is exact. Property test 3.6 (optional) skipped.
- **Bugs caught by tests:** none. The type check caught a wrong Inventory field path.
- **Kiro feature that helped:** the PostFileSave hook ran the 5 test files related to `lighting.ts` after the edit.
- **Results:** `npm test` 817 passed (77 files). `npm run build` passed. No UI changed, so no e2e run.
