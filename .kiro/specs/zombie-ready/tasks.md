# Implementation Plan

## Overview

Phases are gates. Phase 2 tasks (14 onward) start after the Phase 1 checkpoint (task 13) and Phase 3 tasks (27 onward) start after the Phase 2 checkpoint (task 26). Checkpoints never stop to ask the user a question. If everything passes, continue to the next phase. If a test, build or question blocks progress, write the failure or question in `docs/blockers.md` and continue with the next task that does not depend on it. Task numbers are flat and sequential across all phases. Sub-tasks marked with `*` are optional.

The screen order is Household, Threat, Supplies & Plan, The Night, Result + Autopsy, Field Manual (design.md, Resolved decision 10). Supplies & Plan is disabled until a Threat is chosen, and starting the night also needs at least one Survivor. In Phase 2 the city/location lookup and the Zombie radio live on the Threat screen.

## Tasks

### Phase 1: Core simulation, supplies, autopsy, replay and field manual

- [x] 1. Phase 1: Project scaffold
  - [x] 1.1 Create the Vite + vanilla TypeScript project with strict mode and the npm scripts
    - Create `package.json`, `tsconfig.json` (`"strict": true`), `vite.config.ts`, `index.html` and `src/ui/app.ts` that renders a placeholder start screen.
    - Add scripts `dev`, `test`, `test:e2e` and `build`. `build` runs `tsc --noEmit` before `vite build`, so a type error exits non-zero and writes no output.
    - Add `netlify.toml` (build command `npm run build`, publish `dist`, and `NODE_VERSION = "26"` under `[build.environment]`, matching the development machine). The Netlify build image must support Node 26. If it does not, report it in `docs/blockers.md`.
    - Add a `.gitignore` (for example `node_modules`, `dist`, `.cache`, `test-results`, `playwright-report`). The `.gitignore` must never contain a rule that ignores `.kiro/` or `docs/`, because the hackathon requires the `.kiro` folder in the repository.
    - Set `"erasableSyntaxOnly": true` in `tsconfig.json` so scripts that run directly on Node 26 stay type-strippable.
    - _Requirements: 13.1, 13.2, 13.17_
  - [x] 1.2 Configure Vitest, fast-check and Playwright
    - Add `vitest`, `fast-check` and `@playwright/test` as dev dependencies. These are the allowed dependencies in `tech.md`.
    - Create `tests/unit`, `tests/property` and `tests/e2e`, a Vitest config that includes the first two, and a Playwright config that starts the dev server.
    - Add one passing smoke test in each folder so that all three commands exit 0.
    - Add `tests/unit/gitignore.test.ts`: read `.gitignore` and fail if any rule would ignore `.kiro` or `docs` (for example `.kiro`, `.kiro/`, `/.kiro`, `docs`, `docs/`, `*` or `.*`), and fail if the `.kiro` or `docs` folder is missing.
    - _Requirements: 13.1, 13.4_
  - [x] 1.3 Create the source layout and a layer-boundary test
    - Create `src/model`, `src/sim`, `src/data`, `src/services`, `src/ui` and `src/i18n` as in `structure.md`.
    - Add a Vitest test that scans `src` and fails if any file outside `src/ui` references `document`, `window` or DOM types, or if a pure module imports from `ui` or breaks the one-way dependency graph.
    - Source-scanning tests are guards, not goals. If a source-scanning test fails twice on code that is actually fine, loosen the test (a narrower pattern or an allow-list entry) instead of bending the app around it, and note the change in `docs/progress-log.md`.
    - Decision (design Resolved decision 2): `persistence.ts` and `export-import.ts` go in `src/services`. They use `localStorage`, `Blob` and `File`, which are not DOM types.
    - _Requirements: 13.3_

- [x] 2. Phase 1: Design tokens and bundled fonts
  - [x] 2.1 Define the Design_Tokens
    - Create `src/ui/tokens.css` with one palette, one type scale, spacing and border styles as CSS custom properties.
    - Use the approved palette from design Resolved decision 4: ink `#1F2A21` on paper `#F3ECD8`, link `#0F4C81`, fail `#A4231C`, zombie-green `#2D6A3E`. Change a hex value only if each text/background pair is re-checked to at least 4.5:1 (normal text) with the same contrast calculation.
    - _Requirements: 12.3, 11.4_
  - [x] 2.2 Bundle fonts from the App's own origin
    - Self-host Special Elite (Apache-2.0) for headings and Atkinson Hyperlegible (OFL-1.1) for body text as files under `public/` or `src/ui/fonts`, with `@font-face` rules that use only local URLs (design Resolved decision 5).
    - Record each font's name and license for the README task.
    - Add a unit test that fails if any CSS or HTML references a Google Fonts or CDN host.
    - _Requirements: 12.9, 19.4_
  - [x] 2.3 Add a token-usage check
    - Add a Vitest test that scans the CSS under `src/ui` and fails on a hard-coded color, font size or spacing value outside `tokens.css`.
    - If this scan fails twice on CSS that is actually fine (for example a `0` value or a `1px` hairline), loosen the test instead of bending the app around it, and note it in `docs/progress-log.md`.
    - _Requirements: 12.3_

- [x] 3. Phase 1: Pure model layer
  - [x] 3.1 Implement Household types, labels and flag coupling
    - In `src/model/household.ts`, define `Survivor`, `Pet`, `Household`, the Survivor_Type and Pet type unions and the four Survivor_Flags.
    - Add helpers to add, edit and remove one entry without changing the others, to generate unique per-type labels for unnamed Survivors ("child 1", "child 2"), and to set or clear one flag without touching the others.
    - Add the coupling rule: setting "medication needs refrigeration" also sets "takes medication", and clearing "takes medication" while refrigeration is set is refused with a reason.
    - Write Vitest unit tests for each helper.
    - _Requirements: 1.1, 1.3, 1.4, 1.5, 1.6, 1.8_
  - [x] 3.2 Implement Inventory, Plan, Threat and unit conversion
    - In `src/model`, define `Inventory`, `Plan` (the 7 boolean fields), `ThreatId` (8 values) and `units.ts`.
    - `units.ts` holds `GALLONS_PER_LITER = 3.785411784`, `toDisplayWater` (rounds to the nearest 0.1, display only), `fromDisplayWater`, and `waterNeed(survivorCount)` = survivors × 1 × 3 with no Pet term.
    - Write unit tests for conversion and the Water_Need formula.
    - _Requirements: 2.3, 2.4, 3.1, 8.8_
  - [x] 3.3 Implement input validation helpers
    - Add pure validators for counts (whole number 0 to 9999), names (trimmed, 1 to 50 characters, empty becomes no name) and the required Survivor_Type or Pet type.
    - Each validator returns the retained last valid value and an error key for the UI. Write unit tests for the boundary cases.
    - _Requirements: 1.2, 1.9, 2.5_
  - [x] 3.4 Write the Water_Need and unit-switch property test
    - fast-check, at least 100 cases: with 1 to 20 Survivors and any Pet count, Water_Need = Survivors × 1 gallon × 3 days and does not change when Pets are added. Any number of US/metric switches leaves the stored gallons value exactly equal.
    - _Requirements: 13.9, 2.4_

