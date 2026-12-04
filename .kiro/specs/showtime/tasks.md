# Implementation Plan: Showtime

## Overview

The design uses TypeScript, so all tasks use TypeScript (strict mode, Vite, Vitest, fast-check, Playwright) and, on the 3D_Track, three.js `0.187.0`. The tasks deliver the six Delivery_Groups of Requirement 28 in order, with one top-level task per group. Group 1a ends with a Draft_Deploy and a required STOP at the Checkpoint (Requirement 51). Every later group ends with a required group gate and a production redeploy. The tasks are written for the 3D_Track; task 2.1 says what changes if the owner chooses the Isometric_Track.

Rules that apply to every task:

- **Keep existing tests green.** `npm run build`, `npm test` and `npm run test:e2e` stay green after each task. Every existing unit, property and end-to-end test, including the playtest fixes in `tests/e2e/playtest.spec.ts`, keeps passing unchanged, except the tests Requirement 26 lists. A task that adapts a test names it and records why in `docs/progress-log.md` (Requirements 26.16, 26.17, 28.5).
- **Pinned content stays pinned.** No change to `src/sim/engine.ts`, the scoring modules, `src/data/events.json`, `src/data/threats.json`, `src/data/items.json`, the damage values or the balance targets. In the Decision_Catalog, only the wrong-option texts, the Shortened_Correct_Options and the `winter-storm-heating` prompt may change (Requirements 17.10, 20).
- **Pure logic placement.** Pure, deterministic, DOM-free and network-free logic goes in `src/model`, `src/sim`, `src/data` and `src/services` as the design places it. DOM, SVG, canvas, animation and three.js code goes only in `src/ui`. Dependencies point one way (Requirements 27.1 to 27.9).
- **three.js boundary.** `three` is imported only by modules under `src/ui/three/`. It is loaded only as the Three_Chunk through dynamic `import()` and served from the App's own origin (Requirements 27.2, 54.2).
- **Tokens only.** Every color, size, spacing, radius, shadow, duration and z-index comes from `src/ui/styles/tokens.css`. House_3D geometry sizes, camera angles, light intensities, shadow-map sizes and instance counts are named constants in `src/ui/three/constants.ts`, and every House_3D color is read from the tokens (Requirements 22.7, 53.4). Every new text and background pair is added to `tests/unit/contrast.test.ts` (Requirement 22.2).
- **i18n.** Every user-facing string, including Wick lines, room and spot names, weather text and accessible names, goes in `src/i18n/en.json` with stable keys (Requirement 22.6).
- **Sourced advice.** Safety advice comes only from `docs/official-guidance.md` and links its source URL. Medication and device advice is always to talk to a doctor, pharmacist or medical provider. Quantities come only from the guidance and the scenario's 3 days.
- **Privacy, branding and the unofficial notice** follow `.kiro/steering/product.md`. The only new network request is the own-origin Three_Chunk (Requirements 23.7, 54.8).
- **Review_Pass (every UI task, Requirement 25).** Take Playwright screenshots of every changed screen state at 1280 by 800 and 390 by 844, plus 1440 by 900 for any Night_Stage or card layout change. Use both renderers when the House_View changes (Requirement 52.12). Store them in the git-ignored `.playwright-mcp/`, compare them with `.kiro/steering/art-direction.md`, and make up to two refinement passes. Record any difference that remains in `docs/blockers.md`. Record the pass count and result in `docs/progress-log.md`.
- **axe scans.** Every new screen or screen state is added to the `@axe-core/playwright` scans with zero violations on the Simple renderer (Requirement 22.8).
- **Progress log.** Every implementation task adds a dated entry to `docs/progress-log.md`. Test-only sub-tasks (unit, property and e2e tests) write only their own test files. Their results go into the group gate's entry, so test tasks can run in parallel with one implementation task.
- These rules carry the cross-cutting criteria of Requirements 22.1 to 22.11, 23.1 to 23.4, 23.6, 23.9, 25.1 to 25.8, 26.15, 26.16, 26.18, 27.3, 27.4, 28.1, 28.2, 28.4, 28.5, 29.16, 30.15 and 52.1 to 52.9. Requirement 52.13 is applied in tasks 4.9 and 4.13.

## Tasks

- [ ] 1. Delivery Group 1a: pinning tests, 3D_Proof, Draft_Deploy and the Checkpoint
  - [x] 1.1 Write the pinning fixtures and tests (required)
    - Create `tests/unit/pinning.test.ts` and `tests/fixtures/pinned-decisions.json`
    - Pin `src/data/events.json`, `src/data/threats.json` and `src/data/items.json` by recorded SHA-256 hashes of their contents. Also check that the Supplies_Hunt will read item labels and source links only from `items.json`: no other data file under `src/data` may hold an item label key or item source URL
    - Pin the Scenario_Brief damage values, the applicability rules and the threat modifiers by literal values. Pin the three balance targets: zombified at about hour 14 for the unprepared hurricane family, Dawn with every fix, and day 2 to 3 for the partly prepared family
    - Pin, for every Decision_Question, the `correctOptionId`, the explanation text, the `sourceUrls`, the `threat`, the `room`, the Decision_Schedule, the prompt (all except `winter-storm-heating`) and the current correct option text. Leave an empty `shortened` list in the fixture for Requirement 18.18
    - Record an engine-output fixture for a fixed Household, Inventory, Plan, Threat, Seed and Decision_Answers, and assert `runSimulation` equals it
    - Pin the Meeting_Item list (10 ids) and the Physical_Item list (23 ids) by literal ids
    - Every failure message names the pinned item that changed. The tests allow only wrong-option texts, Shortened_Correct_Options and the `winter-storm-heating` prompt to differ
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8, 20.9, 20.10, 20.11, 20.12, 29.14, 35.2, 51.1_

  - [x] 1.2 Add three.js and its documentation
    - Add `three` `0.187.0` to `dependencies` and `@types/three` `0.187.0` to `devDependencies`, both exact with no range prefix
    - Update `.kiro/steering/tech.md`: list `three` (exact version, MIT, the only runtime dependency, imported only under `src/ui/three/`, loaded as the Three_Chunk) and `@types/three` in the allowed dependencies
    - Credit three.js in `README.md` with its MIT license and copyright notice, read from the installed package. Add it to `docs/assets.md` with authors "three.js authors", MIT, the source URL and the statement that all 3D art is built in code with no models or textures
    - Record name, version, license and reason in `docs/progress-log.md`. Extend `tests/unit/readme.test.ts` to require the three.js credit
    - _Requirements: 23.5, 51.5, 54.1, 54.3, 54.4, 54.5, 54.6, 54.7_

  - [x] 1.3 Add the Three_Chunk size check and the layers rule
    - Create `scripts/check-three-chunk.mjs` (Node APIs, never imported from `src/`). It reads the Vite manifest or the `dist/assets` output and fails with a message that names the main entry chunk if that chunk contains three.js code. It logs the Three_Chunk name and gzip size against the 300 kB target, and logs a warning naming the chunk, its size and the target when it is over, while still passing
    - Wire it into `package.json`: `"build": "tsc --noEmit && vite build && node scripts/check-three-chunk.mjs"`
    - Extend `tests/unit/layers.test.ts`: any file that imports `three` or a `three/...` subpath must live under `src/ui/three/`
    - _Requirements: 27.2, 27.6, 47.7, 47.8, 47.16_

  - [x]* 1.4 Write unit tests for the size check script
    - Using fixture build folders, check that it fails on a main chunk with three.js code, logs the gzip size on every run, and warns but passes on a Three_Chunk above 300 kB gzip
    - _Requirements: 55.2, 47.7, 47.8, 47.16_

  - [x] 1.5 Add the pure 3D support modules and the look types
    - `src/sim/camera.ts`: `cameraTargetFor(room, aspect)` at 45° yaw and 30° pitch framing each Stage_Room's bounding box for aspects 0.4 to 3, `clampDrag` (±15° yaw, ±8° pitch, idempotent), and `dprCap(dpr, width)`. Room boxes come from constants shared with `src/ui/three/constants.ts` through a pure module in `src/sim`
    - `src/sim/render-scheduler.ts`: the pure `step(state, input, ctx)` state machine with the states `idle`, `once` and `running` and the inputs of Requirement 46.1
    - `src/sim/renderer-choice.ts`: `activeRenderer(choice, webgl2, contextLost)`
    - `src/sim/weather.ts` (first part): `PARTICLE_BUDGET(width)` and a pure lightning scheduler that gives at most one lightning event per 8 s, at most 2 flashes per event, never more than 3 flashes in any one second, and no flash under reduced motion
    - `src/model/look.ts` (first part): the option lists and the `SurvivorLook` and `PetLook` types of the design
    - _Requirements: 13.6, 13.7, 16.3, 34.1, 34.2, 45.1, 45.2, 45.5, 46.1, 46.7, 48.4, 49.1, 55.1_

  - [x]* 1.6 Write property test for the camera target
    - **Property 25: Camera target frames every room for every aspect**
    - **Validates: Requirements 45.1, 45.2, 55.1**

  - [x]* 1.7 Write property test for the drag clamp
    - **Property 26: Drag clamp is bounded and idempotent**
    - **Validates: Requirements 45.5, 55.1**

  - [x]* 1.8 Write property test for the DPR cap
    - **Property 27: DPR cap follows the width rule**
    - **Validates: Requirements 46.7, 55.1**

  - [x]* 1.9 Write property test for the Render_Scheduler
    - **Property 28: Render_Scheduler renders on change, never while idle or hidden**
    - **Validates: Requirements 46.2, 46.3, 46.6, 15.11, 55.1**

  - [x]* 1.10 Write property test for the lightning scheduler
    - **Property 31: Lightning scheduler respects the flash limits**
    - **Validates: Requirements 13.6, 13.7, 16.3**

  - [x]* 1.11 Write property test for the Active_Renderer choice
    - **Property 32: Active_Renderer falls back to Simple when it must**
    - **Validates: Requirements 48.4, 49.1, 55.1**

  - [x] 1.12 Build the three.js kit for the proof
    - Under `src/ui/three/`: `renderer.ts` (the one `WebGLRenderer`, antialias, no post-processing, pixel ratio from `dprCap`, resize to the panel within one frame, context-loss hooks), `constants.ts`, `tokens.ts` (reads token colors from computed CSS custom properties), `materials.ts` (`MeshLambertMaterial` cache keyed by token and kind, flat shading), `primitives.ts` (box, cylinder, sphere, capsule, rounded variants, back-face outline shell in the outline token)
    - `scene-graph.ts`: the dollhouse with main floor (kitchen, living room, front door hall, garage), upper floor (bedroom, bathroom), basement, yard and a cut-away roof. Add the Props of Requirement 2 as named groups, plus a sky backdrop, far houses and a ground plane
    - `avatar3d.ts`: one chibi Survivor built from a `SurvivorLook`, with `curly` hair, `glasses` and a `wheelchair`. `wick3d.ts`: Wick with a lantern light
    - Basic lights: moonlight (the only shadow caster), hemisphere light, warm point lights in lamps and candles, lit windows, a flashlight spotlight. A rain `InstancedMesh` within the Particle_Budget, and a Lightning_Flash driven by the pure lightning scheduler
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.13, 2.16, 42.2, 42.3, 42.4, 42.5, 42.6, 42.7, 42.9, 42.10, 23.1, 43.1, 43.2, 43.4, 44.2, 44.3, 44.5, 44.6, 47.3, 47.4, 47.5, 51.2, 53.4_

  - [x] 1.13 Build the 3D_Proof screen at `/?proof=3d`
    - Create `src/ui/three/proof.ts`. When the query is `proof=3d`, the main entry probes WebGL2 and loads the proof by dynamic `import()`. Without the query, the app's flow, screens and tests are unchanged
    - Add the DOM buttons "Go to the kitchen", "Go to the garage", "Lights out" (then "Lights on") and "Rain and lightning". Camera_Pan between the two rooms takes 600 ms or less, with an instant cut under reduced motion. Lights out turns the warm point lights off, darkens the windows and turns the flashlight spotlight on
    - "Rain and lightning" shows hurricane rain as one instanced mesh within the Particle_Budget and one Lightning_Flash event of at most 2 flashes. Under reduced motion it shows the still stormy sky, 0 Particles, no flash and the visible text "Lightning is off because reduced motion is on."
    - Write a `#scene-mirror` (hidden, `aria-hidden="true"`) with `data-renderer`, `data-room`, `data-lights`, `data-windows`, `data-flashlight`, `data-weather`, `data-particles`, `data-motion`, `data-frames`, `data-draw-calls`, `data-triangles` and `data-lightning-count`, plus room and `data-prop` children
    - Use one 3D_Canvas with `aria-hidden="true"` and render on demand through the Render_Scheduler. When WebGL2 is missing, show "3D graphics are not available on this device."
    - Add all strings to `en.json`. Run the Review_Pass of the proof at 1280 by 800 and 390 by 844
    - _Requirements: 3.2, 3.6, 44.4, 46.2, 46.3, 48.7, 51.2, 51.3, 51.4, 51.12, 51.13, 53.1_

  - [x] 1.14 Add the `chromium-3d` project and the proof e2e test (required)
    - Add the `chromium-3d` project to `playwright.config.ts`. It runs only `tests/e2e/3d/**` with SwiftShader (`--enable-unsafe-swiftshader`) and makes no pixel comparison. Keep the default `chromium` project running every other spec, and exclude `tests/e2e/3d/**` from it
    - `tests/e2e/3d/proof.spec.ts`: read the Scene_Mirror for the rooms and Props, the camera buttons (`data-room`), lights out (`data-lights`, `data-windows`, `data-flashlight`), and the canvas `aria-hidden`. Check "Rain and lightning" at 1280 and 390 px: `data-weather` names rain, `data-particles` is above 0 and within budget, and `data-lightning-count` reaches 1 or 2 and never exceeds 2. Under reduced motion, check 0 Particles, a lightning count of 0 and the visible text
    - Default-project test: stub `getContext("webgl2")` to return `null` through an init script (task 3.17 later turns WebGL off for the whole project) and check the fallback text
    - _Requirements: 51.6, 51.14, 55.3_

  - [x] 1.15 Group 1a gate and Draft_Deploy (required)
    - Run `npm run build`, `npm test` and `npm run test:e2e` (both Playwright projects) with 0 failed and 0 skipped tests
    - Record the Three_Chunk gzip size that the size check logged
    - Make a Draft_Deploy with `netlify deploy --build` and **without `--prod`**. Verify that the draft URL answers HTTP 200 and that the Live_Site is unchanged
    - Add a `docs/progress-log.md` entry with the date, the draft URL, the draw calls and triangles from the Scene_Mirror, the drawn rain Particle count of the "Rain and lightning" demo, the Three_Chunk gzip size and any frame-time numbers observed
    - _Requirements: 47.17, 51.6, 51.7_

  - [~] 1.16 CHECKPOINT: report the draft URL to the owner and STOP (required)
    - Give the owner the draft URL, the gzip size of the Three_Chunk, the draw calls, the triangles and the rain Particle count, and ask for the Checkpoint decision: 3D_Track or Isometric_Track
    - **Do not continue past this task until the owner decides. No task of Group 1b or later may start before the owner states the decision.**
    - When the owner decides, record the decision and its date in `docs/progress-log.md`
    - _Requirements: 51.8, 51.9_

