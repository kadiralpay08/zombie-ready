# Lane B progress log

- **Lane:** B
- **Branch:** `lane-b`
- **Folder:** `C:\Users\Kadir Alpay\zombie-ready-lane-b`
- **E2E_PORT:** 5174 (for example `$env:E2E_PORT=5174; npm run test:e2e`)
- Entries use the format of `docs/progress-log.md`; Lane A folds them on merge.

## Showtime task 2.1: Checkpoint decision applied, 3D_Track kept (2026-12-03, Lane B)
- **Decision:** 3D_Track kept. The owner chose it at the Checkpoint on 2026-12-03 (task 1.16 entry in `docs/progress-log.md`). three.js `0.187.0`, `@types/three` `0.187.0`, the Three_Chunk size check, the `chromium-3d` project and the 3D_Proof all stay. Lane A removes the proof in task 3.11.
- **Not taken:** the Isometric_Track branch of this task. Requirement 31 and the Isometric_Track properties stay unused.
- **Changes:** this entry and the task status only. No code or test changed, so there was no test run and no Review_Pass.

## Showtime task 2.2: the Art_Addendum (2026-12-03, Lane B)
- **What changed:** `.kiro/steering/art-direction.md` has a new "Art_Addendum: the 3D_Track" section: the 3D house rules (low-poly diorama with the front wall removed, primitives only, flat shading, token colors, no models or textures, the sightline Cutaway, the Simple_Stage fallback, the Graphics_Setting, adaptive Quality_Levels), the camera and parallax order, the scene layer order of Requirement 24.6 for both renderers, the lighting rules (Light_Pools, the Vignette, lights out with ambient at most 35 percent, warm lights at 0, dark windows and the Flashlight_Beam, the darker and greyer Stormy_Sky, Lightning_Events of 1 or 2 flashes), where the sunrise and wildfire colors live in the tokens, the weather and the Particle budgets (3D 600 and 250, Simple 60 and 30), what may animate (DOM and SVG `transform` and `opacity`; House_3D transforms, material opacity, light intensity and light and sky colors), the budgets of Requirements 15 and 47, the character rules, the Title_Screen and Finale composition, and the Item_Prop and Missing_Outline rules.
- **Reworded in the older sections:** "No screen shake" is now the earthquake-only Screen_Shake rule, keeping the limit of 3 flashes per second. Ambient loops are allowed while reduced motion is off (the old "one exception is a gentle idle bob"). "Room slides" became the Camera_Pan. Fog is SVG on the Simple_Stage and distance fog in the 3D_Canvas. Wick and the Family_Avatars are no longer "only inline SVG": they are also House_3D models, and SVG stays on the Simple_Stage and the Share_Card. The warm color family also covers the decorative sunrise and wildfire colors. The Review_Pass viewports are 1280 by 800 and 390 by 844, plus 1440 by 900 and both renderers where Requirement 25 asks.
- **Choices made:** the wildfire sky tokens do not exist yet (Lane A adds them with the weather in Group 6), so the addendum names their place (the `--scene-*` block) and not a token name.
- **Tests:** no test reads this file. No UI change, so no Review_Pass.

## Showtime task 2.3: earlier spec criteria reworded in place (2026-12-03, Lane B)
- **What changed (no criterion added or removed, no number shifted; each file keeps its line count):**
  - `.kiro/specs/game-feel/requirements.md`:
    - Glossary Night_Stage: "cartoon cross-section" became the House_View (House_3D, or the Simple_Stage cross-section as its fallback). Glossary Ghost_Guide: inline SVG, or a House_3D model while the Active_Renderer is 3D.
    - 1.1: the Night_Stage shows the House_View instead of a cross-section (showtime 42 and 48).
    - 1.5: earlier cards stay visible only as list items of the Timeline_Track, which replaces the row of pills (showtime 26.3).
    - 1.10: the slide became the Camera_Pan of showtime Requirement 3, same 600 ms limit (showtime 26.4).
    - 2.1 and 2.8: the Timeline is the Timeline_Track, proportional 0 to 72, with Track_Markers for every Event and Decision_Slot, list items only for presented cards, markers at least 12 by 12 px on separate lanes (showtime 26.3).
    - 3.2 and 4.1: Family_Avatars and Wick may be House_3D models in three-quarter view (showtime 26.21).
    - 6.8 and 7.3: wrong options are Mistake_Options with a Length_Ratio of 1.2 or less, shown in the seeded order (showtime 26.7).
    - 9.5 and 12.5: Beam_Finder is also earned by the Still_Kit_Choice (showtime 26.5).
    - 11.1: the Finale comes before the Result screen (showtime 26.8).
    - 15.13: Scene_Elements may be decorative House_3D objects inside the hidden 3D_Canvas (showtime 26.21).
    - 17.6: the earthquake-only Screen_Shake is the one exception, and the limit of 3 flashes per second stays (showtime 26.2).
  - `.kiro/specs/zombie-ready/requirements.md`:
    - 1.1: the add-Survivor form is part of the Character_Creator, which keeps its controls (showtime 26.6 and 26.20).
    - 2.1: the supplies screen is the Quick_List; the Supplies_Hunt is the main way to record supplies, and the Quick_List keeps the controls, ids and validation (showtime 26.20).
    - 2.10: a restored state with no Threat opens on the Title_Screen and then the Character_Creator (showtime 26.6).
    - 3.6: the screen order now starts with the Title_Screen and the Character_Creator, adds the Supplies_Hunt, and puts the Finale before Result + Autopsy, as showtime Requirement 40 states (showtime 26.6, 26.8, 26.20).
    - 4.8: the skip goes to the Finale, then the Result screen and the Autopsy (showtime 26.8).
    - 10.6: the first screen is the Title_Screen (showtime 26.6).
    - 12.4: the 3D_Canvas and 3D Scene_Elements are decorative too (showtime 26.21).