- [x] 4. Phase 1: Data catalogs, loaders and the guidance source check
  - [x] 4.1 Create the guidance index and the test that checks it
    - Create the hand-maintained `src/data/guidance-index.json` with one entry per `## Section (url)` heading of `docs/official-guidance.md` (design Resolved decision 3).
    - Add a Vitest test that re-derives the index from the markdown and diffs it against the file. Provide a helper `isGuidanceUrl(url)`.
    - _Requirements: 2.7, 8.18, 10.1, 10.3_
  - [x] 4.2 Add the shared catalog validation helper
    - In `src/data/loaders/validate.ts`, add `CatalogValidationError(catalogName, entryId, reason)` and `assertCatalog`. A failure rejects the whole catalog and loads no partial data.
    - _Requirements: 8.16_
  - [x] 4.3 Build `items.json` and its loader
    - Create one entry per supply item from `docs/official-guidance.md` and `docs/scenario-brief.md`, with id, label key, kind (count or boolean), source URL and guidance section. Create `src/i18n/en.json` with the item label keys (task 7.1 adds the rest).
    - Count items are flashlights, water, days of food and blankets. Every other item is yes/no, including the single item "pet food and extra water for your pet".
    - The loader checks for unique ids, that the label key exists in `en.json`, and that the source URL passes `isGuidanceUrl`.
    - Write unit tests: a valid catalog loads, and each kind of invalid entry fails with an error naming the catalog and entry.
    - _Requirements: 2.1, 2.2, 2.6, 2.7, 8.16_
  - [x] 4.4 Build `events.json` and its loader
    - Encode all 19 events exactly as in `docs/scenario-brief.md`: hour, applies-when id, requirement id, declarative damage rule (flat, tiered, proportionalWater, evacuationItems), story variants (cartoon-spooky, 1 to 280 characters, no gore), real-life line key, real-life source URL, and fix with text key, source URL and quantity kind. Add the keys to `en.json`.
    - The loader checks for hour 0 to 72, a source URL that passes `isGuidanceUrl` on both the real-life line and the fix, and that referenced predicate ids exist.
    - Medication and medical-device events carry the "talk to a doctor, pharmacist or medical provider" statement.
    - Write unit tests for the valid and invalid cases.
    - _Requirements: 8.1, 8.2, 8.3, 8.16, 8.18, 4.9, 4.11, 10.1, 10.2, 10.5_
  - [x] 4.5 Build `threats.json` and its loader
    - Encode the 8 threats from the Threat modifiers table: multipliers, fixed damage overrides (wildfire Bad air = 25, winter storm The cold night = 25), event applicability (Hiss in the kitchen, Bad air), and the flood evacuation real-life addendum about not driving into flooded areas.
    - Write unit tests for valid and invalid entries.
    - _Requirements: 3.5, 4.10, 8.16_
  - [x] 4.6 Test the catalogs against the Scenario_Brief
    - Add a Vitest test that parses the tables in `docs/scenario-brief.md` and compares every hour, applies-when condition, requirement, damage value and threat modifier against the JSON catalogs. It fails on any difference.
    - _Requirements: 8.3, 3.5_

- [x] 5. Phase 1: Simulation engine, autopsy and property tests
  - [x] 5.1 Implement the seeded PRNG and scoring rules
    - In `src/sim/seed.ts`, add a deterministic xorshift32 PRNG used only to pick a story variant.
    - In `src/sim/scoring.ts`, add `roundHalfUp`, the flat and tiered rules (highest-damage tier whose condition holds), the proportional water rule (35 × (1 − min(have, need)/need), exactly 0 when have ≥ need), and the evacuation rule (5 per missing item, cap 25). The evacuation items are go-bag, local maps, cash, documents and car half full, plus the pet-friendly destination and pet item when there is at least one Pet.
    - Apply the threat multiplier or fixed override, then round.
    - Write unit tests for each rule in isolation.
    - _Requirements: 8.7, 8.8, 8.9, 8.10, 8.19, 4.12_
  - [x] 5.2 Implement `runSimulation`
    - In `src/sim/engine.ts`, start the meter at 100 and evaluate events in ascending hour order, with catalog order for ties. Skip events whose applies-when does not hold.
    - On meter ≤ 0, record the Hours_Survived, clamp the meter to 0, and mark every later applicable event as a Post_Death_Event. Post_Death_Events keep their pass/fail and damage but never change the meter, the Hours_Survived or `cardEvents`.
    - Return Dawn with 72 hours when the meter is above 0 after hour 72. Return `cardEvents`, `allEvents`, `finalMeter`, `hoursSurvived` and `outcome`.
    - The engine has no DOM access and no network calls. The seed only picks the story variant index.
    - Write unit tests for death at an exact hour, the meter floor, Post_Death_Events, Dawn, ties and threat applicability.
    - _Requirements: 8.1, 8.4, 8.5, 8.6, 8.11, 8.12, 8.13, 8.17, 8.19, 4.1, 4.6, 4.12_
  - [x] 5.3 Implement the autopsy builder
    - In `src/sim/autopsy.ts`, list every failed event (including Post_Death_Events) once. Sort by damage descending, then hour ascending, then catalog order.
    - Each entry carries the rounded damage, fix text, source URL, tailored quantity and a `wouldHaveGotYouLater` flag. The water quantity is Water_Need rounded up to the nearest 0.1 of the chosen unit. Other quantities come from the item catalog only, with no extra multiplier.
    - Medication and device entries state "talk to a doctor, pharmacist or medical provider" and carry a `doneViaConfirmation` flag. An empty run returns an empty list.
    - Write unit tests for sorting, ties, labels, the empty case and the water quantity.
    - _Requirements: 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.10, 10.4, 10.5_
  - [x] 5.4 Implement fix application and replay delta
    - Add a pure `applyFix(state, entry)` that increases a count, sets a boolean, or records the medication/device confirmation. It never changes any medical quantity, dosage or schedule. Marking done again is idempotent.
    - Add `formatDelta(previous, next)` that returns "+N hours", "-N hours" or "+0 hours".
    - Write unit tests, including that applying every autopsy fix yields Dawn on the fixed inputs.
    - _Requirements: 6.1, 6.3, 6.4, 6.5, 6.6, 8.15_
  - [x] 5.5 Write the monotonicity, bounds and seed-invariance properties
    - fast-check, at least 100 cases each, with generators for valid Household, Inventory, Plan and Threat inputs.
    - Property 1: adding any one supply or Plan item never reduces Hours_Survived. Total damage over all evaluated events, including Post_Death_Events, never rises.
    - Property 2: Hours_Survived is a whole number from 0 to 72.
    - Property 3: two runs with different seeds give identical Hours_Survived, `allEvents`, `cardEvents`, failed-event order and outcome.
    - _Requirements: 13.4, 13.5, 13.6, 8.5, 8.13, 8.14_
  - [x] 5.6 Write the full-fix, fix-traceability and damage-bounds properties
    - fast-check, at least 100 cases each.
    - Property 4: applying every autopsy fix, including those of Post_Death_Events, gives Hours_Survived 72 and Dawn with zero failed events.
    - Property 5: every failed event has a fix whose source URL appears verbatim in `docs/official-guidance.md`.
    - Property 7: every post-modifier damage is a whole number, rounded half up. The meter is a whole number from 0 to 100. Post_Death_Events leave Hours_Survived unchanged.
    - _Requirements: 13.7, 13.8, 13.10, 8.15, 8.18_
  - [x] 5.7 Encode the balance targets as tests
    - Fixture household: 2 adults, 2 children (4 Survivors) and 1 dog (1 Pet), so Water_Need = 12 gallons.
    - Nothing prepared, hurricane: Zombified at exactly hour 14 (meter 100, 90, 75, 65, 55, 35, then 0 at "The taps run dry"). Also assert the required range 13 to 15 inclusive.
    - Every fix applied, same family: Dawn at 72 with zero failed events.
    - Only water (12 gal), food (3 days) and flashlights (4), no batteries and no can opener, hurricane: Zombified at exactly hour 36, where Evacuation order deals 25 × 1.3 = 32.5, rounded half up to 33 with 7 missing items. Also assert the required range 24 to 72 inclusive. The brief gives no threat for this family, so hurricane is the design's choice (design Resolved decision 14).
    - If a target fails, report it in `docs/blockers.md`. Do not change damage values.
    - _Requirements: 13.12_