- [ ] 2. Delivery Group 1b: Checkpoint decision, Art_Addendum and decision fixes
  - [~] 2.1 Apply the Checkpoint decision
    - 3D_Track: keep three.js, `@types/three`, the size check, the `chromium-3d` project and the proof (removed in task 3.11). Record "3D_Track kept" in `docs/progress-log.md`
    - Isometric_Track: remove `three`, `@types/three`, `src/ui/three/` including the proof, the three.js parts of `scripts/check-three-chunk.mjs` and its build step, the `tests/e2e/3d/` folder, the `chromium-3d` project and the three.js allowance in `.kiro/steering/tech.md`, the README and `docs/assets.md`. Record the removal in `docs/progress-log.md`. Then revise tasks 3 to 7 of this file for Requirement 31 and Properties 29.28 and 29.29 in place of the House_3D, Graphics_Setting and Properties 25 to 32 tasks, per Requirements 51.11 and 52.10 to 52.11, before continuing
    - _Requirements: 29.28, 29.29, 31.1, 31.2, 31.3, 31.4, 31.5, 31.6, 31.7, 31.8, 31.9, 31.10, 31.11, 31.12, 31.13, 31.14, 51.10, 51.11, 52.10, 52.11_

  - [~] 2.2 Write the Art_Addendum
    - Add the Art_Addendum to `.kiro/steering/art-direction.md` for the chosen track: weather, lighting, camera and parallax order, Title_Screen and Finale composition, the performance budgets of Requirements 15 and 47, and the scene layer order of Requirement 24.6
    - Replace "No screen shake" with the earthquake-only Screen_Shake rule and keep the limit of 3 flashes per second. State the Particle_Budget, the animated properties (DOM and SVG `transform` and `opacity`; House_3D object transforms, material opacity, light intensity and light and sky colors), and that ambient loops are allowed while reduced motion is off
    - State where the warm sunrise and wildfire-sky colors live in the tokens, the Light_Pool and Vignette rules, the 3D rules (low-poly diorama, primitives only, flat shading, token colors, no models or textures, fixed three-quarter camera, Drag_Limits, Simple fallback, Graphics_Setting), the character rules (chibi models, the 3D Creator_Preview turntable, 2D SVG avatars on Simple and the Share_Card, look option lists, equal dignity, harmless zombified variant), the Item_Prop and Missing_Outline rules and the Review_Pass viewports
    - Reword the sentences that say Wick and the Family_Avatars are only inline SVG, and remove any sentence that contradicts this spec
    - _Requirements: 12.9, 24.1, 24.2, 24.3, 24.4, 24.5, 24.6, 24.7, 24.8, 24.9, 24.10, 24.11, 24.12, 26.2_

  - [~] 2.3 Reword the earlier spec criteria
    - Reword in place, without shifting numbers, in `.kiro/specs/zombie-ready/requirements.md` and `.kiro/specs/game-feel/requirements.md`:
      - game-feel 17.6 (Screen_Shake)
      - game-feel 1.5, 2.1 and 2.8 (Timeline_Track)
      - game-feel 1.10 (Camera_Pan)
      - game-feel 9.5 and 12.5 (Still_Kit_Choice)
      - game-feel 6.8 and 7.3 (Mistake_Options of balanced length)
      - the first-screen criteria (Title_Screen, Character_Creator)
      - the result-below-the-night criteria (Finale first)
      - the Supplies-screen criteria (Supplies_Hunt is the main way, Quick_List keeps the controls)
      - the cross-section, tile-grid and slide criteria (House_View, Simple_Stage fallback, Camera_Pan)
      - the avatar and Wick criteria (3D models and three-quarter view allowed)
    - Run `validate_spec_format` on each edited spec document. Record each change in `docs/progress-log.md`
    - _Requirements: 26.1, 26.2, 26.3, 26.4, 26.5, 26.6, 26.7, 26.8, 26.20, 26.21, 26.27_

  - [~] 2.4 Rewrite the decision content
    - In `src/i18n/en.json`, rewrite every wrong option as a Mistake_Option, keeping the keys. Use the guidance-named mistakes: doorway, running outside, under a bridge, a fan as main cooling, a closed attic, heating with the gas oven or stovetop, a generator in the garage, a pet or person in a closed car on a warm day. Other wrong options are believable everyday choices with no joke words, no number absent from the guidance, no medical advice and no wording as a recommendation. Story wording stays in the prompts
    - Where a correct option is a paraphrase, or cannot meet Length_Ratio ≤ 1.2, or names a wrong option's mistake, replace it with a Shortened_Correct_Option: a contiguous, same-order, verbatim excerpt of its guidance sentence, adjusting only the case of the first letter and the punctuation at the cut. Keep the `correctOptionId`, the explanation and the `sourceUrls`
    - Balance the lengths so every question has Length_Ratio ≤ 1.2, and so the correct option is the strictly longest in at most half the questions and the strictly shortest in at most half
    - Rewrite the `winter-storm-heating` prompt to ask where generators and grills belong when the house is cold and the power is out (cartoon-spooky, with no new safety statement). Its wrong options are "in the garage" and "near a window or a door". Keep its correct option id, explanation and both source URLs. The alternative "which way is NOT safe" form of Requirement 19.6 is not used
    - Keep the existing decision tests that pick options by `data-option` or by the correct I18n text unchanged. They read the final text
    - Update `tests/fixtures/pinned-decisions.json`: the final correct option texts, and the `shortened` list with question id, old text and new text. List every Shortened_Correct_Option in `docs/progress-log.md` with the question id, old text, new text and guidance sentence
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8, 17.9, 17.10, 17.11, 17.12, 17.13, 18.1, 18.2, 18.3, 18.10, 18.11, 18.12, 18.13, 18.14, 18.15, 18.16, 18.17, 18.18, 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 20.9, 20.10, 26.15, 26.18_

  - [~] 2.5 Enforce Length_Ratio in the loader and confirm the seeded order
    - Extend `src/data/loaders/decisions.loader.ts` to reject a catalog in which any question has Length_Ratio > 1.2 (counting every character of the final English text), with an error that names the Decision_Catalog and the question
    - Confirm `seededOptionOrder` in `src/sim/selection.ts` orders the options by Seed and question id in the Decision_Card, that keys 1, 2 and 3 choose the option at that displayed position, and that the correct text is unchanged
    - _Requirements: 18.4, 18.5, 18.7, 18.8, 18.9, 18.10, 27.5_

  - [~] 2.6 Write property test for balanced option lengths (required)
    - **Property 11: Option lengths are balanced**
    - **Validates: Requirements 18.1, 29.1**

  - [~] 2.7 Write property test for verbatim correct options (required)
    - **Property 12: Every final correct option appears verbatim in the guidance**
    - **Validates: Requirements 18.12, 29.18**

  - [~] 2.8 Write property test for no giveaway (required)
    - **Property 13: No giveaway in the options**
    - **Validates: Requirements 18.15, 18.16, 29.19**

  - [~] 2.9 Write unit tests for length balance and shortened options (required)
    - `tests/unit/decision-content.test.ts`: the correct option is the strictly longest in at most half the questions and the strictly shortest in at most half. Every Shortened_Correct_Option is a contiguous, same-order excerpt of its guidance sentence, keeps its `explanationKey`, `correctOptionId` and `sourceUrls`, and is listed in `docs/progress-log.md` with question id, old text, new text and sentence. Every source URL of the rewritten questions is in `docs/official-guidance.md`
    - _Requirements: 18.2, 18.3, 29.2, 29.15, 29.20_

  - [ ]* 2.10 Write unit tests for option positions, the deny-list, the named mistakes and loader rejection
    - Over 300 Seeds, the correct option of each question appears in all three positions. No wrong option has a deny-list word or a number absent from the guidance. Each guidance-named mistake appears in a question of the matching topic, and the cracked-window option is not counted. The loader rejects a Length_Ratio above 1.2 and names the question
    - _Requirements: 18.6, 18.9, 29.4, 29.5, 29.6_

  - [ ]* 2.11 Write property test for the seeded option order
    - **Property 10: Seeded option order is a deterministic permutation that preserves the correct text**
    - **Validates: Requirements 18.4, 18.5, 18.8, 29.3**

  - [~] 2.12 Add the Still_Kit_Choice and the Beam_Finder path
    - Create `src/ui/components/still-kit-choice.ts`. Under reduced motion with enough flashlights, the still Flashlight_Moment shows the lit kit named in text and a button "Pick up the kit: {spot}". Activating it ends the moment, announces the result and records a found-kit result. Skip or Next ends the moment without one. There is no timer, beam movement or animation, and no Inventory, Plan, meter or hours change
    - Make `src/sim/badges.ts` award Beam_Finder for either way of finding the kit. Change the badge description in `en.json` only where it names the beam alone
    - Run the Review_Pass of the still Flashlight_Moment at 1280 by 800, 1440 by 900 and 390 by 844
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7, 21.8_

  - [ ]* 2.13 Write e2e test for the Still_Kit_Choice by keyboard
    - Under reduced motion, choosing the lit kit by keyboard earns Beam_Finder, skipping does not, and the "Lights out" result is the same both ways
    - _Requirements: 21.3, 21.4, 21.6, 30.12_

  - [~] 2.14 Group 1b gate and production redeploy (required)
    - Run `npm run build`, `npm test` and `npm run test:e2e` (both Playwright projects) with 0 failed and 0 skipped tests
    - Record the Three_Chunk gzip size. (`npm run test:perf` arrives in Group 2; note "not yet available")
    - Redeploy with `netlify deploy --prod --build` to `zombie-ready-72h` and verify that the Live_Site URL answers HTTP 200
    - Add a `docs/progress-log.md` entry with the date, the deploy URL, what shipped and the test results of this group's test tasks
    - _Requirements: 28.3, 28.7, 29.17, 28.12, 47.17_