- **Choices made:** the `validate_spec_format` tool is not available in this session, so I checked the format by hand: every reworded criterion keeps its number, its EARS keywords (WHEN, WHILE, THE ... SHALL) and its place, and `git diff --stat` shows 16 and 7 changed lines with no added or removed line. The main spec's Requirement 4.6 ("show that the family is Zombified") already fits the Finale, so it was left as is.
- **Tests:** no test reads these files. No UI change, so no Review_Pass.

## Showtime task 2.4: decision content rewritten (2026-12-03, Lane B)
- **What changed:** every wrong option of the 28 Decision_Questions in `src/i18n/en.json` is now a Mistake_Option (keys unchanged). The guidance-named mistakes are used where the guidance names one: standing in a doorway and running outside (`earthquake-drop-cover`, `earthquake-in-bed`), sheltering under a bridge (`tornado-safe-location`), a fan as the main cooling (`heat-no-ac`), a closed attic (`hurricane-trapped-flood`, `flood-trapped-building`), a generator in the garage (`general-generator`, `winter-storm-heating`), leaving a pet in a closed car on a warm day (`heat-closed-car`), plus windows and outside walls in a tornado, shouting when trapped, walking or driving through flood water, and turning on lights when gas leaks. The gas oven and stovetop mistake left with the old `winter-storm-heating` wording, because Requirement 19.3 fixes that question's wrong options to the garage and a window or door. The other wrong options are believable everyday choices with no joke word, no number absent from the guidance (the only numbers are "48 hours", which the guidance gives for a full freezer, and "9-1-1" in a correct option), no medical advice and no wording as a recommendation. The `heat-closed-car` option with cracked windows is the everyday choice of Requirement 17.13.
- **winter-storm-heating:** new prompt "The house is cold, the power is out and the shadows are shivering. Where do generators and grills belong?" Wrong options "In the garage, with the door open" and "Inside, near a window or a door". Correct option id `c`, the explanation and both source URLs are unchanged.
- **Lengths:** every question has a Length_Ratio of 1.19 or less (largest: `heat-no-ac` 25/21). The correct option is the strictly longest option in 7 of 28 questions and the strictly shortest in 11 of 28 (at most 14 each).
- **Shortened_Correct_Options (16).** Each new text is a contiguous, same-order, word-for-word excerpt of its guidance sentence in `docs/official-guidance.md`, changing only the case of the first letter and dropping punctuation at the cut. The `correctOptionId`, explanation and `sourceUrls` of each question are unchanged. The fixture `tests/fixtures/pinned-decisions.json` lists the same 16 with old and new text.