- [x] 6. Phase 1: Persistence and export/import
  - [x] 6.1 Implement AppState and Storage persistence
    - In `src/services/persistence.ts`, define the versioned `AppState` (household, inventory, plan, threat, unit system, last result) and a schema validator.
    - Add a debounced save that writes within 1 second. A missing key restores an empty state silently. A parse or validation failure returns a `RestoreError` and leaves the stored bytes unchanged. A write failure returns an error and keeps the in-memory state.
    - Write unit tests with a fake `localStorage` for each path.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.11_
  - [x] 6.2 Implement export and import
    - In `src/services/export-import.ts`, add `exportState` and `importState`, which share the validator from 6.1. Import rejects files that are unparseable, wrongly shaped, out of range or over 5 MB, and names the first problem.
    - Add a `clearAll()` that removes all App data from Storage.
    - Write unit tests for each rejection.
    - _Requirements: 9.6, 9.7, 9.8, 9.10_
  - [x] 6.3 Write the export/import round-trip property
    - fast-check, at least 100 cases: `importState(exportState(state))` deeply equals `state` for any valid AppState.
    - _Requirements: 9.9, 13.11_

- [x] 7. Phase 1: i18n and the state store
  - [x] 7.1 Complete `en.json` and the string accessor
    - Add a `t(key)` accessor in `src/i18n` and complete `src/i18n/en.json`: all catalog label, story, real-life and fix keys, plus UI labels, screen-reader labels, error messages, the Unofficial_Notice, the result texts ("Your family survived N of 72 hours", "You saw dawn on day 3") and the "would have got you later" label. Keep keys stable for a later `es.json`.
    - Write a Vitest test that fails if any `src/ui` file contains a hard-coded user-facing string literal in markup or text assignments. If it fails twice on code that is actually fine (for example CSS class names, event names or element ids), loosen the test with a narrower pattern or an allow-list instead of bending the app around it, and note it in `docs/progress-log.md`.
    - Write a copy test that checks the app title and descriptions use no agency name, that no gore word list matches, and that the Unofficial_Notice says the app is not affiliated with or endorsed by FEMA, CDC, the Red Cross or any agency and tells people to follow local officials.
    - _Requirements: 11.9, 10.8, 10.9, 10.11, 10.12, 4.11_
  - [x] 7.2 Implement the app state store
    - In `src/ui/store.ts`, add a single `AppState` object with `subscribe`/`notify`. Wire it to persistence (debounced save, restore on load, error flags) and to `runSimulation`, so that every Household, Inventory, Plan or Threat change recomputes the result.
    - Keep `lastResult.hoursSurvived` so that the replay delta works across reloads.
    - Write unit tests for notification, restore and save-failure flags using a mocked Storage.
    - _Requirements: 9.1, 9.2, 2.8, 6.2_