- [ ] 3. Delivery Group 2: House_View, House_3D, Simple_Stage, Scene_Mirror and card fixes
  - [~] 3.1 Add the pure verdict and label functions
    - `src/sim/verdict.ts`: `verdict({ passed, meterAfter })` returns `zombified` exactly when `meterAfter === 0`, otherwise `pass` or `fail`
    - `src/sim/label.ts`: `capitalizeLabel` (idempotent, keeps the numbering). `src/ui/format.ts` re-exports it as `capitalizeFirst`, so every screen uses the same text
    - _Requirements: 4.10, 5.1, 5.4, 5.5, 27.1_

  - [ ]* 3.2 Write property test for the verdict
    - **Property 1: Verdict totality and the zombified rule**
    - **Validates: Requirements 4.10, 29.8**

  - [ ]* 3.3 Write property test for label capitalization
    - **Property 2: Label capitalization is idempotent and preserves the rest**
    - **Validates: Requirements 5.1, 5.4, 29.9**

  - [~] 3.4 Add the look defaults
    - Extend `src/model/look.ts` with `defaultSurvivorLook(id, type)` and `defaultPetLook(id, type)` (deterministic, valid, spread over the lists, infant gets no mobility aid) and `isValidSurvivorLook` and `isValidPetLook`
    - Until Group 3 stores looks on members, the Scene_State derives each avatar's look from these defaults
    - _Requirements: 34.4, 34.6, 27.7_

  - [~] 3.5 Add the Scene_State, the Scene_Mirror serializer and the first Lighting_State rule
    - `src/sim/lighting.ts` (first part): warm lights and lit windows on exactly while "Lights out" has not been presented, the flashlight on exactly when it has been presented and the Inventory holds at least one flashlight, and the far windows dark from hour 0 under a power outage
    - `src/sim/scene.ts`: `buildSceneState(input)` with the eight rooms and their Props (a `ROOM_PROPS` table), the focused room from the Room_Map, avatars with look and reaction, the Wick expression, and the renderer, motion and camera fields. Weather, Dawn_Mix, Water_Level, particles and shake count start at their neutral values until Groups 5 and 6 fill them in. Items stay empty until task 5.10
    - `src/sim/scene-mirror.ts`: `serializeScene` and `parseScene` as a round-trip pair over the root attributes and the room, prop, item, avatar, Wick and preview children of Requirement 50. It holds member ids only, never typed names
    - _Requirements: 2.10, 3.8, 13.4, 13.5, 44.1, 44.3, 44.4, 44.5, 50.1, 50.4, 50.5, 50.6, 50.9, 27.1, 27.7_

  - [ ]* 3.6 Write property test for the Scene_State
    - **Property 22: Scene_State is deterministic, round-trips, and its items match the stage props**
    - Write determinism and the round trip now. Task 5.10 extends the generator with inventories for the item clause
    - **Validates: Requirements 50.6, 55.1, 29.32**

  - [~] 3.7 Build the HouseView controller
    - Create `src/ui/components/house-view.ts` with the `HouseRenderer` interface of the design, the WebGL2 probe, the one `#scene-mirror` element (hidden, `aria-hidden="true"`, `data-testid="scene-mirror"`, out of the tab order, hidden in print) and the single `requestAnimationFrame` loop driven by the Render_Scheduler
    - `setScene` draws through the Active_Renderer and writes the mirror from the same Scene_State value in the same frame. Render counters update after each rendered frame, and are `0` under Simple. Rendering stops while the document or the screen is hidden
    - _Requirements: 15.4, 15.5, 46.4, 46.6, 46.9, 47.6, 50.2, 50.3, 50.7, 50.8, 50.10_

  - [~] 3.8 Build the Simple_Stage renderer
    - Create `src/ui/components/simple-stage.ts` and `src/ui/svg/rooms.ts` from today's `stage.ts` and `svg/art.ts` scene: one cross-section of the eight rooms, each Prop of Requirement 2 marked `data-prop`, each room with its own floor, wall and trim tokens, rounded shapes with thick soft outlines, decorative `aria-hidden="true"` art, and lit or dark windows
    - Camera_Pan is a CSS `transform` slide of the room layer in 600 ms or less as one layer, an instant cut under reduced motion, no pan when the room stays the same, and an instant cut when returning to the Night. Show the focused room's name as visible text and set `data-room` on the Night_Stage
    - Build the Cast_Strip on a solid panel with 2D SVG avatars carrying `data-reaction`, the `data-look-*` attributes and capitalized labels. Keep the Simple budget: at most 1200 SVG elements, `transform` and `opacity` only, and no Particles
    - Run the Review_Pass with each of the eight rooms in focus at 1280 by 800, 1440 by 900 and 390 by 844
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 2.13, 2.14, 2.15, 2.16, 3.1, 3.2, 3.3, 3.4, 3.6, 3.7, 3.8, 3.10, 14.11, 32.1, 32.4, 32.5, 32.6, 47.12, 48.10_

  - [~] 3.9 Fix the Night_Stage cards
    - In `src/ui/screens/night.ts` and its styles, lay out a Scene_Panel and a separate solid Card_Panel: below at 900 px or less, beside it above 900 px. The Card_Panel gets the height its content needs and the Scene_Panel keeps at least 160 px at 390 by 844. There is no Inner_Scroll at any Target_Viewport. At 1280 by 800 and 1440 by 900 everything fits without document scroll. Next and skip stay in a fixed position, there is no horizontal scroll from 320 to 1920 px, body text is at least 16 px, and below 390 by 844 the document scrolls
    - Event_Card: exactly one Verdict_Stamp reading PASS, FAIL or ZOMBIFIED with an icon and `data-verdict`. Keep `data-outcome`, the class `card`, the h3 and `data-event`. Remove the "Survived" text. Show the stamp text at once. Show all content and source links
    - Use `capitalizeLabel` for the avatar labels, story lines, Autopsy, Result and accessible names. Typed names stay as typed
    - Wick: the Speech_Bubble carries `data-card` and `data-line` and gets a new line for each card before the announcement, from outcome lists, a new `ghost.line.question.*` list (at least 3 lines of 1 to 120 characters with no advice), and moment lines for the Flashlight_Moment, Go_Bag_Game and Go_Bag_Report. The line is chosen by Seed and card id, refreshed on return to the Night, and announced with the card as one message
    - Run the Review_Pass of every card state at 1280 by 800, 1440 by 900 and 390 by 844, checking for no Inner_Scroll and the whole card in view
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 25.2, 25.7_

  - [ ]* 3.10 Write property and unit tests for Wick lines
    - **Property 3: Wick line choice is deterministic and well-formed**
    - Also check that every list (pass, fail, zombified, question, correct, wrong, unanswered, flashlight, go-bag) exists in `en.json` with at least 3 lines
    - **Validates: Requirements 6.3, 6.10, 29.13**

  - [~] 3.11 Build the House3D renderer on the real screens and remove the proof
    - Create `src/ui/three/house3d.ts` implementing `HouseRenderer`. It builds the house from `SceneState.rooms` through `scene-graph.ts` with each Prop as a named group equal to its `data-prop`. It has the parallax depths (sky, far houses, house, foreground fog), merged static geometry and `InstancedMesh` for repeats, and `moveTo` to re-parent the one canvas between screens without a second WebGL context. The foreground fog stays out of the Card_Panel, never covers text or controls, and is decorative. Only three.js core and addons inside the `three` package are used, bundled from the App's own origin
    - HouseView loads the Three_Chunk with dynamic `import()` only while the Active_Renderer is 3D, shows Simple until it is ready, and switches with no shift of text or controls. The Night_Stage uses HouseView
    - Remove `src/ui/three/proof.ts`, its route and `tests/e2e/3d/proof.spec.ts`. Move its still-relevant checks into task 3.19
    - Run the Review_Pass of the Night_Stage with each room in focus on both renderers
    - _Requirements: 3.1, 3.4, 3.5, 3.9, 54.2, 54.3, 42.1, 42.2, 42.3, 42.4, 42.5, 42.6, 42.7, 42.8, 42.9, 42.10, 42.11, 47.1, 47.2, 47.11, 51.10, 52.12_

  - [~] 3.12 Build the chibi avatars and Wick in 3D
    - Complete `src/ui/three/avatar3d.ts` for every Survivor_Type and Pet type (distinct grayscale silhouettes) and every look field: skin on head and hands, 8 hair shapes, hair color, outfit token, accessories, cane and wheelchair, coat color, 6 coat patterns and collar token. Use at most 16 meshes per avatar, with equal detail and dignity
    - Add the Avatar_Reactions idle, cheer, wince, shrug, zombified and celebrate as object-transform poses. The zombified pose is the same for every skin tone and keeps the mobility aid. Complete `wick3d.ts` (at most 12 meshes, with expressions as poses). Faces turn about 45° toward the camera with a soft floor shadow
    - Rebuild only a changed member's figure within one frame
    - Run the Review_Pass of a Survivor of each type, each Pet type and a wheelchair user on both renderers
    - _Requirements: 32.1, 32.2, 32.3, 32.4, 32.6, 32.7, 32.8, 32.11, 43.1, 43.2, 43.3, 43.4, 43.5, 43.6, 43.7, 43.8, 43.9_

  - [~] 3.13 Build the Camera_Rig, View_Drag, picking and the DOM room and spot lists
    - Create `src/ui/three/camera-rig.ts`: tween to `cameraTargetFor` in 600 ms or less with ease-in-out, an instant cut under reduced motion, and `data-camera` `moving` or `still`. Mouse and pen drag above 8 px is clamped by `clampDrag`. Touch is yaw-only with `touch-action: pan-y`. Spring-back takes 600 ms or less. Drags are ignored under reduced motion, a focus change ends a drag, and a Screen_Shake offset moves the position, not the target
    - Picking: a tap that moves 8 px or less on a room or Search_Spot runs the same action as the matching DOM button, with the same focus move and announcement
    - Add a DOM room list (and a spot list, used from Group 4) of real buttons with accessible names outside the canvas, shared with the Simple_Stage
    - _Requirements: 3.2, 3.3, 3.5, 3.6, 45.1, 45.2, 45.3, 45.4, 45.5, 45.6, 45.7, 45.8, 45.9, 45.10, 45.11, 45.12, 53.2, 53.6_

  - [~] 3.14 Add the Graphics_Setting, the fallback and context-loss handling
    - Create `src/ui/components/graphics-setting.ts` and add it to every settings panel: a radio group "Graphics" with "3D" and "Simple". Picking an option saves `settings.graphics`, switches within 1 s without a reload, keeps every game value and the focused control, and announces "Graphics: 3D" or "Graphics: Simple"
    - With no saved choice, use 3D when WebGL2 is present and write nothing. When WebGL2 is missing, disable "3D" and show "3D graphics are not available on this device." If the chunk load or renderer creation fails, use Simple for the session and announce "Switched to Simple graphics." once
    - Context_Loss: switch to Simple within 1 s, keep the state, do not reload, announce "3D graphics stopped. Switched to Simple graphics." once per session, leave `settings.graphics` unchanged, and write `data-renderer="simple"` and `data-context-lost="true"`. On restore, stay on Simple and dispose the old resources. Picking 3D again creates a fresh canvas, and stays on Simple if that fails
    - Extend `src/services/app-state.ts` to accept a missing `settings.graphics`, `3d` or `simple`, and report any other value as `range` at `settings.graphics`. Include it in export and import, and remove it on delete-all
    - Run the Review_Pass of the settings panel in both states
    - _Requirements: 48.1, 48.2, 48.3, 48.4, 48.5, 48.6, 48.7, 48.8, 48.9, 48.11, 48.12, 49.1, 49.2, 49.3, 49.4, 49.5, 49.6_

  - [ ]* 3.15 Write unit tests for the graphics setting and renderer fallback
    - Validator cases for missing, `3d`, `simple` and an invalid value. The renderer switch keeps the state. The chunk-failure and context-loss paths announce once
    - _Requirements: 48.5, 48.8, 49.2_

  - [~] 3.16 Finish 3D accessibility, stacking and print
    - The 3D_Canvas has `aria-hidden="true"` and `role="presentation"`, no `tabindex` and no fallback content. It sits below the Card_Panel and every control and gets no pointer events there. No text is drawn into the canvas. The Scene_Mirror and canvas are hidden in print. The lights, windows and focused room are stated in visible stage status text for both renderers
    - _Requirements: 2.14, 13.4, 22.5, 22.12, 32.9, 50.10, 53.1, 53.3, 53.5, 53.7_

  - [~] 3.17 Turn off WebGL in the default project and adapt the existing tests (required)
    - Launch the default `chromium` project with `--disable-webgl` and `--disable-3d-apis`, so every existing spec runs on the Simple_Stage. Remove the init-script stub of task 1.14
    - Adapt only these, as Requirement 26 lists:
      - `tests/e2e/flows.spec.ts`: PASS, FAIL or Zombified instead of "Survived"
      - tests reading the `outcome` or `card-verdict` test ids: read the single Verdict_Stamp
      - `accessibility.spec.ts`: `.card .outcome` becomes the Verdict_Stamp
      - `night-stage.spec.ts`, `decision-card.spec.ts`, `decision-helpers.ts`, `live-rerun.spec.ts` and `ghost-guide.spec.ts`: read the Scene_Mirror, `data-room` and the timeline list items instead of the tile grid, `--stage-col` and `--stage-row`, inner scroll or pill classes
      - `avatars.spec.ts`: keep the case-insensitive check and add a case-sensitive one
    - List every adapted test and the two projects in `docs/progress-log.md`
    - _Requirements: 26.9, 26.10, 26.12, 26.13, 26.16, 26.17, 55.3, 55.6_

  - [ ]* 3.18 Write e2e tests for the card fixes and the rooms
    - At each Target_Viewport, for every Event and every Decision_Question pending and revealed: no Inner_Scroll, the whole card in view, and Next and skip in view. No document scroll at 1280 by 800 and 1440 by 900. FAIL, PASS and ZOMBIFIED stamps, with no "Survived" text. Case-sensitive capitalized labels. The bubble `data-card` equals the current card after each Next. Props per room via `data-prop` and the focused room via `data-room`, for both renderers
    - _Requirements: 30.1, 30.2, 30.3, 30.4, 30.5, 30.6_

  - [ ]* 3.19 Write `chromium-3d` and default-project e2e tests for the renderers
    - `tests/e2e/3d/`: canvas `aria-hidden`. The Graphics_Setting survives a reload for both values, and Simple makes no Three_Chunk request. A Context_Loss forced through `WEBGL_lose_context` switches to `simple` with one announcement while the same card and meter stay, a restore keeps Simple, and picking 3D returns to `3d`. Draw calls, triangles and Particles stay within budget on the Night_Stage at 1280 and 390 px. The Frame_Counter is flat on an Idle_Scene under reduced motion and while hidden. `data-dpr` is 2 at 1280 and 1.5 at 390 with device scale 3. Exactly one WebGL canvas across screen changes
    - Default project: `data-renderer="simple"`, the disabled "3D" option with its text, no Three_Chunk request, and a whole night (every card, decisions, Flashlight_Moment, Go_Bag_Game) playable to the result
    - _Requirements: 42.7, 46.2, 46.6, 46.9, 47.1, 47.2, 48.2, 48.7, 49.1, 49.4, 49.5, 54.8, 55.4, 55.5_

  - [~] 3.20 Add the Perf_Test and `npm run test:perf` (required)
    - Create `playwright.perf.config.ts` (`workers: 1`, `retries: 2`, `headless: false`, Chromium with hardware acceleration and `--ignore-gpu-blocklist`) and `tests/perf/night.perf.ts`, outside the `tests/e2e` folder so `playwright.config.ts` never picks it up. (The design names `tests/e2e/perf/`. `tests/perf/` meets its rule that the file lives outside the e2e run.)
    - Read the GPU renderer string through `WEBGL_debug_renderer_info` and fail with "no GPU was used" for SwiftShader or llvmpipe. Measure the 95th percentile frame interval over 3 s on the Night_Stage: hurricane at 1280 by 800 and 390 by 844 on 3D, and hurricane at 390 by 844 on Simple, unthrottled (20 ms or less) and with CPU throttle 4 (40 ms or less). Weather cases follow in task 7.9
    - Add `"test:perf"` to `package.json`. Document it in `README.md` and in `.kiro/steering/tech.md` (headed, real GPU, outside the 0-failed gate). Record the script and config in `docs/progress-log.md`
    - _Requirements: 15.6, 15.7, 15.12, 15.13, 26.19, 28.6, 47.13, 47.14, 54.4, 54.7, 55.7_

  - [ ]* 3.21 Extend the axe scans for the Night_Stage
    - With Simple: Event_Card, Decision_Card before and after the answer, Flashlight_Moment including the Still_Kit_Choice, Go_Bag_Game and report. With `chromium-3d`: an Event_Card and a Decision_Card before and after the answer
    - _Requirements: 22.8, 55.4_

  - [~] 3.22 Group 2 gate and production redeploy (required)
    - Run `npm run build`, `npm test` and `npm run test:e2e` (both projects) with 0 failed and 0 skipped tests
    - Run `npm run test:perf` and record the 95th percentile per case, the peak animated-element count, the peak draw calls and triangles, and the GPU string. A failure after the reductions of Requirement 15.9 goes to `docs/blockers.md` and does not block
    - Record the Three_Chunk gzip size. Redeploy with `netlify deploy --prod --build` to `zombie-ready-72h` and verify HTTP 200 on the Live_Site URL
    - Add a `docs/progress-log.md` entry with the date, the deploy URL and what shipped
    - _Requirements: 15.9, 15.14, 15.15, 28.3, 28.7, 29.17, 28.8, 28.9, 28.12, 47.15, 47.17_