| Question | Old text | New text | Guidance sentence |
|---|---|---|---|
| `hurricane-evacuate` | Leave right away | Evacuate, do so immediately | If you live in a mandatory evacuation zone and local officials tell you to evacuate, do so immediately. |
| `hurricane-trapped-flood` | The highest level of the building, but not a closed attic | Go to the highest level of the building | If trapped by flooding, go to the highest level of the building; do not climb into a closed attic. |
| `tornado-safe-location` | The safe location you picked out ahead of time | Go to a safe location you have identified | Immediately go to a safe location you have identified. |
| `tornado-best-room` | A small, interior, windowless room or a basement on the lowest level of a sturdy building | A small, interior, windowless room or basement | The next best protection is a small, interior, windowless room or basement on the lowest level of a sturdy building. |
| `tornado-protect-body` | Use your arms to protect your head and neck, away from windows, doors and outside walls | Use your arms to protect your head and neck | Use your arms to protect your head and neck. |
| `flood-trapped-building` | The highest level, and not a closed attic | Get to the highest level | If trapped in a building, get to the highest level; do not climb into a closed attic. |
| `wildfire-smoky-no-order` | Stay inside in a safe location, or go to a community building where smoke levels are lower | Stay inside in a safe location | If you are not ordered to evacuate but it is smoky, stay inside in a safe location or go to a community building where smoke levels are lower. |
| `earthquake-trapped` | Send a text or bang on a pipe or wall, and use a whistle instead of shouting | Send a text or bang on a pipe or wall | If you are trapped, send a text or bang on a pipe or wall; use a whistle instead of shouting. |
| `winter-storm-warning` | Find shelter right away and stay off roads if at all possible | Find shelter right away | Under a winter storm warning, find shelter right away. |
| `winter-storm-car` | Stay inside the car | Stay inside | Stay off roads if at all possible; if trapped in your car, stay inside. |
| `winter-storm-heating` | Use generators and grills only outdoors and away from windows | Outdoors and away from windows | Only use generators and grills outdoors and away from windows; never heat your home with a gas stovetop or oven. |
| `heat-closed-car` | No, never leave people or pets in a closed car on a warm day | Never leave people or pets in a closed car | Never leave people or pets in a closed car on a warm day. |
| `heat-no-ac` | Find a cooling center and do not rely on a fan as your primary cooling device | Find a cooling center | If air conditioning is not available at home, find a cooling center. |
| `power-fridge-medicine` | Discard it unless the label says otherwise, and ask a doctor or pharmacist about a new supply | Consult a doctor or pharmacist for a new supply | Consult a doctor or pharmacist for a new supply. |
| `general-generator` | Outdoors, at least 20 feet away from windows, doors and attached garages | Outdoors and at least 20 feet away from windows | Use generators only outdoors and at least 20 feet away from windows, doors and attached garages. |
| `general-flood-barricade` | Never drive around the barricade | Never drive around barricades | Evacuate immediately if told to, and never drive around barricades. |

- **Why each was shortened:** paraphrases that are not word-for-word guidance (all 16, Requirement 29.18), correct options that named a wrong option's mistake (the closed attic in `hurricane-trapped-flood` and `flood-trapped-building`, the fan in `heat-no-ac`, "away from windows, doors and outside walls" in `tornado-protect-body`, shouting in `earthquake-trapped`), and options too long for a Length_Ratio of 1.2 (`tornado-best-room`, `wildfire-smoky-no-order`, `power-fridge-medicine`, `general-generator`).
- **Unchanged correct options (12):** `hurricane-high-winds`, `flood-turn-around`, `flood-six-inches`, `wildfire-evacuate`, `wildfire-smoke-mask`, `earthquake-drop-cover`, `earthquake-in-bed`, `heat-stroke`, `power-fridge-time`, `power-warm-food`, `general-gas-smell`, `general-gas-restart`. Each is already a word-for-word guidance excerpt.
- **Medication question:** the correct option of `power-fridge-medicine` is "Consult a doctor or pharmacist for a new supply", which keeps the rule that medication advice is to talk to a doctor or pharmacist. Its wrong options are neutral actions with no dosage or treatment claim.
- **Tests:** `npm test` 778 passed (72 files) with the new content, including the pinning test, which now checks the 16 shortened texts. The e2e decision tests choose options by `data-option` or by the correct text from `en.json` and are unchanged; they run in the group-end check (task 2.14).
- **Review_Pass:** the card layout did not change, only the text, so the Decision_Card screenshots are part of task 2.12 and the group-end check.