- [x] 8. Phase 1: UI shell and screens (in screen order)
  - [x] 8.1 Build the app shell, router, navigation gating, live region and focus helpers
    - In `src/ui/app.ts`, add a hash-free screen router (so that Phase 2 share fragments stay free) with the order Household, Threat, Supplies & Plan, The Night, Result + Autopsy, Field Manual. Add a persistent `aria-live="polite"` region (`live-region.ts`) and `focusError(el)` (`focus.ts`). Move focus to the new screen's heading on each navigation step.
    - Gate navigation: the Supplies & Plan nav item is disabled with a text message that a Threat is required until a Threat is chosen. The start-night action also needs at least one Survivor, with its own text message. Each message clears within 1 second of the condition being met. A restored state with no Threat opens on Household with Supplies & Plan disabled.
    - Show the Unofficial_Notice in the first viewport without scrolling and without any action. It states that the app is not affiliated with or endorsed by any agency and that people should follow local officials.
    - Show no organization logos or seals.
    - _Requirements: 2.10, 3.3, 3.4, 3.6, 1.7, 10.6, 10.8, 10.9, 10.10, 11.3, 11.10_
  - [x] 8.2 Build the Household screen (screen 1)
    - Add the add-Survivor and add-Pet forms with programmatically associated labels, the flag controls with coupling messages, edit and confirmed remove, and generated labels for unnamed Survivors.
    - Show validation messages next to the invalid field and keep the entered values. Show the "at least one Survivor is required" message and disable start-night while there are no Survivors.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 11.10_
  - [x] 8.3 Build the Threat picker screen (screen 2)
    - Add a single-choice control for the 8 threats on its own screen, reached right after Household. Choosing a threat enables the Supplies & Plan nav item and the start action (when a Survivor exists) and removes the "Threat is required" message within 1 second. Changing the threat re-runs the simulation and updates the clock within 1 second.
    - Leave a mount point for the Phase 2 city search, share-location control and Zombie radio on this screen.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.7_
  - [x] 8.4 Build the Supplies and Plan screen with the Survival_Clock (screen 3)
    - Generate the checklist from the Item_Catalog (one input per entry). Show counts for flashlights, water, days of food and blankets, and yes/no controls for the rest. Show the 7 Plan yes/no controls. Default counts to 0 and yes/no to unchecked.
    - Add the US/metric toggle (display conversion only, nearest 0.1) and count validation messages that name the field and the range 0 to 9999.
    - Add the Survival_Clock for the chosen Threat: the Hours_Survived as text with an accessible name, updated within 100 ms, announced once per change through the live region.
    - Show the "talk to a doctor, pharmacist or medical provider" statement next to medication and device advice.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.7, 2.8, 2.9, 10.5_
  - [x] 8.5 Build the Event_Card player (screen 4)
    - Present one card per applicable event in hour order, stopping at death or hour 72. Each card shows hour, title, story line (named Survivors or a generic label), pass/fail as text plus icon, damage, meter value and an "In real life:" line with a source link. The flood evacuation card mentions not driving into flooded areas.
    - Announce the title, outcome and meter in the live region within 1 second. Add a keyboard-operable Skip control that goes straight to the identical final result. Skip all animation when `prefers-reduced-motion` matches.
    - Show the Zombified message at the death hour and no cards for Post_Death_Events. Choose story variants with the seed.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.12, 11.6_
  - [x] 8.6 Build the Result and Autopsy screen (screen 5)
    - Show "Your family survived N of 72 hours" or "You saw dawn on day 3". Show the Autopsy as a checklist list with native checkboxes: rounded damage, fix, tailored quantity (water in the chosen unit), source link, and "would have got you later" only on Post_Death_Events.
    - Show the no-causes-of-death message when the list is empty.
    - Show the doctor/pharmacist statement on medication and device entries.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10_
  - [x] 8.7 Wire Fix and Replay
    - Checking a Fix calls `applyFix`, shows it as done and runs a Replay shown within 2 seconds. Show the delta ("+N hours", "-N hours", "+0 hours") and announce it in the polite live region.
    - For medication and device fixes, record only the confirmation. If the replay throws, keep the Fix marked done and the previous result, and show a retryable error.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_
  - [x] 8.8 Build the Field_Manual and print stylesheet (screen 6)
    - Build the one-page plan (names or labels, meeting place, out-of-state contact, medical notes, threat, Unofficial_Notice), the Shopping_List (missing items only, whole-number quantities from 1 to 999, water rounded up to 0.1 in the chosen unit, full source URL as visible text, "nothing missing" message) and exactly one Wallet_Card per Survivor with "None recorded" for empty values.
    - With no Survivors, show a "no wallet cards were generated" message.
    - Add `print.css`: black on white, body text at least 10 pt, controls and decorative art hidden, no information by color alone, one page at A4 or Letter at 100%.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 10.7_
  - [x] 8.9 Build the storage controls
    - Add export, import and delete-all controls. Delete-all asks for confirmation, clears Storage, resets the state and shows a confirmation message.
    - Show the messages for "saved data could not be read", "changes were not saved" and the first import problem. Move focus to errors.
    - _Requirements: 9.4, 9.5, 9.6, 9.7, 9.8, 9.10, 11.10_

- [x] 9. Phase 1: Survival field-manual visual identity
  - [x] 9.1 Create the inline SVG components
    - In `src/ui/svg/*.ts`, build the hand-drawn cartoon zombie illustrations (zombified and dawn variants, plus per-event variants), Duct_Tape_Element strips and Stamped_Label components ("PASS", "FAIL", "DONE", hours).
    - Decorative SVG gets `aria-hidden="true"`. Informative SVG gets an accessible name of 1 to 150 characters. No raster images, stock art or third-party logos.
    - Write unit tests for the accessibility attributes.
    - _Requirements: 12.1, 12.2, 12.4_
  - [x] 9.2 Attach the visuals to functional components
    - Put the Stamped_Label hours and zombie variant on the Survival_Clock (zombified below 72, dawn at 72), the PASS/FAIL stamp with icon and event zombie on each Event_Card, the DONE stamp on completed Autopsy entries, and tape on the Unofficial_Notice, the result screen and form sections.
    - Add no free-standing ornaments. All styling uses the Design_Tokens.
    - _Requirements: 12.1, 12.5, 12.6, 12.7, 12.8, 12.3_

- [x] 10. Phase 1: Accessibility and privacy baseline
  - [x] 10.1 Apply the accessibility baseline
    - Make every function keyboard-operable (Tab, Shift+Tab, Enter, Space, Escape, arrows) with no trap and a reading-order focus order. Add visible focus indicators with at least 3:1 contrast.
    - Make sure every control and status has an accessible name, and every status has text or an icon besides color. Under `prefers-reduced-motion`, show no animation and apply state changes within 100 ms.
    - Add a Vitest contrast test over the Design_Token color pairs (4.5:1 normal text, 3:1 large text and boundaries).
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_
  - [x] 10.2 Enforce the Phase 1 privacy rules
    - Add a unit test that scans `src`, excluding `src/services`, for `fetch`, `XMLHttpRequest`, `sendBeacon` and analytics or tracker code, and finds none. Phase 2 adds `fetch` inside `src/services`, so the Phase 1 scan must not cover that folder (task 22.1 takes over the check for it). In Phase 1 `src/services` has no network code anyway.
    - Add an e2e check that records outbound requests during a full session and finds none to other origins. Write the check with an allow-list of hosts (empty in Phase 1) so that Phase 2 can allow only the FEMA and NWS hosts and the same origin without rewriting the test (task 22.1). The App needs no account or sign-in.
    - If the scan fails twice on code that is actually fine, loosen the test (narrower pattern or allow-list entry) instead of bending the app around it, and note it in `docs/progress-log.md`.
    - _Requirements: 11.7, 11.8, 9.11_