- [ ] 4. Delivery Group 3: Title_Screen, Character_Creator and saved looks
  - [~] 4.1 Complete the look model
    - In `src/model/look.ts`, add `rollSurvivorLook` and `rollPetLook` (Seed, id, type and roll counter, valid, deterministic, infant gets no mobility aid) and `describeLook(label, look)`, which returns a capitalized sentence from i18n strings
    - Add `look` to `Survivor` and `Pet` in `src/model/household.ts`. New members get their Default_Look. Changing the type to infant sets the mobility aid to `none` and keeps the other fields. Other type changes keep the look
    - Scene_State reads the stored look
    - _Requirements: 34.4, 34.5, 34.6, 34.7, 34.8, 34.16, 33.11_

  - [ ]* 4.2 Write property test for Default_Look and Look_Roll
    - **Property 21: Default_Look and Look_Roll are valid, deterministic and infant-safe**
    - **Validates: Requirements 34.6, 34.7, 29.30**

  - [ ]* 4.3 Write unit tests for the look lists and look independence
    - The option list sizes are 8, 8, 7, 6, 5, 3 and 6, 6, 6. Different ids give more than one distinct look in at least 90 percent of 100 generated households of 4 or more members. Two households that differ only in looks give an equal engine result (task 5.24 adds the Shopping_List half)
    - _Requirements: 29.30, 29.31, 34.1, 34.2, 34.14_

  - [~] 4.4 Raise AppState to version 2 with migration
    - In `src/services/app-state.ts`: `STATE_VERSION = 2`. Accept version 1 or 2 and report `version` otherwise. A version 1 state migrates silently (Default_Look on every member, `hunt: {}`, every other field equal). A version 2 state requires valid looks and reports the field path, such as `household.survivors[1].look.hairStyle`. A missing `hunt` is empty. Export is version 2 with looks, `hunt` and `settings.graphics`. Import restores an equal state. Delete-all clears everything
    - Add a shared test builder that adds a Default_Look and a version 1 fixture under `tests/fixtures/`. Adapt the unit and e2e tests that read the state version or build literal members
    - _Requirements: 26.22, 34.9, 34.10, 34.11, 34.12, 34.13, 34.15, 27.9_

  - [ ]* 4.5 Write property test for the look migration
    - **Property 19: Look migration is valid, stable and preserving**
    - **Validates: Requirements 34.10, 29.26**

  - [ ]* 4.6 Write property test for export and import
    - **Property 20: Export/import round trip keeps looks and the graphics setting**
    - Generate states with looks, Hunt_Answers and every `settings.graphics` value
    - **Validates: Requirements 34.12, 48.6, 29.27, 55.1**

  - [~] 4.7 Build the Title_Screen
    - Create `src/ui/components/title-screen.ts`. It is the first screen until the user leaves it in this browser session. It shows the House_View at night with lit windows (Simple SVG first, House_3D when the chunk is ready, with no shift), an h1 "Zombie-Ready" in real text, Wick floating with a gentle bob, the question text, the Unofficial_Notice and one large Start button first in the tab order with a 3:1 focus ring. Everything fits every Target_Viewport without scrolling. There is no motion under reduced motion, and the screen is announced in the polite live region and excluded from print
    - Set `performance.mark("title-interactive")` once the heading, text and enabled Start are rendered, and start the Three_Chunk request only after it. Start works before the chunk is ready. With saved data it opens the Creator with the saved Household. The Title_Screen stays outside the nav, and returning to it keeps all data
    - Add the shared `skipTitle` helper (an init script that marks the title as seen) to `tests/e2e/helpers.ts` and apply it once for the specs that assume the household form on load
    - Run the Review_Pass on both renderers
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 7.12, 26.11, 26.23, 40.10, 47.9, 47.10_

  - [~] 4.8 Build the Character_Creator
    - Extend `src/ui/screens/household.ts` and add `src/ui/components/creator-card.ts` and `look-controls.ts`. Keep every id, accessible name and button order (`#new-name`, `#new-type`, `#new-pet-type`, `#nav-household`, `flag-{id}-{flag}`, `new-flag-{flag}`, Add, Edit, Remove, confirm-remove) and the at-least-one-survivor rule text. The screen shows the House_View at night with an open front door
    - Each member gets a Creator_Card with a "Customize look of {label}" opener. Look options are radio groups with visible text and a check mark: skin tone, hair style, hair color, outfit, accessory and mobility aid (none for infants), plus coat, pattern and collar for pets. Changes save to Storage. "Roll the dice for {label}" uses the Look_Roll, keeps focus and announces `describeLook`
    - The Trait_Cards for the four flags show an icon and plain text, "On" or "Off" with a check icon, and keep the same ids, coupling rules and refusal message. Looks change no flag or engine input
    - Add six outfit and six collar tokens and their contrast pairs. Walk_In and exit take 600 ms or less, instant under reduced motion. Show "+N more" above 8 members. Announce household changes. Add Wick creator lines (at least 3 lines of 1 to 120 characters, no advice). Controls are at least 44 by 44 px at 390 by 844, with no horizontal scroll or Inner_Scroll. Next still goes to the Threat_Screen until Group 4
    - Run the Review_Pass at 1280 by 800, 1440 by 900 and 390 by 844: each Survivor_Type, each Pet type, a card open and closed, a wheelchair user
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11, 8.12, 22.2, 25.9, 25.10, 28.11, 34.3, 33.1, 33.2, 33.3, 33.4, 33.5, 33.6, 33.7, 33.8, 33.9, 33.10, 33.11, 33.12, 33.13, 33.14, 33.15, 33.16_

  - [~] 4.9 Build the Creator_Preview for both renderers
    - On 3D, `src/ui/three/creator-preview.ts` draws the member's model on a small stage of rounded primitives, as a second `setViewport` and `setScissor` pass on the one renderer. It adds no shadow caster or extra lights beyond the budget. The Turntable_Turn makes at most one turn per 10 s, pauses after 8 s idle, stops when the card closes or the screen or document hides, and shows a still three-quarter pose under reduced motion. A look change renders within one frame and 100 ms, even while paused or reduced
    - Extend the Render_Scheduler with the preview-visible and look-change inputs for the turntable
    - On Simple, the preview is the 2D SVG avatar (`aria-hidden="true"`). A renderer switch while a card is open keeps the look and the focus. Show the `describeLook` text next to the preview and update it on every change
    - The Scene_Mirror holds `data-preview`, `data-preview-renderer`, the `data-look-*` attributes and `data-turntable` only while a card is open
    - Run the Review_Pass on both renderers
    - _Requirements: 33.5, 33.17, 33.18, 33.19, 33.20, 33.21, 43.7, 43.10, 46.10, 46.11, 47.18, 50.11, 53.8_

  - [ ]* 4.10 Write property test for the turntable
    - **Property 29: Turntable runs only under the allowed conditions**
    - **Validates: Requirements 46.10, 46.11, 55.10**

  - [~] 4.11 Draw the Share_Card and the Cast_Strip from saved looks
    - Update `src/ui/components/share-card.ts` and the 2D avatar SVG to draw each member from its saved look, in 2D for both renderers, still with no names, places or logos. Adapt any Share_Card or avatar pixel or layout test for the saved look
    - Run the Review_Pass of the Result Share_Card preview
    - _Requirements: 26.26, 32.5, 32.10, 33.22, 8.11_

  - [ ]* 4.12 Write e2e tests for the Title_Screen
    - The first screen is the Title_Screen with Start. Start leads to the Creator. The Unofficial_Notice is in view at each Target_Viewport. In `chromium-3d`, the Three_Chunk request comes after `title-interactive`, and Start works while the chunk is held back 3 s by `page.route`
    - _Requirements: 30.7, 55.4_

  - [ ]* 4.13 Write e2e tests for the Character_Creator and looks
    - Set every Survivor and Pet look field and check `data-look-*` on the Creator and, through the Scene_Mirror, on the Night_Stage. "Roll the dice" changes the look and announces it. The look survives a reload, the export holds it and the import restores it. Controls are at least 44 px and there is no scroll at 390 by 844
    - `chromium-3d`: the preview reads `data-preview-renderer="3d"` with the chosen look within 100 ms, `data-frames` grows, there is exactly one WebGL canvas, `data-turntable` is turning, paused after 9 s, or still under reduced motion with a flat Frame_Counter, and the look text matches. Default project: the 2D preview with `data-preview-renderer="simple"`. Share_Card avatars are 2D in both projects
    - _Requirements: 30.16, 30.23, 55.8, 55.9_

  - [ ]* 4.14 Extend the axe scans for the Title_Screen and the Character_Creator
    - Simple: the Title_Screen, and the Creator with a card open and closed. `chromium-3d`: the Title_Screen and the Creator
    - _Requirements: 22.8, 55.4_

  - [~] 4.15 Group 3 gate and production redeploy (required)
    - Run `npm run build`, `npm test` and `npm run test:e2e` (both projects) with 0 failed and 0 skipped tests
    - Run `npm run test:perf` and record the values. A failure after reductions goes to `docs/blockers.md` and does not block
    - Record the Three_Chunk gzip size. Redeploy with `netlify deploy --prod --build` to `zombie-ready-72h` and verify HTTP 200
    - Add a `docs/progress-log.md` entry with the date, the deploy URL and what shipped
    - _Requirements: 15.14, 15.15, 28.3, 28.7, 29.17, 28.8, 28.12, 47.17_