## Showtime task 2.5: Length_Ratio enforced in the loader, seeded order confirmed (2026-12-03, Lane B)
- **What changed:** `src/data/loaders/decisions.loader.ts` exports `MAX_LENGTH_RATIO` (1.2), `lengthRatio(texts)` and `isBalanced(texts)`. The loader now rejects a Decision_Catalog in which any question's three final English option texts have a Length_Ratio above 1.2, counting every character including spaces. The error is a `CatalogValidationError` for the catalog `decisions` and the question id, with the ratio and the three lengths in the reason, for example `Catalog "decisions", entry "x": option lengths are unbalanced: Length_Ratio 1.25 is above 1.2 (lengths 25, 20, 22)`. `isBalanced` compares whole numbers (`longest * 5 <= shortest * 6`) so a ratio of exactly 1.2 passes without rounding error.
- **Seeded order confirmed, no change needed:** `seededOptionOrder(seed, questionId, options)` in `src/sim/selection.ts` shuffles the options by the Seed and the question id (purpose `options:<id>`). `src/ui/screens/night.ts` passes that order to the Decision_Card, which numbers the buttons 1 to 3 in displayed order (`aria-keyshortcuts`), and `optionIndexForKey` maps keys 1, 2 and 3 to the option at that displayed position. The shuffle reorders option objects and never touches their text keys, so the correct text is unchanged.
- **Tests:** `tests/unit/data/decisions-loader.test.ts` gained a "Length_Ratio above 1.2" case in the rejection table (names the catalog and the entry) and a boundary test (exactly 1.2 passes, 1.25 fails, spaces count). Related tests (`vitest related` on the loader): 18 files, 208 tests passed; the loader file passes 32 tests.

## Showtime task 2.6: property test for balanced option lengths (2026-12-03, Lane B)
- **What changed:** new `tests/property/decision-lengths.test.ts` (Property 11, Requirements 18.1 and 29.1). For any question of the bundled catalog and any Seed (300 runs), the three final English texts in the seeded display order have a Length_Ratio of 1.2 or less, checked with the loader's `isBalanced` and `lengthRatio`. A second test lists every unbalanced question by id and ratio, so a failure names the question.
- **Result:** 2 passed.

## Showtime task 2.7: property test for verbatim correct options (2026-12-03, Lane B)
- **What changed:** new `tests/property/decision-verbatim.test.ts` (Property 12, Requirements 18.12 and 29.18). For any question and any Seed (300 runs), the correct option shown after the seeded shuffle has the same text as the catalog's correct option, and that text appears word for word in `docs/official-guidance.md`, comparing case-insensitively and ignoring whitespace differences only. A second test lists every question whose correct option is missing from the guidance.
- **Result:** 2 passed. All 28 final correct options (12 unchanged, 16 shortened in task 2.4) are guidance excerpts.

## Showtime task 2.8: property test for no giveaway (2026-12-03, Lane B)
- **What changed:** new `tests/property/decision-giveaway.test.ts` (Property 13, Requirements 18.15, 18.16 and 29.19). For every question (300 runs over the catalog), the final correct option does not contain the whole text of a wrong option, no wrong option contains the whole correct option, and the correct option uses no negation phrase ("not a", "not an", "not the", "do not rely on", "never") followed by the wrong option's text or by a pair of words from it. Words are compared lower-case with punctuation dropped. A word pair made only of stop words ("in a", "of the") does not count, so "Never leave people or pets in a closed car" is not flagged by the stop-word pair "in a".
- **Detector checks:** a second property (300 runs) builds a negated or containing text from generated words and checks that the detector always catches it. A third test pins examples: the old `general-flood-barricade` pair ("Never drive around the barricade" against "Drive around it, just this once") and the old `heat-no-ac` and attic pairs are flagged; the new barricade and closed-car options are not.
- **Choices made:** "quotes the words of a wrong option" is read as the whole wrong text or any two consecutive words of it (not both stop words) right after the negation phrase. Three words missed the old fan giveaway ("do not rely on a fan as" against "Rely on a fan alone").
- **Result:** 3 passed.

## Showtime task 2.9: unit tests for length balance and the shortened options (2026-12-03, Lane B)
- **What changed:** new `tests/unit/decision-content.test.ts` (69 tests). It checks that the correct option is the strictly longest option in at most half the questions (now 7 of 28) and the strictly shortest in at most half (now 11 of 28). For each of the 16 Shortened_Correct_Options in `tests/fixtures/pinned-decisions.json` it checks that the shown text equals the fixture's new text, that a Markdown table row in `docs/progress-log.md` or any Lane_Log under `docs/progress-log/` lists the question id, old text, new text and guidance sentence, that the sentence is in `docs/official-guidance.md`, that the new text is a contiguous, whole-word, same-order excerpt of it (only the first letter's case and the punctuation at the cut may differ), and that the question keeps its `explanationKey`, `correctOptionId` and `sourceUrls`. A last test checks every source URL against the guidance document. The excerpt check has its own examples (added, changed, reordered and split words are rejected).
- **Choices made:** the test reads every `*.md` file under `docs/progress-log/` as well as `docs/progress-log.md`, so it keeps passing after Lane A folds this Lane_Log into the main log, as long as the table row is carried over as written.
- **Result:** 69 passed.