- [x] 11. Phase 1: End-to-end tests
  - [x] 11.1 E2E: screen order and gating
    - Playwright: walk Household, Threat, Supplies & Plan, The Night, Result, Field Manual in order. Verify that Supplies & Plan is disabled with a "Threat is required" text message until a Threat is chosen, that start-night is disabled with a message until a Survivor exists, and that the Survival_Clock on Supplies & Plan reflects the chosen Threat's modifiers.
    - _Requirements: 2.10, 3.2, 3.3, 3.4, 3.6, 1.7, 2.8_
  - [x] 11.2 E2E: unprepared family is zombified
    - Playwright: build a household, choose a threat on the Threat screen, leave supplies empty and start the night. Verify a Zombified result with Hours_Survived below 72, and that the Autopsy lists events after the death hour labelled "would have got you later" while no Event_Card was shown for them.
    - _Requirements: 13.13, 13.16_
  - [x] 11.3 E2E: fully prepared family sees dawn
    - Playwright: apply every Autopsy fix (or enter a full inventory and plan) and verify Dawn with Hours_Survived 72, "You saw dawn on day 3", and the replay delta text.
    - _Requirements: 13.14, 5.2, 6.3_
  - [x] 11.4 E2E: print view wallet cards
    - Playwright: for several household sizes, open the print view and check that the Wallet_Card count equals the Survivor count.
    - _Requirements: 13.15, 7.3_

- [x] 12. Phase 1: README credits
  - [x] 12.1 Write the Phase 1 README sections
    - In `README.md`, list every third-party library (Vite, TypeScript, Vitest, fast-check, Playwright), font (Special Elite, Apache-2.0; Atkinson Hyperlegible, OFL-1.1) and data source (Ready.gov guidance) with its license name.
    - Add the npm script reference and state that the app is unofficial.
    - _Requirements: 13.18, 12.9_

- [x] 13. Checkpoint: run npm test, npm run build and npm run test:e2e; if all pass, continue to Phase 2, otherwise log the failure in docs/blockers.md and continue with the next independent task.
  - Phase 1 gate. All Phase 1 tests must pass with no failed or skipped tests, the build must produce a static output, and the app must run with no network calls. Do not stop to ask the user. If everything passes, continue with task 14. If something fails, write the failure or question in `docs/blockers.md` and continue with the next task that does not depend on it.
  - _Requirements: 13.1, 13.2, 13.17_

### Phase 2: Threat lookup, Zombie radio, sharing and offline support

- [ ] 14. Phase 2: US city list and city search
  - [ ] 14.1 Write the city list build script
    - Add `scripts/build-us-cities.ts`, a one-time script run with plain Node (`node scripts/build-us-cities.ts`). Node 26 runs TypeScript directly, so there is no `tsx`. Write it with erasable TypeScript syntax only (no enums, namespaces or parameter properties) and explicit `.ts` import extensions. It is not shipped and nothing under `src/` imports it. `scripts/` is listed in `structure.md`.
    - Use one source: the 2020 Census Gazetteer national places file `2020_Gaz_place_national.zip` (about 1.2 MB, `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2020_Gazetteer/`). Do not download the P.L. 94-171 files (about 2 GB) and do not use the Census API (it needs a key). Cache the downloaded zip in a git-ignored folder (`.cache/`) and skip the download when the cached file exists.
    - Export pure functions for each step: read the single text entry from the zip (a minimal zip reader on `node:zlib`), parse the tab-delimited rows, keep rows whose `USPS` code is one of the 50 states or DC (territories excluded), map each row to a compact entry (suffix such as "city" or "CDP" removed from the name, `INTPTLAT` and `INTPTLONG` rounded to 4 decimals, GEOID kept as a string), and sort by name, then state, then GEOID.
    - Write `src/data/us-cities.json` in the compact format from the design: `{ "v": 1, "fields": ["name","state","lat","lon","geoid"], "rows": [[...], ...] }`, about 31,000 rows and roughly 1.6 MB. There is no population field and no ranking. Commit the generated JSON.
    - _Requirements: 14.1_
  - [ ] 14.2 Unit-test the build script's pure functions
    - Vitest on small fixtures: read a zip entry, parse Gazetteer rows (including a CDP row such as `Urban Honolulu CDP`), drop a territory row (for example `PR`), keep `DC`, strip suffixes, round coordinates, and sort by name, then state, then GEOID.
    - _Requirements: 14.1_
  - [ ] 14.3 Add the cities loader and its schema test
    - Add `src/data/loaders/cities.loader.ts`. It loads the JSON lazily with a dynamic `import()` (its own chunk, first used when the Threat screen shows the city search) and expands the rows into entries. The validator checks name length 1 to 100, 2-letter state, latitude -90 to 90, longitude -180 to 180 and unique GEOID. It has no check for an exact entry count and none for population order.
    - Write a Vitest test over the committed JSON that checks the same rules and asserts that `Urban Honolulu` (GEOID `1571550`, state `HI`) is present, which proves CDPs are included, and that no entry has a population field.
    - _Requirements: 14.1_
  - [ ] 14.4 Implement city search logic
    - Add a pure `searchCities(text)`, case-insensitive, returning at most 10 entries in three groups: names equal to the text, then names that start with the text, then other names that contain it. Sort each group by name, then state, then GEOID. Return an explicit no-match result when nothing contains the text.
    - Write unit tests for case, the group order, the sort within each group, the 10-entry cap, no match and empty input.
    - _Requirements: 14.2, 14.4_