- [ ] 5. Delivery Group 4: Search_Spot_Map, Supplies_Hunt, Family_Meeting, Shopping_List and found items
  - [~] 5.1 Add the Search_Spot_Map data and loader
    - Create `src/data/search-spots.json` with exactly the 16 spots and items of Requirement 35.3, and `src/data/loaders/search-spots.loader.ts`. It fails loudly with a `CatalogValidationError` naming the map and the item or spot if an item has zero or several spots, a Meeting_Item has a spot, a spot is empty, a room is unknown, or a room lacks an always-applicable item
    - Add the pure lookups `spotOf`, `itemsOf`, `roomOf` and `applicableItemsOf` (through `itemApplies`). Load the map in `src/data/catalogs.ts`. Add spot names and "go and check" lines to `en.json` with no advice or quantities
    - _Requirements: 35.1, 35.2, 35.3, 35.4, 35.5, 35.6, 35.7, 35.8, 35.9, 27.7, 27.8_

  - [ ]* 5.2 Write property and unit tests for the Search_Spot_Map
    - **Property 14: Search_Spot_Map is total and one-to-one over Physical_Items**
    - Add unit tests for each loader failure, checking the error names the map and the entry
    - **Validates: Requirements 35.4, 35.5, 29.21**

  - [~] 5.3 Add the hunt reducer, progress and Shopping_List
    - Create `src/sim/hunt.ts` with `applyHuntAnswer` (the same writes as the Quick_List's `setCount`, `setHas` and `setWaterGallons`: `found` writes the count or true, `missing` writes 0 or false, `unsure` writes nothing), `huntProgress` (rooms searched 0 to 8, items found), `needQuantity` (water from `waterNeedGallons`, flashlights and blankets 1 per Survivor, food 3 days) and `shoppingList` (exactly the applicable `missing` and `unsure` items, each once, grouped in Room_Map order, with the Need_Quantity for counted items)
    - _Requirements: 36.6, 36.7, 37.3, 37.4, 37.5, 37.6, 37.11, 37.12, 37.13, 37.14, 37.15, 27.8_

  - [ ]* 5.4 Write property test for the Hunt_Answer reducer
    - **Property 15: Hunt answers write the same Inventory as the Quick_List**
    - **Validates: Requirements 37.3, 37.4, 37.5, 37.6, 29.23**

  - [ ]* 5.5 Write property test for the Shopping_List
    - **Property 16: Shopping_List is exactly the applicable missing or unsure items**
    - **Validates: Requirements 37.12, 37.13, 29.22**

  - [ ]* 5.6 Write property test for hunt progress
    - **Property 24: Hunt progress is bounded and monotonic**
    - **Validates: Requirements 36.6, 36.7, 29.33**

  - [~] 5.7 Add Wick's house layout and the Practice_Inventory reducer
    - Create `src/sim/wicks-house.ts` with `wicksHouseLayout(seed, round, household)`: deterministic, exactly ⌊0.3 × n⌋ missing, every other item in one of the 16 spots with at most 4 per spot, counted amounts a whole number from 1 to the Need_Quantity, first round 1. Add `applyTake`, which changes the Practice_Inventory only
    - _Requirements: 38.1, 38.2, 38.3, 38.10_

  - [ ]* 5.8 Write property test for Wick's house isolation
    - **Property 17: Wick's house never touches real state**
    - **Validates: Requirements 38.10, 38.11, 29.24**

  - [ ]* 5.9 Write property test for the Wicks_House_Layout
    - **Property 18: Wicks_House_Layout is deterministic and within limits**
    - **Validates: Requirements 38.1, 38.2, 38.3, 29.25**

  - [~] 5.10 Add the stage item props to the Scene_State
    - Create `src/sim/stage-items.ts` with `stageItemProps(household, inventory)`: the Applicable Physical_Items, held as Item_Props and not held as Missing_Outlines, each at its spot and room, at most 23. Feed them into `buildSceneState` and the Scene_Mirror (`data-item`, `data-spot`, `data-held`)
    - Extend the Property 22 test generator (task 3.6) with households and inventories for the item clause
    - _Requirements: 41.1, 41.2, 41.3, 41.11, 50.5_

  - [ ]* 5.11 Write property test for the stage item props
    - **Property 23: Stage item props cover exactly the applicable physical items**
    - **Validates: Requirements 41.1, 41.2, 41.3, 41.11, 29.32**

  - [~] 5.12 Persist Hunt_Answers and connect them to the Quick_List
    - In `src/ui/store.ts`, save Hunt_Answers in AppState `hunt` through the existing debounced save path. A changed answer replaces the earlier one and its Inventory effect. A change on the Quick_List removes that item's Hunt_Answer. Storage failures use the existing `saveFailed` status
    - _Requirements: 37.7, 37.8_

  - [~] 5.13 Add the hunt screen to the flow and the nav
    - Add `"hunt"` to `SCREEN_IDS` in `src/ui/context.ts` and `#nav-hunt` with the label `nav.hunt` "Supplies hunt". The nav order is household, hunt, threat, supplies, night, result, manual. Locks: `hunt` and `supplies` while there is no Survivor; `night` and `result` while there is no Survivor or no Threat; never `household`, `threat` or `manual`. Update `lockReason` in `app.ts`
    - Flow: Creator Next goes to the hunt, Shopping_List Next to the Threat_Screen, and Threat Next to the Quick_List review step. The hunt mode and step live in session memory, so a reload starts at the mode choice with the saved answers. Opening a step moves focus to its heading and announces it
    - Add the helpers `openQuickList`, `openCreatorCard`, `startHunt`, `openSpot`, `answerItem` and `finishHunt` to `tests/e2e/helpers.ts`, keeping the `addSurvivor`, `addPet` and `chooseThreat` signatures. Adapt the tests that read the household Next button or expect the Quick_List to be locked without a Threat. Keep the Supplies-screen tests unchanged, since they use `#nav-supplies`. Record this in `docs/progress-log.md`
    - _Requirements: 26.23, 26.24, 26.25, 28.10, 28.11, 40.1, 40.2, 40.3, 40.4, 40.5, 40.6, 40.7, 40.8, 40.9_

  - [~] 5.14 Build the Supplies_Hunt screen and Real_House_Mode
    - Create `src/ui/components/hunt.ts` (and a screen module) with the House_View and the mode choice "Search my real house" and "Search Wick's house", each with short text. Picking a room button or canvas room pans the camera and lists its spots as real buttons, whose names give the room, spot, applicable count and answered count. Only applicable items and spots are shown
    - The spot card has Escape and Close, returns focus to the spot button, shows the "go and check" text and lists items with their catalog labels and source links. Each item has a radio group Found, Don't have, Not sure. Found on a counted item asks for the count with the Quick_List label and unit (gallons or liters through `unitToGallons`), validated by `checkCount` with a minimum of 1 and the existing error text. Show "You have N of M the scenario needs" when below need
    - Progress text "N of 8 rooms searched" and "M of K items found" as status text. Found chips fly into the Go_Bag_Bar in 600 ms or less. Don't have and Not sure stamp "On the shopping list" in 400 ms or less. Both are instant under reduced motion. Finish records unanswered items as Not sure and says so, then goes to the Family_Meeting
    - Add a "Quick list" button `hunt-quick-list`, Wick lines (intro, found, missing, finished: at least 3 each of 1 to 120 characters, no advice), announcements for the opened spot, each answer and each progress change, the lock text "gate.survivorRequired", and the Unofficial_Notice. At 390 by 844: Scene_Panel at least 160 px, card below, no horizontal scroll or Inner_Scroll, body text at least 16 px, controls at least 44 by 44 px
    - Run the Review_Pass at 1280 by 800, 1440 by 900 and 390 by 844 on both renderers: mode choice, a counted and a yes/no item, and each answer
    - _Requirements: 36.1, 36.2, 36.3, 36.4, 36.5, 36.6, 36.8, 36.9, 36.10, 36.11, 36.12, 36.13, 36.14, 36.15, 36.16, 36.17, 37.1, 37.2, 37.3, 37.4, 37.5, 37.6, 37.9, 37.10, 37.11, 37.15, 45.10, 53.2, 25.9, 25.10_

  - [~] 5.15 Build Wicks_House_Mode
    - Opening a spot reveals its hidden items with "Take it" buttons, or "Nothing here". Taking an item adds a chip and writes the session-only Practice_Inventory, never Storage or export. The real Inventory, Plan and Hunt_Answers are untouched
    - Hunt_Clock: exactly 240 s, paused while hidden, announcing only its start and end, ending the game at 0. It is not shown while "no timer" is on or reduced motion is set, and then the game ends when every item is taken or on Finish. No other length is offered
    - Hunt_Result: "N of M items found", missing items grouped by room with source links, labeled as practice, not printed and not counted in real progress. "Play another round" uses round + 1. "Try it with your real house" switches mode, discards the Practice_Inventory and focuses the first room button. Add Wick lines with no advice
    - On the Result screen, show the "Try it with your real house" invitation when the Hunt_Answers are empty
    - Run the Review_Pass at 1280 by 800, 1440 by 900 and 390 by 844: playing with and without the clock, and the Hunt_Result
    - _Requirements: 38.4, 38.5, 38.6, 38.7, 38.8, 38.9, 38.10, 38.11, 38.12, 38.13, 38.14, 38.15, 38.16, 38.17_

  - [~] 5.16 Build the Family_Meeting
    - Show the kitchen in focus with the table Prop, avatars around it and Wick. Present one Meeting_Card per Applicable Meeting_Item with "Question N of M", Back, Next and skip without change. Wick asks in a Speech_Bubble, and the card shows the catalog label and source link. Reuse the Quick_List checkbox `item-{id}` writing the same field, the inputs `note-meetingPlace` and `note-outOfAreaContact` with their hints and max lengths, and the existing medical note on the three confirmations. Announce each card. Fit 390 by 844 with 44 px controls. After the last card, show the Shopping_List
    - Run the Review_Pass at 1280 by 800, 1440 by 900 and 390 by 844
    - _Requirements: 39.1, 39.2, 39.3, 39.4, 39.5, 39.6, 39.7, 39.8, 39.9_

  - [~] 5.17 Build the Shopping_List
    - Render `shoppingList` grouped by room with h3 headings, each item with its label, "Not sure" where it applies, the Need_Quantity in the unit setting and a source link. Show "Nothing on your shopping list" when empty. Add a "Print the list" button, a Next button to the Threat_Screen, a link back to the hunt, no medical advice and the visible Unofficial_Notice
    - Print CSS: black on white with a box before each item and no scene art, avatars, Wick, Go_Bag_Bar or buttons
    - Run the Review_Pass on screen and with print emulation
    - _Requirements: 37.12, 37.13, 37.14, 37.16, 37.17, 37.18, 37.19_

  - [~] 5.18 Update the Quick_List
    - Keep the `supplies` screen with every control, id, validation, link, unit control, the Survival_Clock and `#start-night`. Add the line "Prefer to search room by room?" with a button to the hunt and a link back to it. It opens without a Threat, showing text in place of the Survival_Clock and keeping `#start-night` disabled. Change the `#nav-supplies` label to "Quick list" only where the adapted tests read it
    - Run the Review_Pass with and without a Threat
    - _Requirements: 39.10, 39.11, 39.12, 39.13, 40.9_

  - [~] 5.19 Draw found items in the night and the hunt
    - Create `src/ui/svg/item-props.ts`: one rounded SVG drawing per Physical_Item, at most 8 elements per group and 200 in total, with a dashed, unfilled Missing_Outline variant. On House_3D, draw item groups of at most 8 meshes and dashed edge-line outlines within the draw budget. Use warm colors only on items that help the player. Nothing is animated, and the props sit behind the weather, lighting and Card_Panel
    - Show the Stage_Items_Status "Here: {held}. Missing: {missing}." with whole-house counts as visible text on the Night_Stage, not announced separately. Counted items appear once, with the count shown in text. Redraw at once on Inventory change. The Supplies_Hunt draws Found as an Item_Prop and Don't have as a Missing_Outline with the same code. The Flashlight_Moment, Go_Bag_Game and engine never read the props
    - Run the Review_Pass of the Night_Stage with items held and missing, on both renderers
    - _Requirements: 41.1, 41.2, 41.3, 41.4, 41.5, 41.6, 41.7, 41.8, 41.9, 41.10, 41.12, 41.13, 53.7_

  - [ ]* 5.20 Write e2e tests for Real_House_Mode and the Quick_List
    - By keyboard only: pick a room and a spot. Answer Found with a count, a unit change for water and an invalid-count error; answer Don't have and Not sure. Check the Go_Bag_Bar and the progress text change. The resulting Inventory equals the same entries on the Quick_List. The Quick_List still works, is reachable from the hunt, and clears the Hunt_Answer of an item changed there
    - _Requirements: 30.17, 30.20_

  - [ ]* 5.21 Write e2e tests for Wicks_House_Mode
    - By keyboard only: reveal a spot, take items, finish, see the Hunt_Result and "Try it with your real house". No clock with "no timer" on or under reduced motion. The game ends when the clock runs out (Playwright clock). The saved Inventory, Plan and Hunt_Answers in Storage are byte-for-byte equal. The same Seed gives the same layout after a reload, and a new round gives another layout
    - _Requirements: 30.18, 30.19, 38.11_

  - [ ]* 5.22 Write e2e tests for the Family_Meeting and the Shopping_List
    - The Family_Meeting by keyboard gives the same Plan and Inventory as the Quick_List. The Shopping_List contents, source links, quantities and room grouping for a household with a pet and an infant and for one without. Print emulation is black on white with no scene art, avatar or Wick
    - _Requirements: 30.20, 30.21_

  - [ ]* 5.23 Write e2e tests for found items, the flow and the hunt layout, with axe scans
    - Through the Scene_Mirror for both renderers: an Item_Prop with `data-held="true"`, a Missing_Outline with `data-held="false"` in the spot's room, the Stage_Items_Status text, and no prop for a non-applicable item. The flow order, the nav locks and every existing `#nav-*` id. At 390 by 844, each hunt, meeting, shopping and creator screen has no horizontal scroll or Inner_Scroll and has 44 px controls. In the default project, the hunt, meeting and shopping list play to the end. In `chromium-3d`, the Frame_Counter is flat on the hunt after 9 s without input
    - axe scans with Simple: mode choice, a spot card with a counted and a yes/no item, Wicks_House_Mode playing and at its Hunt_Result, the Family_Meeting, the Shopping_List and the Quick_List
    - _Requirements: 22.8, 30.22, 30.23, 30.24, 55.4, 55.5_

  - [ ]* 5.24 Write unit test that looks never change the Shopping_List
    - Two households that differ only in looks give an equal Shopping_List
    - _Requirements: 29.31, 34.14_

  - [~] 5.25 Group 4 gate and production redeploy (required)
    - Run `npm run build`, `npm test` and `npm run test:e2e` (both projects) with 0 failed and 0 skipped tests
    - Run `npm run test:perf` and record the values. A failure after reductions goes to `docs/blockers.md` and does not block
    - Record the Three_Chunk gzip size. Redeploy with `netlify deploy --prod --build` to `zombie-ready-72h` and verify HTTP 200
    - Add a `docs/progress-log.md` entry with the date, the deploy URL and what shipped
    - _Requirements: 15.14, 15.15, 28.3, 28.7, 29.17, 28.8, 28.12, 47.17_

- [ ] 6. Delivery Group 5: Finale and Timeline_Track
  - [~] 6.1 Add the timeline positions, lanes and Dawn_Mix
    - Create `src/sim/timeline.ts` with `hourPosition(hour)` (clamp(hour / 72) × 100) and `assignLanes(markers, minGapPercent)`. Add `dawnMix(hour)` to `src/sim/lighting.ts` (0 up to hour 40, 1 at 72, nondecreasing) and feed it into the Scene_State
    - _Requirements: 10.1, 10.12, 10.14, 13.9, 27.1_

  - [ ]* 6.2 Write property test for timeline positions
    - **Property 4: Timeline position is monotonic and bounded**
    - **Validates: Requirements 10.14, 29.7**

  - [ ]* 6.3 Write property test for timeline lanes
    - **Property 5: Timeline lanes never overlap**
    - **Validates: Requirements 10.12**

  - [ ]* 6.4 Write property test for Dawn_Mix
    - **Property 7: Dawn_Mix is flat then rising, within range**
    - **Validates: Requirements 13.9, 29.10**

  - [~] 6.5 Build the Timeline_Track
    - Create `src/ui/components/timeline-track.ts` to replace the pill row. It draws a 0 to 72 track with labels at 0, 24, 48 and 72, and a Progress_Marker (moon to sun by Dawn_Mix) that moves by `transform` in 600 ms or less, at once under reduced motion. Event and Decision markers have different shapes and are at least 12 by 12 px, with lanes so they do not overlap
    - Presented cards are list items with hour, title and outcome (PASS, FAIL, Zombified, or Right, Wrong, No answer) plus an icon. Upcoming markers are `aria-hidden` and not list items. Mark the current card with `aria-current="step"` and a non-color marker, and show "Hour N of 72". The Fall_Hour reads "Zombified", the marker stops there and the later track shows as inactive with a pattern. Keep `data-event`, `data-outcome`, `data-decision` and `.timeline__text`. It sits in the Scene_Panel top area without pushing the Card_Panel out and without horizontal scroll
    - Run the Review_Pass at 1280 by 800, 1440 by 900, 390 by 844 and 320 px wide
    - _Requirements: 4.9, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 10.12, 10.13, 10.15, 10.16, 10.17_

  - [~] 6.6 Build the Finale
    - Create `src/ui/components/finale.ts` and show it first in `src/ui/screens/result.ts` after the last card, a skip or a Replay. It is full-screen, with the headline, the hour or Dawn text and the star text in view at every Target_Viewport, on solid panels
    - Dawn_Finale: the sun rises over the House_View (through the Scene_State Dawn_Mix on 3D, a sunrise layer on Simple), avatars celebrate, and Star_Pops take 600 ms or less each, starting 400 ms or less apart. Show "N of 3 stars" with filled and empty stars that differ by shape
    - Zombie_Finale: a silly, harmless shuffle and a Fall_Hour Stamped_Label with a Stamp_Thunk, the encouraging text and "0 of 3 stars"
    - Under reduced motion, show the final picture at once. Keep `#result-headline` and `quick-thinking-gain`. Focus the headline and announce result, stars and hour as one message. "See the autopsy" moves focus and the view to the Autopsy, which is followed by the Badge_Shelf, Share_Card, Replay and Field_Manual link. Replay updates and announces the result. There are no flashes above 3 per second, and the Finale is excluded from print
    - Run the Review_Pass of the Dawn and Zombie finales on both renderers
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11, 9.12, 9.13, 9.14, 9.15, 9.16, 9.17, 13.10, 13.11_

  - [ ]* 6.7 Write e2e tests for the Timeline_Track
    - The list items match the presented cards, marker positions increase with the hour, no two markers overlap at 320, 390 and 1280 px, and the Progress_Marker moves forward with each card
    - _Requirements: 30.9_

  - [ ]* 6.8 Write e2e tests for the Finale, with axe scans
    - For a Dawn night and a Zombified night, the headline and the star or hour text are in view at every Target_Viewport and the Autopsy follows below. Adapt the result-headline tests to wait for the Finale (Requirement 26.14). axe scans of the Dawn_Finale, the Zombie_Finale and the Result screen
    - _Requirements: 22.8, 26.14, 30.8_

  - [~] 6.9 Group 5 gate and production redeploy (required)
    - Run `npm run build`, `npm test` and `npm run test:e2e` (both projects) with 0 failed and 0 skipped tests
    - Run `npm run test:perf` and record the values. A failure after reductions goes to `docs/blockers.md` and does not block
    - Record the Three_Chunk gzip size. Redeploy with `netlify deploy --prod --build` to `zombie-ready-72h` and verify HTTP 200
    - Add a `docs/progress-log.md` entry with the date, the deploy URL and what shipped
    - _Requirements: 15.14, 15.15, 28.3, 28.7, 29.17, 28.8, 28.12, 47.17_

- [ ] 7. Delivery Group 6: weather, lighting, earthquake shake, motion polish, performance and reduced motion
  - [~] 7.1 Complete the pure weather module and the shake rule
    - Extend `src/sim/weather.ts` with `weatherPlan(threat)` (the eight distinct, non-empty sets of the design), `waterLevel(hour)` (0 at hour 0, nondecreasing, at most 0.25), `particleCount(threat, width, reduced)` (0 under reduced motion, otherwise within the budget) and `shouldShake(threat, card, reduced)` (earthquake only; on the first card and the Events the earthquake modifier changes; never on Decision, Flashlight or Go_Bag cards; never under reduced motion). Feed them into the Scene_State (`data-weather`, `data-water-level`, `data-particles`, `data-shake-count`)
    - _Requirements: 11.1, 11.10, 11.11, 11.18, 12.1, 12.5, 12.6, 12.7, 27.1_

  - [ ]* 7.2 Write property test for the Water_Level
    - **Property 6: Water_Level is bounded and never recedes**
    - **Validates: Requirements 11.10, 29.10**

  - [ ]* 7.3 Write property test for the Weather_Plan
    - **Property 8: Weather_Plan is total and distinguishing**
    - **Validates: Requirements 11.18, 29.11**

  - [ ]* 7.4 Write property test for the Particle count
    - **Property 9: Particle count stays within budget**
    - **Validates: Requirements 11.11, 29.11**

  - [ ]* 7.5 Write unit tests for the Weather_Plan and the shake rule
    - Each threat maps to its effects. The Particle count stays within the budget at both widths. The shake applies only to the earthquake, the first card and the modified Events
    - _Requirements: 29.11, 29.12_

  - [~] 7.6 Complete the Lighting_State
    - Extend `src/sim/lighting.ts` with `lightingState(ctx)`: moonlight, ambient, sky and fog colors interpolated by Dawn_Mix between night and sunrise tokens, the state held at the Fall_Hour value when zombified, `lightningLevel` 0 under reduced motion, and warm colors only for the allowed elements. The Scene_State takes its lighting from it
    - _Requirements: 13.11, 44.1, 44.8, 44.9, 44.12, 44.13_

  - [ ]* 7.7 Write property test for the Lighting_State
    - **Property 30: Lighting_State follows the lights-out and dawn rules**
    - **Validates: Requirements 44.3, 44.4, 44.5, 44.8, 44.9, 44.12, 55.1**

  - [~] 7.8 Add Simple still weather, the weather text, the Vignette and the sunrise layer
    - Create `src/ui/components/weather-layer.ts`: still SVG forms per threat on the Simple_Stage (bent trees, funnel, water at its level, smoky sky, frosted windows, dark far windows, cracks, blazing sun) with no Particles. All of it is `aria-hidden` and sits behind the Card_Panel and text. Add the visible text "Weather: …" from `en.json` for both renderers, a DOM Vignette over the Scene_Panel edges only, and a sunrise-layer opacity by Dawn_Mix on Simple in 600 ms or less, at once under reduced motion. Animation and resources stop when the Night_Stage hides. Add the sunrise and wildfire tokens and the contrast pairs
    - Run the Review_Pass of every threat on Simple
    - _Requirements: 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.12, 11.13, 11.14, 11.15, 11.16, 11.17, 13.1, 13.10, 13.12, 13.13, 52.4, 52.5_

  - [~] 7.9 Add instanced 3D weather with hurricane rain, the Particle_Budget and the Perf_Test weather cases
    - Create `src/ui/three/weather3d.ts`: one `InstancedMesh` per Weather_Effect, animated only by instance matrices and material opacity, with the instance count from `particleCount` and the counts reported to `data-particles`. Start with hurricane rain and wind-bent trees
    - Before adding any other effect, extend `tests/perf/` with the weather cases: hurricane, flood, winter storm and wildfire at 1280 by 800 on 3D, hurricane at 390 by 844 on 3D and on Simple, unthrottled and at CPU throttle 4. Record the values
    - Run the Review_Pass of the hurricane on 3D
    - _Requirements: 11.2, 11.11, 11.12, 15.3, 15.8, 28.6, 44.10, 47.5_

  - [~] 7.10 Add the remaining 3D weather and the full 3D lighting
    - Add the tornado funnel and debris, flood water at `waterLevel`, wildfire smoky sky and embers, earthquake cracks and tilted Props, winter snow and frost, heat shimmer and blazing sun, and power-outage dark far windows, all from primitives with no models or textures
    - Complete `src/ui/three/lights.ts` from the Lighting_State: moonlight as the only shadow caster (2048² above 480 px, 1024² at or below), hemisphere light, up to 8 warm point lights off at "Lights out", the flashlight spotlight into the focused room, distance fog, Dawn_Mix colors, and the Lightning_Flash for hurricane, tornado and flood through the lightning scheduler, with sky-brightness lift kept below the WCAG 2.3.1 general-flash step
    - Under reduced motion: still forms, 0 instances, no sway, flicker or flash
    - Run the Review_Pass of every threat on 3D
    - _Requirements: 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.14, 13.2, 13.3, 13.6, 13.7, 13.8, 44.2, 44.3, 44.4, 44.5, 44.6, 44.7, 44.8, 44.11, 44.12, 47.3, 47.4_

  - [~] 7.11 Add the earthquake Screen_Shake
    - On House_3D, add a camera position offset of 6 px or less on screen. On Simple, use a CSS `transform` of the scene layer only. Each shake takes 400 ms or less, once per card, by `shouldShake`, with no flash, no more than 3 oscillations per second, and the Card_Panel, Timeline_Track and controls still. Keep focus and announce nothing. Increment `data-shake-count`
    - Run the Review_Pass of an earthquake night on both renderers
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 45.12_

  - [~] 7.12 Add the motion polish
    - Card_Flip in 500 ms or less (`transform` and `opacity`, same final layout). Stamp_Thunk in 400 ms or less with squash, stretch and settle. Wax_Drip as a round drop in 600 ms or less with "-N", then the new height and meter text. Wick bobs and reacts in 600 ms or less without looping. Avatar anticipation is 150 ms or less, and the whole reaction 600 ms or less, as DOM and SVG transforms and House_3D object transforms
    - Every effect starts within 100 ms of the card without delaying Next, focus or the announcement, and shows its final state at once under reduced motion. Keep `data-reaction` and `data-expression`
    - Run the Review_Pass of the card states at 1280 by 800, 1440 by 900 and 390 by 844
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 14.10, 14.11, 14.12_

  - [~] 7.13 Harden performance
    - Audit the screens of this spec: only `transform` and `opacity` animate in the DOM (plus WebGL, 2D canvas and SVG transform attributes), at most 120 animated DOM and SVG elements, layout reads and style writes in separate phases, one rAF loop that stops when hidden, no layout-affecting animation, and the 8 s idle pause of ambient loops while weather Particles keep running
    - Check that draw calls stay at 150 or less and triangles at 150,000 or less for every threat at 1280 and 390 px, including with the Creator_Preview. Merge geometry or lower counts where needed, and record the measured values and changes
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.9, 15.10, 46.5, 46.8, 47.1, 47.2, 47.15, 47.18_

  - [~] 7.14 Finish reduced motion and flash safety
    - Under reduced motion, on every screen and both renderers: no shake, Particles, parallax, Camera_Pan, View_Drag, sway, Card_Flip, Stamp_Thunk, Wax_Drip, Walk_In, Star_Pop, bob, flicker, flash or countdown. The camera stays still with instant cuts and `data-camera="still"`, and the scheduler renders only on change. A live preference change stops all animation within 1 s without a reload. No information is carried by motion alone, and no effect anywhere exceeds 3 flashes per second
    - _Requirements: 15.11, 16.1, 16.2, 16.3, 16.5, 16.6_

  - [ ]* 7.15 Write e2e tests for weather, shake and the 3D budgets
    - Each threat's `data-weather`. `data-particles` within the budget at 1280 and 390 px. `data-shake-count` grows only at the Events of Requirement 12. The weather status text. In `chromium-3d`, draw calls, triangles and Particles stay within Requirement 47 for every threat at 1280 and 390 px
    - _Requirements: 30.10, 11.16, 55.4_

  - [ ]* 7.16 Write e2e tests for reduced motion on both renderers
    - The computed `animation-name` is `none` and `transition-duration` is 0 s for every animated element. No Particles, Screen_Shake or Camera_Pan. On 3D, `data-camera="still"` and a Frame_Counter flat over 2 s without a state change. A live preference change stops animation within 1 s
    - _Requirements: 16.4, 16.5, 30.11_

  - [ ]* 7.17 Write the final axe and network e2e checks
    - axe scans with Simple of each Night_Stage card state in each threat's weather. A full night, the hunt, the creator and the Finale make only own-origin static requests (plus the existing FEMA and NWS calls) in both projects
    - _Requirements: 22.8, 23.7, 30.13, 30.14, 54.8_

  - [~] 7.18 Group 6 gate and production redeploy (required)
    - Run `npm run build`, `npm test` and `npm run test:e2e` (both projects) with 0 failed and 0 skipped tests
    - Run `npm run test:perf` and record every weather case, renderer and throttle rate, the peak animated elements, the draw calls and triangles, and the GPU string. A failure after reductions goes to `docs/blockers.md` and does not block
    - Record the Three_Chunk gzip size. Redeploy with `netlify deploy --prod --build` to `zombie-ready-72h` and verify HTTP 200
    - Add a `docs/progress-log.md` entry with the date, the deploy URL and what shipped. Confirm the README and `docs/assets.md` list every new asset and library. Add no Service_Worker. When one exists (main spec Phase 2), it must precache every static asset of this spec, including the Three_Chunk
    - _Requirements: 15.14, 15.15, 23.8, 23.10, 28.3, 28.7, 29.17, 28.8, 28.12, 47.17_

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP. These are never optional: the pinning tests (1.1), the length, verbatim and giveaway checks (2.6 to 2.9), the proof e2e test (1.14), the test adaptations (3.17, and the adaptations inside 4.4, 4.7, 4.11 and 5.13), the Perf_Test setup (3.20), every group gate, and the Checkpoint (1.16).
- Task 1.16 is a hard stop. Nothing in Group 1b or later starts until the owner chooses the 3D_Track or the Isometric_Track. If the owner chooses the Isometric_Track, task 2.1 revises tasks 3 to 7 before work continues.
- Property tests cover Properties 1 to 32 of the design, each with at least 100 generated cases (the project convention is `numRuns: 300`), tagged `// Feature: showtime, Property {n}: {text}`.
- Each task references specific requirements for traceability. The group gates replace generic checkpoints: each one runs build, unit and both e2e projects with 0 failed and 0 skipped tests, runs `npm run test:perf` (from Group 2), records the Three_Chunk size, redeploys and logs.
- `npm run test:perf` is never part of the 0-failed gate. Its failures after reductions go to `docs/blockers.md`.
- Each dependency-graph wave holds at most one implementation task, so shared files (`src/i18n/en.json`, `docs/progress-log.md`, `tests/e2e/helpers.ts`, `package.json`) are never written by two tasks in the same wave. Test-only tasks write only their own test files.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4", "1.5"] },
    { "id": 4, "tasks": ["1.6", "1.7", "1.8", "1.9", "1.10", "1.11", "1.12"] },
    { "id": 5, "tasks": ["1.13"] },
    { "id": 6, "tasks": ["1.14"] },
    { "id": 7, "tasks": ["1.15"] },
    { "id": 8, "tasks": ["1.16"] },
    { "id": 9, "tasks": ["2.1"] },
    { "id": 10, "tasks": ["2.2"] },
    { "id": 11, "tasks": ["2.3"] },
    { "id": 12, "tasks": ["2.4"] },
    { "id": 13, "tasks": ["2.5"] },
    { "id": 14, "tasks": ["2.6", "2.7", "2.8", "2.9", "2.10", "2.11", "2.12"] },
    { "id": 15, "tasks": ["2.13"] },
    { "id": 16, "tasks": ["2.14"] },
    { "id": 17, "tasks": ["3.1"] },
    { "id": 18, "tasks": ["3.2", "3.3", "3.4"] },
    { "id": 19, "tasks": ["3.5"] },
    { "id": 20, "tasks": ["3.6", "3.7"] },
    { "id": 21, "tasks": ["3.8"] },
    { "id": 22, "tasks": ["3.9"] },
    { "id": 23, "tasks": ["3.10", "3.11"] },
    { "id": 24, "tasks": ["3.12"] },
    { "id": 25, "tasks": ["3.13"] },
    { "id": 26, "tasks": ["3.14"] },
    { "id": 27, "tasks": ["3.15", "3.16"] },
    { "id": 28, "tasks": ["3.17"] },
    { "id": 29, "tasks": ["3.18", "3.19", "3.20"] },
    { "id": 30, "tasks": ["3.21"] },
    { "id": 31, "tasks": ["3.22"] },
    { "id": 32, "tasks": ["4.1"] },
    { "id": 33, "tasks": ["4.2", "4.3", "4.4"] },
    { "id": 34, "tasks": ["4.5", "4.6", "4.7"] },
    { "id": 35, "tasks": ["4.8"] },
    { "id": 36, "tasks": ["4.9"] },
    { "id": 37, "tasks": ["4.10", "4.11"] },
    { "id": 38, "tasks": ["4.12", "4.13", "4.14"] },
    { "id": 39, "tasks": ["4.15"] },
    { "id": 40, "tasks": ["5.1"] },
    { "id": 41, "tasks": ["5.2", "5.3"] },
    { "id": 42, "tasks": ["5.4", "5.5", "5.6", "5.7"] },
    { "id": 43, "tasks": ["5.8", "5.9", "5.10"] },
    { "id": 44, "tasks": ["5.11", "5.12"] },
    { "id": 45, "tasks": ["5.13"] },
    { "id": 46, "tasks": ["5.14"] },
    { "id": 47, "tasks": ["5.15"] },
    { "id": 48, "tasks": ["5.16"] },
    { "id": 49, "tasks": ["5.17"] },
    { "id": 50, "tasks": ["5.18"] },
    { "id": 51, "tasks": ["5.19"] },
    { "id": 52, "tasks": ["5.20", "5.21", "5.22", "5.23", "5.24"] },
    { "id": 53, "tasks": ["5.25"] },
    { "id": 54, "tasks": ["6.1"] },
    { "id": 55, "tasks": ["6.2", "6.3", "6.4", "6.5"] },
    { "id": 56, "tasks": ["6.6"] },
    { "id": 57, "tasks": ["6.7", "6.8"] },
    { "id": 58, "tasks": ["6.9"] },
    { "id": 59, "tasks": ["7.1"] },
    { "id": 60, "tasks": ["7.2", "7.3", "7.4", "7.5", "7.6"] },
    { "id": 61, "tasks": ["7.7", "7.8"] },
    { "id": 62, "tasks": ["7.9"] },
    { "id": 63, "tasks": ["7.10"] },
    { "id": 64, "tasks": ["7.11"] },
    { "id": 65, "tasks": ["7.12"] },
    { "id": 66, "tasks": ["7.13"] },
    { "id": 67, "tasks": ["7.14"] },
    { "id": 68, "tasks": ["7.15", "7.16", "7.17"] },
    { "id": 69, "tasks": ["7.18"] }
  ]
}
```