- [ ] 15. Phase 2: FEMA National Risk Index client
  - [ ] 15.1 Implement `fema-nri.ts`
    - Build the request with the exact endpoint and params from Requirement 15: `geometry={lon},{lat}`, `geometryType=esriGeometryPoint`, `inSR=4326`, `spatialRel=esriSpatialRelIntersects`, `returnGeometry=false`, `f=json`, and `outFields` limited to COUNTY, STATE and the 10 rating fields. Validate lat -90 to 90 and lon -180 to 180.
    - Map the fields per threat: hurricane HRCN, tornado TRND, flood IFLD or CFLD, wildfire WFIR, earthquake ERQK, winter storm the highest of WNTW, CWAV and ISTM, heat wave HWAV (design Resolved decision 1). Use the highest rating when a threat has several fields.
    - Rank "Very High" > "Relatively High" > "Relatively Moderate" > "Relatively Low" > "Very Low". Treat "No Rating", "Not Applicable", "Insufficient Data", null and missing as not rated. Break ties in the order hurricane, tornado, flood, wildfire, earthquake, winter storm, heat wave. Power outage is manual only.
    - Return a typed error (network, status, parse, timeout) with a message and no partial data. Use an 8-second `AbortController` timeout. An empty `features` array gives a no-county result.
    - The client has no DOM access and sends only latitude and longitude.
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.8, 15.11, 15.13, 14.11_
  - [ ] 15.2 Write the FEMA client unit tests
    - With mocked `fetch`, add at least one pass/fail test each for: request params, field mapping, ranking order, ties, not-rated values, empty result, timeout and malformed JSON.
    - Add a fast-check property that the chosen threat is deterministic and respects the tie order (property 10).
    - _Requirements: 20.1, 15.5, 15.8_

- [ ] 16. Phase 2: NWS alerts client
  - [ ] 16.1 Implement `nws.ts`
    - Request `https://api.weather.gov/alerts/active?point={lat},{lon}` once per lookup, with each coordinate rounded to at most 4 decimals. Make a plain `GET` through `fetch(url, { signal })` with no custom headers at all: no `User-Agent` (browsers do not allow it) and nothing that triggers a CORS preflight.
    - Map alerts to `{ event, headline, effectiveStart, effectiveEnd }`. Return the full list. Return a typed error (network, status, parse, timeout) after 8 seconds with no partial data.
    - The client has no DOM access.
    - _Requirements: 16.1, 16.2, 16.4, 16.10, 16.11, 14.11, 19.2_
  - [ ] 16.2 Write the NWS client unit tests
    - With mocked `fetch`, add at least one pass/fail test each for: alerts mapped, zero alerts (empty list, no error), non-success status and timeout. Also test the 4-decimal rounding.
    - Add a test that asserts the `fetch` call is a plain GET: the init object has no `headers` key and no `User-Agent` is set.
    - _Requirements: 20.2, 16.1, 16.11, 19.2_

- [ ] 17. Phase 2: Location_Service
  - [ ] 17.1 Implement the FEMA-first-then-NWS flow
    - In `src/services/location-service.ts`, add `lookup(lat, lon)`. It calls FEMA first. NWS is called only when FEMA returns a county, including a county whose threats are all not rated. For no-county or any FEMA error, return `nws: 'not-called'` so that tests can assert zero NWS calls.
    - _Requirements: 14.6, 14.10, 15.10, 15.11, 16.5, 16.6_
  - [ ] 17.2 Write the Location_Service unit tests
    - With mocked clients, assert NWS is called exactly once after FEMA returns a county, and zero times for no county, network error, non-success status, malformed response and timeout. Add the property that NWS is called if and only if a county is found (property 11).
    - _Requirements: 20.3, 14.6, 16.5, 16.6_

- [ ] 18. Phase 2: Geolocation service
  - [ ] 18.1 Implement `geolocation.ts`
    - Wrap `navigator.geolocation.getCurrentPosition` with a 10-second timeout. Return typed results for granted, permission denied, timeout and unavailable. Make no request until the user activates the control.
    - Write unit tests with a mocked `navigator`.
    - _Requirements: 14.5, 14.8, 14.9, 14.7_

- [ ] 19. Phase 2: Location UI on the Threat screen
  - [ ] 19.1 Build the city search UI on the Threat screen
    - In the Threat screen mount point, add a search field with a results list that uses Up, Down and Enter, a "no city found" message that keeps the typed text, and results within 200 ms of the last keystroke. Load the city file lazily through `cities.loader.ts` when the search is first shown, and show a text "loading cities" state until it is ready.
    - Add all strings to `en.json`.
    - _Requirements: 14.2, 14.3, 14.4, 11.9_
  - [ ] 19.2 Build the lookup flow and privacy disclosure on the Threat screen
    - Show visible text that the selected coordinates are sent to FEMA and NWS before the first request. Make no FEMA or NWS request until a city is selected or location is granted.
    - Wire city selection and the share-location control to `lookup`. Show permission-denied, location-timeout, US-only, FEMA-error and "no county rating" messages. Always keep the manual threat choice and the city search available. Cancel a lookup that takes over 10 seconds, send no fallback requests and keep the user's current threat and location.
    - Show the county, state, the rating of each of the 7 threats ("Not rated" where unrated) and the credit "National Risk Index, FEMA". Use the highest-rated threat as the scenario threat. Announce changes in the live region.
    - _Requirements: 14.5, 14.6, 14.7, 14.8, 14.9, 14.10, 15.7, 15.9, 15.10, 15.11, 19.5, 19.6_
  - [ ] 19.3 Implement the manual threat override
    - A manual threat choice replaces the looked-up threat whether or not the lookup succeeded. A manual choice without a city or location makes no network request.
    - _Requirements: 15.12, 19.3_

- [ ] 20. Phase 2: Zombie radio
  - [ ] 20.1 Build the Zombie_Radio panel on the Threat screen
    - Render distinct text states: alert list (up to 50, with event, headline and local start/end times, plus "Showing 50 of N alerts" when over 50), zero alerts, NWS error with a retry control that keeps the previous list, US-only, FEMA error ("could not be checked"), and offline ("needs an internet connection", no request sent).
    - Always show "National Weather Service" as the source and the Unofficial_Notice. Announce changes in a polite live region within 1 second.
    - Show a "needs an internet connection and the rest of the app remains available" message in place of each FEMA and NWS feature when offline.
    - _Requirements: 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.8, 16.9, 18.3_

- [ ] 21. Phase 2: Share link and QR code
  - [ ] 21.1 Implement the Share_Codec
    - In `src/services/share-codec.ts`, add `encodeShare(plan)` (versioned `{ v: 1, plan }`, base64url, fragment-safe, at most 2,000 characters, Plan only) and `decodeShare(fragment)` (accepts only `v === 1`, rejects malformed or over-long fragments).
    - Write unit tests for valid, malformed, over-length and wrong-version input.
    - _Requirements: 17.1, 17.3, 17.5_
  - [ ] 21.2 Write the share round-trip property
    - fast-check, at least 100 Plans: `decodeShare(encodeShare(plan))` deeply equals the original.
    - _Requirements: 17.6, 20.4_
  - [ ] 21.3 Build the Share UI and QR code
    - Add one small QR dependency, `qrcode-generator` (MIT), as chosen in design Resolved decision 6. Generate the QR in the browser with no network request. The Share panel is reachable from the Result and Field Manual screens.
    - Show the Share_Link (Plan in the URL fragment only) and QR within 1 second. Give the QR a text alternative equal to the full link. Add a copy button with a polite "copied" announcement, and a selectable-text fallback with a failure announcement.
    - On load, decode a valid fragment into the Plan within 1 second. For a bad fragment, ignore it, keep the stored Plan and show "link could not be read".
    - _Requirements: 17.2, 17.3, 17.4, 17.5, 17.7, 17.8, 17.9, 17.10_

- [ ] 22. Phase 2: Network and privacy policy checks
  - [ ] 22.1 Enforce the network policy in tests
    - Revisit the Phase 1 privacy tests of task 10.2. Keep the Phase 1 scan over `src` excluding `src/services` unchanged. Add a unit test for `src/services` that fails if `fetch` is used outside `fema-nri.ts` and `nws.ts` or targets any host other than the FEMA and NWS endpoints. Add the check that no analytics, tracking, ad code or CDN font reference exists anywhere in `src`.
    - Update the e2e outbound-request check from task 10.2 so that its allow-list holds only the FEMA host, the NWS host and the same origin. A manual-threat session must still make zero requests beyond own-origin static assets (including the lazy-loaded city file) and the service worker. FEMA and NWS requests must carry only coordinates and no custom headers. Phase 1 tests stay green.
    - If a scan fails twice on code that is actually fine, loosen the test (narrower pattern or allow-list entry) instead of bending the app around it, and note it in `docs/progress-log.md`.
    - _Requirements: 19.1, 19.2, 19.3, 19.4_

- [ ] 23. Phase 2: Offline support
  - [ ] 23.1 Add `vite-plugin-pwa` with manifest and icons
    - Add the latest `vite-plugin-pwa` (the development machine runs Node v26, so do not pin an older version; design Resolved decision 7) and configure precaching for all static assets.
    - Precache the lazy-loaded city file chunk (about 1.6 MB raw). Workbox skips files over 2 MiB by default, so set `maximumFileSizeToCacheInBytes` to 4 MiB and add a build check that the city chunk is in the precache manifest. The city search must work offline.
    - Add the web manifest and 192×192 and 512×512 icons drawn in-house, with no third-party logos.
    - _Requirements: 18.1, 18.7, 18.8_
  - [ ] 23.2 Register the service worker and add the update and failure notices
    - Register from `src/ui/app.ts` (`registerSW` from `virtual:pwa-register`). Show a non-blocking reload notice within 5 seconds of a waiting version. Keep the current version and the unsaved input until the user chooses reload, then activate the new version and keep Storage data.
    - If precaching fails, stay in online mode and show "offline use is unavailable".
    - Make sure the simulation, Autopsy, Replay and Field_Manual run with no connectivity-related errors.
    - _Requirements: 18.2, 18.4, 18.5, 18.6_

- [ ] 24. Phase 2: End-to-end tests
  - [ ] 24.1 E2E: city to threat with mocked FEMA and NWS
    - Playwright with mocked routes, on the Threat screen: selecting a city shows the scenario threat from the mocked highest-ranked hazard, NWS is requested only after a mocked FEMA county response, and no NWS request is sent for a mocked empty FEMA response.
    - _Requirements: 20.5, 14.6, 15.7_
  - [ ] 24.2 E2E: offline reopen
    - Playwright: load online once, switch to offline, reload, and verify that the main screen renders with no failed page-load requests and no uncaught errors.
    - _Requirements: 20.6, 18.1_

- [ ] 25. Phase 2: README credits
  - [ ] 25.1 Add the Phase 2 credits
    - In `README.md`, credit FEMA's National Risk Index, the National Weather Service alerts API, the US Census Bureau 2020 Gazetteer (public domain, the single source of the city list), the QR library (`qrcode-generator`) and `vite-plugin-pwa`, each with its license. List `scripts/build-us-cities.ts` as the tool that builds the city list.
    - Add a `docs/progress-log.md` entry for any dependency beyond the `tech.md` allow-list.
    - _Requirements: 14.12, 20.8_

- [ ] 26. Checkpoint: run npm test, npm run build and npm run test:e2e; if all pass, continue to Phase 3, otherwise log the failure in docs/blockers.md and continue with the next independent task.
  - Phase 2 gate. Every Phase 1 test must still pass, with zero failing or skipped tests. Do not stop to ask the user. If everything passes, continue with task 27. If something fails, write the failure or question in `docs/blockers.md` and continue with the next task that does not depend on it.
  - _Requirements: 20.7, 20.9_

### Phase 3: Extra polish and the optional Outbreak drill

- [ ] 27. Phase 3: Accessibility and visual polish
  - [ ] 27.1 Add the axe scan e2e
    - Add `@axe-core/playwright` (note it in `docs/progress-log.md` because it is not on the `tech.md` allow-list, with name, version, license and reason). Scan every main screen, and fail on any WCAG 2.1 AA violation. Fix the violations found.
    - _Requirements: 21.1, 23.2, 23.5_
  - [ ] 27.2 Verify reduced motion and responsive width
    - Playwright: under reduced motion, every computed transition and animation duration is 0 s. At widths from 320 to 1920 px, every screen's scroll width is no larger than the viewport width. Fix any overflow.
    - _Requirements: 21.2, 21.3_
  - [ ] 27.3 Verify black-and-white print contrast
    - Add a test that renders the Field_Manual with print media and checks text contrast at least 4.5:1 and no color-only information.
    - _Requirements: 21.4_
  - [ ] 27.4 Make the inline SVG fail-safe
    - If an SVG fails to render, keep the surrounding text visible and operable and show no broken-image indicator. Add an e2e that blocks or breaks the SVG and checks the text and controls.
    - _Requirements: 21.5_
  - [ ] 27.5 Update the README and progress log for Phase 3 additions
    - List every dependency (name, version, license) and data source (URL, license) added in Phase 3 in `README.md`. Add a `docs/progress-log.md` entry for each dependency outside the `tech.md` allow-list.
    - _Requirements: 23.4, 23.5_

- [ ] 28. Phase 3: Outbreak drill (OPTIONAL, final item)
  - This task is optional and is the last feature to implement. Phase 1 and Phase 2 are complete and deployable without it, and no earlier task depends on it. Skip it if time is short.
  - [ ]* 28.1 Implement the drill logic
    - Add a pure drill module that builds the rehearsal list from the Guidance_Doc "Plan" section (reusing the guidance index), a once-per-second elapsed timer in mm:ss, per-item practiced times in whole seconds, and the results record (total time, practiced items with times, date and time, count not practiced).
    - If the Plan section has no items or cannot be loaded, do not start the timer and return an error.
    - Show no target, goal or "recommended" time.
    - Write unit tests.
    - _Requirements: 22.2, 22.3, 22.4, 22.5, 22.8_
  - [ ]* 28.2 Build the drill screen and storage
    - Add the screen as the last navigation item, reachable from the Field Manual. Start, mark-practiced and stop are all keyboard-operable with a visible focus indicator. The recorded time shows within 1 second. The screen-reader timer announcement happens at most once per 60 seconds. Under reduced motion, update the timer text without animation.
    - Save the results to Storage within 2 seconds on stop. If the save fails, keep the results visible and show a save-failed error.
    - Add the strings to `en.json`.
    - _Requirements: 22.1, 22.5, 22.6, 22.7, 22.9, 22.10, 22.11_
  - [ ]* 28.3 E2E: drill flow and accessibility scan
    - Playwright: run a drill, mark at least 2 items as practiced, and check that each practiced item shows a recorded time and an item not practiced shows none. Add the drill screen to the axe scan from task 27.1.
    - _Requirements: 23.1, 23.2_

- [ ] 29. Checkpoint: run npm test, npm run build and npm run test:e2e; if all pass, the project is done, otherwise log the failure in docs/blockers.md and continue with the next independent task.
  - Phase 3 gate. On a clean checkout after `npm install`, all three commands must exit 0 with no failed or skipped tests. Do not stop to ask the user. If something fails, write the failure or question in `docs/blockers.md` and continue with the next task that does not depend on it.
  - _Requirements: 23.3_

## Notes

- `requirements.md`, `design.md` and this file agree. If they ever differ, follow `design.md` and update `requirements.md` afterwards.
- No open questions remain in `design.md`. Resolved: territories are excluded from the city list, which covers the 50 states and DC (task 14.1); Supplies & Plan stays disabled until a Threat is chosen (tasks 8.1, 8.3, 11.1); the partly-prepared balance test uses hurricane (task 5.7). The city list comes only from the 2020 Gazetteer, holds no population data, and is lazy-loaded and precached (tasks 14.1 to 14.4, 23.1).
- Checkpoints (tasks 13, 26 and 29) never stop to ask the user. If everything passes, continue. Otherwise write the failure or question in `docs/blockers.md` and continue with the next task that does not depend on it.
- `.gitignore` must never ignore `.kiro/` or `docs/` (task 1.1, checked by a test in task 1.2). `netlify.toml` sets `NODE_VERSION = "26"`. If the Netlify build image does not support it, report it in `docs/blockers.md`.
- Source-scanning tests (tasks 1.3, 2.3, 7.1, 10.2, 22.1) are guards. If one fails twice on code that is actually fine, loosen the test instead of bending the app around it, and note it in `docs/progress-log.md`.
- Resolved decisions applied: winter storm uses the highest of WNTW, CWAV and ISTM and heat wave uses HWAV (15.1); `persistence.ts` and `export-import.ts` stay in `src/services` (1.3, 6.1, 6.2); hand-maintained `guidance-index.json` plus a diffing test (4.1); approved palette (2.1); Special Elite and Atkinson Hyperlegible self-hosted and credited (2.2, 12.1); `qrcode-generator` (21.3); latest `vite-plugin-pwa` (23.1).
- Tasks marked with `*` are optional and can be skipped for faster MVP.
- Each task references specific requirements for traceability. Every requirement 1 to 23 is cited by at least one task.
- Checkpoints ensure incremental validation. Property tests validate universal correctness properties. Unit tests validate specific examples and edge cases.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3", "2.1", "3.1"] },
    { "id": 3, "tasks": ["2.2", "3.2", "4.1"] },
    { "id": 4, "tasks": ["2.3", "3.3", "3.4", "4.2"] },
    { "id": 5, "tasks": ["4.3"] },
    { "id": 6, "tasks": ["4.4", "6.1"] },
    { "id": 7, "tasks": ["4.5", "6.2"] },
    { "id": 8, "tasks": ["4.6", "5.1", "6.3"] },
    { "id": 9, "tasks": ["5.2"] },
    { "id": 10, "tasks": ["5.3"] },
    { "id": 11, "tasks": ["5.4", "5.5", "5.7"] },
    { "id": 12, "tasks": ["5.6", "7.1"] },
    { "id": 13, "tasks": ["7.2"] },
    { "id": 14, "tasks": ["8.1"] },
    { "id": 15, "tasks": ["8.2"] },
    { "id": 16, "tasks": ["8.3"] },
    { "id": 17, "tasks": ["8.4"] },
    { "id": 18, "tasks": ["8.5"] },
    { "id": 19, "tasks": ["8.6"] },
    { "id": 20, "tasks": ["8.7"] },
    { "id": 21, "tasks": ["8.8"] },
    { "id": 22, "tasks": ["8.9"] },
    { "id": 23, "tasks": ["9.1"] },
    { "id": 24, "tasks": ["9.2"] },
    { "id": 25, "tasks": ["10.1", "10.2"] },
    { "id": 26, "tasks": ["11.1", "11.2", "11.3", "11.4"] },
    { "id": 27, "tasks": ["12.1"] },
    { "id": 28, "tasks": ["14.1", "15.1", "16.1", "18.1", "21.1", "23.1"] },
    { "id": 29, "tasks": ["14.2", "15.2", "16.2", "17.1", "21.2"] },
    { "id": 30, "tasks": ["14.3", "17.2", "23.2"] },
    { "id": 31, "tasks": ["14.4"] },
    { "id": 32, "tasks": ["19.1"] },
    { "id": 33, "tasks": ["19.2"] },
    { "id": 34, "tasks": ["19.3"] },
    { "id": 35, "tasks": ["20.1"] },
    { "id": 36, "tasks": ["21.3"] },
    { "id": 37, "tasks": ["22.1"] },
    { "id": 38, "tasks": ["24.1", "24.2"] },
    { "id": 39, "tasks": ["25.1"] },
    { "id": 40, "tasks": ["27.1", "27.3"] },
    { "id": 41, "tasks": ["27.2", "27.4"] },
    { "id": 42, "tasks": ["28.1"] },
    { "id": 43, "tasks": ["28.2"] },
    { "id": 44, "tasks": ["27.5", "28.3"] }
  ]
}
```
