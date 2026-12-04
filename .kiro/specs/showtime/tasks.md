# Implementation Plan: Showtime

## Overview

The design uses TypeScript, so all tasks use TypeScript (strict mode, Vite, Vitest, fast-check, Playwright) and three.js `0.187.0`. Group 1a is complete and the owner kept the 3D_Track at the Checkpoint. The rest of the work runs in three Lanes, each in its own git worktree, as Requirement 58 and `.kiro/specs/showtime/lanes.md` state. `lanes.md` is the authority on which Lane runs which task and owns which file.

- **Lane A** (`main`, this folder, E2E_PORT 5173): the E2E_PORT (task 3.23), the lane setup (3.24), the Checkpoint_Fixes 3.25 to 3.28 and 3.40, the rest of Group 2 (3.1, 3.4, 3.5, 3.7, 3.11, 3.20, and 3.17 on the trial branch `merge-3.22`) and Group 6. Order: 3.5, 3.41, 3.7, 3.11, 3.22, 3.20, 3.40, then Group 6. Lane A makes every merge into `main` (tasks 3.41, 3.22, 7.19, 7.18) and every Netlify deploy.
- **Lane B** (`../zombie-ready-lane-b`, branch `lane-b`, E2E_PORT 5174): Group 1b, the adaptive-quality Checkpoint_Fixes 3.34 to 3.38 (before its group-end 2.14, with temporary ownership of their files until Lane A merges them in 3.41), the Night_Stage card fixes 3.9 (right after 2.14) and the Graphics_Setting 3.14 (after Lane A's 3.7 is on `main`), with temporary ownership of their files until 3.22, Group 3 and the Finale of Group 5. Its group-end 4.18 covers 3.9, 4.1, 4.4 and 3.14. Never deploys.
- **Lane C** (`../zombie-ready-lane-c`, branch `lane-c`, E2E_PORT 5175): the pure modules of Group 4 and the timeline positions, the weather, lightning, storm-sky and `webkit-3d` Checkpoint_Fixes 3.29 to 3.33 and 3.39 (before its group-end 5.26, with temporary ownership of their files until Lane A merges them in 3.41), the Simple_Stage 3.8 (after Lane A's 3.7 is on `main`, with temporary ownership of its files until 3.22, closed by the group-end `showtime task 3.8-end:`), then, after the Group 2 merge, the Timeline_Track and the Supplies_Hunt screens of Group 4. Never deploys.
- **Lane D** (`../zombie-ready-lane-d`, branch `lane-d`, E2E_PORT 5176) and **Lane E** (`../zombie-ready-lane-e`, branch `lane-e`, E2E_PORT 5177) run their own specs, `.kiro/specs/art-pass/` and `.kiro/specs/third-person/`. Their own tasks are not in this file. Lane E also runs showtime tasks 3.12, 3.13 and 3.16 after Lane A's 3.11 is on `main`, committed as `showtime task <id>:` on `lane-e`, with temporary ownership of `camera-rig.ts`, `room-list.ts` and the 3D accessibility, stacking and print parts until 3.22. Lane A merges both branches in each of its merge tasks. Neither Lane deploys. Lane E owns the character and walk files (`src/ui/three/avatar3d.ts`, `wick3d.ts`, `characters/**`, `player/**`, `src/sim/navigation.ts`, `src/sim/animation.ts`) and Lane D owns `src/ui/three/art/**`; Lane A does not edit them (Requirement 58.16).

**Optional tasks are skipped.** From the Checkpoint on, every task marked with `*` is skipped and is not run by any Lane (Requirements 28.15, 58.15). The `*` markers stay so the plan shows what was left out.

Rules that apply to every task:

- **Keep existing tests green.** `npm run build`, `npm test` and `npm run test:e2e` stay green after each task. Every existing unit, property and end-to-end test, including the playtest fixes in `tests/e2e/playtest.spec.ts`, keeps passing unchanged, except the tests Requirement 26 lists. A task that adapts a test names it and records why in its progress entry (Requirements 26.16, 26.17, 28.5).
- **Own port.** Every end-to-end run sets E2E_PORT to the Lane's port in the same command, for example `$env:E2E_PORT=5174; npm run test:e2e` (Requirement 57).
- **Own files.** A Lane edits only the files `lanes.md` gives it. Shared_Files take additions only. A needed change to another Lane's file goes into the Lane's progress entry as a request (Requirements 58.5, 58.6).
- **Commit after every task**, with the message `showtime task <id>: <summary>` (Requirement 58.7).
- **Pinned content stays pinned.** No change to `src/sim/engine.ts`, the scoring modules, `src/data/events.json`, `src/data/threats.json`, `src/data/items.json`, the damage values or the balance targets. In the Decision_Catalog, only the wrong-option texts, the Shortened_Correct_Options and the `winter-storm-heating` prompt may change (Requirements 17.10, 20).
- **Pure logic placement.** Pure, deterministic, DOM-free and network-free logic goes in `src/model`, `src/sim`, `src/data` and `src/services` as the design places it. DOM, SVG, canvas, animation and three.js code goes only in `src/ui`. Dependencies point one way (Requirements 27.1 to 27.9).
- **three.js boundary.** `three` is imported only by modules under `src/ui/three/`. It is loaded only as the Three_Chunk through dynamic `import()` and served from the App's own origin (Requirements 27.2, 54.2).
- **Tokens only.** Every color, size, spacing, radius, shadow, duration and z-index comes from `src/ui/styles/tokens.css`, where each Lane adds its tokens in its own commented block. House_3D geometry sizes, camera angles, light intensities, shadow-map sizes and instance counts are named constants in `src/ui/three/constants.ts` (or in the pure `src/sim` module that owns them), and every House_3D color is read from the tokens (Requirements 22.7, 53.4). Every new text and background pair is added to `tests/unit/contrast.test.ts` (Requirement 22.2).
- **i18n.** Every user-facing string, including Wick lines, room and spot names, weather text and accessible names, goes in `src/i18n/en.json` with stable keys, under the Lane's key prefixes from `lanes.md` (Requirement 22.6).
- **Sourced advice.** Safety advice comes only from `docs/official-guidance.md` and links its source URL. Medication and device advice is always to talk to a doctor, pharmacist or medical provider. Quantities come only from the guidance and the scenario's 3 days.
- **Privacy, branding and the unofficial notice** follow `.kiro/steering/product.md`. The only new network request is the own-origin Three_Chunk (Requirements 23.7, 54.8).
- **Review_Pass (every UI task, Requirement 25).** Take Playwright screenshots of every changed screen state at 1280 by 800 and 390 by 844, plus 1440 by 900 for any Night_Stage or card layout change. Use both renderers when the House_View changes (Requirement 52.12). Store them in the git-ignored `.playwright-mcp/` of the Lane's own worktree, compare them with `.kiro/steering/art-direction.md`, and make up to two refinement passes. Record any difference that remains in `docs/blockers.md` (append only). Record the pass count and result in the progress entry.
- **axe scans.** Every new screen or screen state is added to the `@axe-core/playwright` scans with zero violations on the Simple renderer (Requirement 22.8). The scan tasks are optional and skipped, so the scans stay as they are unless a required task adds one.
- **Progress entries.** Every implementation task adds a dated entry: Lane A to `docs/progress-log.md`, Lane B to `docs/progress-log/lane-b.md`, Lane C to `docs/progress-log/lane-c.md` (Lanes D and E write `docs/progress-log/lane-d.md` and `lane-e.md` under their own specs). A criterion that asks for a `docs/progress-log.md` entry is met on Lanes B and C by the Lane_Log entry, which Lane A folds into `docs/progress-log.md` when it merges (Requirements 58.8, 58.9).
- **No perf runs before the final gate.** `npm run test:perf` runs only in task 7.18, on Lane A, alone on the machine, with no test suite or dev server of Lanes B, C, D or E running (Requirements 15.14, 58.10, 58.11).
- These rules carry the cross-cutting criteria of Requirements 22.1 to 22.11, 23.1 to 23.4, 23.6, 23.9, 25.1 to 25.8, 26.15, 26.16, 26.18, 27.3, 27.4, 28.1, 28.2, 28.4, 28.5, 28.13, 28.15, 29.16, 30.15, 52.1 to 52.9, 58.5 to 58.8, 58.14 and 58.15. Requirement 52.13 is applied in task 4.9.

## Tasks

- [x] 1. Delivery Group 1a: pinning tests, 3D_Proof, Draft_Deploy and the Checkpoint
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
    - `src/sim/camera.ts`: `cameraTargetFor(room, aspect)` at 45Â° yaw and 30Â° pitch framing each Stage_Room's bounding box for aspects 0.4 to 3, `clampDrag` (Â±15Â° yaw, Â±8Â° pitch, idempotent), and `dprCap(dpr, width)`. Room boxes come from constants shared with `src/ui/three/constants.ts` through a pure module in `src/sim`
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

  - [x] 1.16 CHECKPOINT: report the draft URL to the owner and STOP (required)
    - Give the owner the draft URL, the gzip size of the Three_Chunk, the draw calls, the triangles and the rain Particle count, and ask for the Checkpoint decision: 3D_Track or Isometric_Track
    - **Do not continue past this task until the owner decides. No task of Group 1b or later may start before the owner states the decision.**
    - When the owner decides, record the decision and its date in `docs/progress-log.md`
    - _Requirements: 51.8, 51.9_


- [ ] 2. Delivery Group 1b (Lane B): Checkpoint decision, Art_Addendum and decision fixes
  - [x] 2.1 Apply the Checkpoint decision
    - Lane B, first task. The owner kept the 3D_Track at the Checkpoint (task 1.16 entry in `docs/progress-log.md`). Keep three.js, `@types/three`, the size check, the `chromium-3d` project and the proof (Lane A removes the proof in task 3.11)
    - Record "3D_Track kept" with the date in `docs/progress-log/lane-b.md`. The Isometric_Track branch of this task is not taken, so Requirement 31 and Properties 29.28 and 29.29 stay unused
    - _Requirements: 29.28, 29.29, 31.1, 31.2, 31.3, 31.4, 31.5, 31.6, 31.7, 31.8, 31.9, 31.10, 31.11, 31.12, 31.13, 31.14, 51.10, 51.11, 52.10, 52.11_

  - [x] 2.2 Write the Art_Addendum
    - Add the Art_Addendum to `.kiro/steering/art-direction.md` for the 3D_Track: weather, lighting, camera and parallax order, Title_Screen and Finale composition, the performance budgets of Requirements 15 and 47, and the scene layer order of Requirement 24.6
    - Replace "No screen shake" with the earthquake-only Screen_Shake rule and keep the limit of 3 flashes per second. State the Particle_Budget_3D (600 and 250) and the Particle_Budget_Simple (60 and 30), the animated properties (DOM and SVG `transform` and `opacity`; House_3D object transforms, material opacity, light intensity and light and sky colors), and that ambient loops are allowed while reduced motion is off
    - State where the warm sunrise and wildfire-sky colors live in the tokens, the Light_Pool and Vignette rules, the lights-out look (ambient at most 35 percent, warm lights off, the Flashlight_Beam), the darker, greyer Stormy_Sky, the 3D rules (low-poly diorama, primitives only, flat shading, token colors, no models or textures, fixed three-quarter camera, sightline Cutaway, Drag_Limits, Simple fallback, Graphics_Setting, adaptive Quality_Levels), the character rules (chibi models, the 3D Creator_Preview turntable, 2D SVG avatars on Simple and the Share_Card, look option lists, equal dignity, harmless zombified variant), the Item_Prop and Missing_Outline rules and the Review_Pass viewports
    - Reword the sentences that say Wick and the Family_Avatars are only inline SVG, and remove any sentence that contradicts this spec
    - _Requirements: 12.9, 24.1, 24.2, 24.3, 24.4, 24.5, 24.6, 24.7, 24.8, 24.9, 24.10, 24.11, 24.12, 26.2_

  - [x] 2.3 Reword the earlier spec criteria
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
    - Run `validate_spec_format` on each edited spec document. Record each change in `docs/progress-log/lane-b.md`
    - _Requirements: 26.1, 26.2, 26.3, 26.4, 26.5, 26.6, 26.7, 26.8, 26.20, 26.21, 26.27_

  - [x] 2.4 Rewrite the decision content
    - In `src/i18n/en.json`, rewrite every wrong option as a Mistake_Option, keeping the keys (Lane B owns the values of the `decision.*` keys). Use the guidance-named mistakes: doorway, running outside, under a bridge, a fan as main cooling, a closed attic, heating with the gas oven or stovetop, a generator in the garage, a pet or person in a closed car on a warm day. Other wrong options are believable everyday choices with no joke words, no number absent from the guidance, no medical advice and no wording as a recommendation. Story wording stays in the prompts
    - Where a correct option is a paraphrase, or cannot meet Length_Ratio â‰¤ 1.2, or names a wrong option's mistake, replace it with a Shortened_Correct_Option: a contiguous, same-order, verbatim excerpt of its guidance sentence, adjusting only the case of the first letter and the punctuation at the cut. Keep the `correctOptionId`, the explanation and the `sourceUrls`
    - Balance the lengths so every question has Length_Ratio â‰¤ 1.2, and so the correct option is the strictly longest in at most half the questions and the strictly shortest in at most half
    - Rewrite the `winter-storm-heating` prompt to ask where generators and grills belong when the house is cold and the power is out (cartoon-spooky, with no new safety statement). Its wrong options are "in the garage" and "near a window or a door". Keep its correct option id, explanation and both source URLs. The alternative "which way is NOT safe" form of Requirement 19.6 is not used
    - Keep the existing decision tests that pick options by `data-option` or by the correct I18n text unchanged. They read the final text
    - Update `tests/fixtures/pinned-decisions.json`: the final correct option texts, and the `shortened` list with question id, old text and new text. List every Shortened_Correct_Option in `docs/progress-log/lane-b.md` with the question id, old text, new text and guidance sentence
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8, 17.9, 17.10, 17.11, 17.12, 17.13, 18.1, 18.2, 18.3, 18.10, 18.11, 18.12, 18.13, 18.14, 18.15, 18.16, 18.17, 18.18, 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 20.9, 20.10, 26.15, 26.18_

  - [x] 2.5 Enforce Length_Ratio in the loader and confirm the seeded order
    - Extend `src/data/loaders/decisions.loader.ts` to reject a catalog in which any question has Length_Ratio > 1.2 (counting every character of the final English text), with an error that names the Decision_Catalog and the question
    - Confirm `seededOptionOrder` in `src/sim/selection.ts` orders the options by Seed and question id in the Decision_Card, that keys 1, 2 and 3 choose the option at that displayed position, and that the correct text is unchanged
    - _Requirements: 18.4, 18.5, 18.7, 18.8, 18.9, 18.10, 27.5_

  - [x] 2.6 Write property test for balanced option lengths (required)
    - **Property 11: Option lengths are balanced**
    - **Validates: Requirements 18.1, 29.1**

  - [x] 2.7 Write property test for verbatim correct options (required)
    - **Property 12: Every final correct option appears verbatim in the guidance**
    - **Validates: Requirements 18.12, 29.18**

  - [x] 2.8 Write property test for no giveaway (required)
    - **Property 13: No giveaway in the options**
    - **Validates: Requirements 18.15, 18.16, 29.19**

  - [x] 2.9 Write unit tests for length balance and shortened options (required)
    - `tests/unit/decision-content.test.ts`: the correct option is the strictly longest in at most half the questions and the strictly shortest in at most half. Every Shortened_Correct_Option is a contiguous, same-order excerpt of its guidance sentence, keeps its `explanationKey`, `correctOptionId` and `sourceUrls`, and is listed with question id, old text, new text and sentence in `docs/progress-log.md` or in a Lane_Log under `docs/progress-log/` (the test reads all of them, because Lane A folds the Lane_Log later, Requirement 58.8). Every source URL of the rewritten questions is in `docs/official-guidance.md`
    - _Requirements: 18.2, 18.3, 29.2, 29.15, 29.20_

  - [ ]* 2.10 Write unit tests for option positions, the deny-list, the named mistakes and loader rejection
    - Over 300 Seeds, the correct option of each question appears in all three positions. No wrong option has a deny-list word or a number absent from the guidance. Each guidance-named mistake appears in a question of the matching topic, and the cracked-window option is not counted. The loader rejects a Length_Ratio above 1.2 and names the question
    - _Requirements: 18.6, 18.9, 29.4, 29.5, 29.6_

  - [ ]* 2.11 Write property test for the seeded option order
    - **Property 10: Seeded option order is a deterministic permutation that preserves the correct text**
    - **Validates: Requirements 18.4, 18.5, 18.8, 29.3**

  - [x] 2.12 Add the Still_Kit_Choice and the Beam_Finder path
    - Create `src/ui/components/still-kit-choice.ts` and wire it into `src/ui/components/flashlight.ts` (Lane B owns both). Under reduced motion with enough flashlights, the still Flashlight_Moment shows the lit kit named in text and a button "Pick up the kit: {spot}". Activating it ends the moment, announces the result and records a found-kit result. Skip or Next ends the moment without one. There is no timer, beam movement or animation, and no Inventory, Plan, meter or hours change
    - Make `src/sim/badges.ts` award Beam_Finder for either way of finding the kit. Change the badge description in `en.json` only where it names the beam alone
    - Run the Review_Pass of the still Flashlight_Moment at 1280 by 800, 1440 by 900 and 390 by 844
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7, 21.8_

  - [ ]* 2.13 Write e2e test for the Still_Kit_Choice by keyboard
    - Under reduced motion, choosing the lit kit by keyboard earns Beam_Finder, skipping does not, and the "Lights out" result is the same both ways
    - _Requirements: 21.3, 21.4, 21.6, 30.12_

  - [x] 2.14 Lane B group-end check for Group 1b (required)
    - After tasks 2.1 to 2.12 and the Checkpoint_Fixes 3.34 to 3.38. This group-end covers both; Lane A merges it in task 3.41. Lane B starts task 3.9 right after this commit
    - In `../zombie-ready-lane-b`: merge `main` into `lane-b` (`git merge main`). Resolve conflicts by keeping both sides' additions in Shared_Files and taking the union of completed statuses in `tasks.md` and `tasks.meta.json`
    - Run `npm run build`, `npm test` and `$env:E2E_PORT=5174; npm run test:e2e` (every Playwright project on the branch) with 0 failed and 0 skipped tests. Fix failures in Lane B files; record a failure in another Lane's file as a request in the Lane_Log and in `docs/blockers.md`
    - Write a `docs/progress-log/lane-b.md` entry: the date, "Group 1b complete", the test results of this group's test tasks, the adapted tests and every request to another Lane. Commit as `showtime task 2.14: Lane B group-end for Group 1b`. Lane A merges exactly this commit
    - **No deploy.** Lane B runs no `netlify` command and no `npm run test:perf`
    - _Requirements: 28.12, 28.13, 28.14, 29.17, 58.7, 58.8, 58.12_

- [ ] 3. Delivery Group 2 (Lane A): E2E_PORT, lanes, Checkpoint_Fixes, House_View, House_3D, Simple_Stage, Scene_Mirror and card fixes
  - [x] 3.1 Add the pure verdict and label functions
    - `src/sim/verdict.ts`: `verdict({ passed, meterAfter })` returns `zombified` exactly when `meterAfter === 0`, otherwise `pass` or `fail`
    - `src/sim/label.ts`: `capitalizeLabel` (idempotent, keeps the numbering). `src/ui/format.ts` re-exports it as `capitalizeFirst`, so every screen uses the same text
    - _Requirements: 4.10, 5.1, 5.4, 5.5, 27.1_

  - [ ]* 3.2 Write property test for the verdict
    - **Property 1: Verdict totality and the zombified rule**
    - **Validates: Requirements 4.10, 29.8**

  - [ ]* 3.3 Write property test for label capitalization
    - **Property 2: Label capitalization is idempotent and preserves the rest**
    - **Validates: Requirements 5.1, 5.4, 29.9**

  - [ ] 3.4 Add the look defaults
    - Extend `src/model/look.ts` with `defaultSurvivorLook(id, type)` and `defaultPetLook(id, type)` (deterministic, valid, spread over the lists, infant gets no mobility aid) and `isValidSurvivorLook` and `isValidPetLook`
    - These are Lane A's last edits to `src/model/look.ts`. From the merge in task 3.41 on, Lane B owns the file (task 4.1)
    - _Requirements: 34.4, 34.6, 27.7_

  - [x] 3.5 Add the Scene_State, the Scene_Mirror serializer and the first Lighting_State rule
    - `src/sim/lighting.ts` (it holds the lights-out numbers of task 3.27; the lightning gain of task 3.31 arrives from Lane C's `src/sim/lightning.ts` and is folded in at task 3.41): warm lights and lit windows on exactly while "Lights out" has not been presented, the flashlight and the Flashlight_Beam on exactly when it has been presented and the Inventory holds at least one flashlight, and the far windows dark from hour 0 under a power outage. Add `dawnMix(hour)` here (0 up to hour 40, 1 at 72, nondecreasing), because Lane A owns `lighting.ts`; Lane C's Timeline_Track imports it
    - `src/sim/scene.ts`: `buildSceneState(input)` with the eight rooms and their Props (a `ROOM_PROPS` table), the focused room from the Room_Map, avatars with reaction and a look that is `member.look` when present and the Default_Look of task 3.4 otherwise (so Lane B's stored looks show with no change here), the Wick expression, the `liftedWalls` from `cutawayFor`, `flashlightBeam`, `quality`, `dawnMix`, a `preview` field that stays `null` until task 4.9, and the renderer, motion and camera fields. Weather, Water_Level, particles and shake count start at their neutral values until Group 6 fills them in. Items stay empty until task 5.10 adds the `stageItemProps` call
    - `src/sim/scene-mirror.ts`: `serializeScene` and `parseScene` as a round-trip pair over the root attributes (including `data-lifted-walls`, `data-flashlight-beam` and `data-quality`) and the room, prop, item, avatar, Wick and preview children of Requirement 50. It holds member ids only, never typed names
    - _Requirements: 2.10, 3.8, 13.4, 13.5, 13.9, 44.1, 44.3, 44.4, 44.5, 50.1, 50.4, 50.5, 50.6, 50.9, 50.11, 50.12, 27.1, 27.7_

  - [ ]* 3.6 Write property test for the Scene_State
    - **Property 22: Scene_State is deterministic, round-trips, and its items match the stage props**
    - Write determinism and the round trip now. Task 5.10 extends the generator with inventories for the item clause
    - **Validates: Requirements 50.6, 50.12, 55.1, 29.32**

  - [x] 3.7 Build the HouseView controller
    - Create `src/ui/components/house-view.ts` with the `HouseRenderer` interface of the design, the WebGL2 probe, the one `#scene-mirror` element (hidden, `aria-hidden="true"`, `data-testid="scene-mirror"`, out of the tab order, hidden in print) and the single `requestAnimationFrame` loop driven by the Render_Scheduler
    - Move the Quality_Controller of task 3.38 from the proof into this loop: feed rendered frames to the warm-up sampler, apply `qualitySettings`, and pass the Quality_Level to `activeRenderer`. The Quality_Hold keeps working
    - `setScene` draws through the Active_Renderer and writes the mirror from the same Scene_State value in the same frame. Render counters update after each rendered frame, and are `0` under Simple. Rendering stops while the document or the screen is hidden
    - Lane A, after task 3.41. Until Lane C's task 3.8 registers the Simple_Stage, HouseView uses today's `stage.ts` as its Simple renderer. Lane B (3.14) and Lane C (3.8) wait for this commit (`showtime task 3.7:`). Until 3.22, `house-view.ts` takes additive wiring from Lane B (3.14), Lane C (3.8) and Lane E (3.13, 3.16), as rule 4 of `lanes.md` states
    - _Requirements: 15.4, 15.5, 46.4, 46.6, 46.9, 47.6, 50.2, 50.3, 50.7, 50.8, 50.10, 56.6, 56.10_

  - [ ] 3.8 Build the Simple_Stage renderer
    - Lane C, on `lane-c`, after task 5.10. Wait until Lane A's task 3.7 is on `main` (`git log main --oneline --grep "^showtime task 3.7:"`), then start with `git merge main`. Until 3.22, Lane C owns `simple-stage.ts`, `svg/rooms.ts`, the Cast_Strip, `avatars.ts`, `avatars.css`, a new `simple-stage.css` and their unit tests, and adds one line in `house-view.ts` that registers the Simple_Stage as the Simple renderer (see `lanes.md`). It reads `stage.ts`, `svg/art.ts` and `night.ts` but does not edit them. Lane C closes this task with its group-end `showtime task 3.8-end:` (`lanes.md`)
    - Create `src/ui/components/simple-stage.ts` and `src/ui/svg/rooms.ts` from today's `stage.ts` and `svg/art.ts` scene: one cross-section of the eight rooms, each Prop of Requirement 2 marked `data-prop`, each room with its own floor, wall and trim tokens, rounded shapes with thick soft outlines, decorative `aria-hidden="true"` art, and lit or dark windows
    - Camera_Pan is a CSS `transform` slide of the room layer in 600 ms or less as one layer, an instant cut under reduced motion, no pan when the room stays the same, and an instant cut when returning to the Night. Show the focused room's name as visible text and set `data-room` on the Night_Stage
    - Build the Cast_Strip on a solid panel with 2D SVG avatars carrying `data-reaction`, the `data-look-*` attributes and capitalized labels. Keep the Simple budget: at most 1200 SVG elements, `transform` and `opacity` only, and no Particles. Under Simple the mirror writes `data-lifted-walls=""`, `data-flashlight-beam="off"` and `data-quality="simple"`
    - Run the Review_Pass with each of the eight rooms in focus at 1280 by 800, 1440 by 900 and 390 by 844
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 2.13, 2.14, 2.15, 2.16, 3.1, 3.2, 3.3, 3.4, 3.6, 3.7, 3.8, 3.10, 14.11, 32.1, 32.4, 32.5, 32.6, 42.16, 44.18, 47.12, 48.10, 56.10_

  - [x] 3.9 Fix the Night_Stage cards
    - Lane B, on `lane-b`, right after its group-end 2.14 (whose `git merge main` brings in `capitalizeLabel` of task 3.1). It does not need task 3.7. Until 3.22, Lane B owns `night.ts`, the pill-row part of `stage.ts`, the new `timeline-track.ts`, `ghost-guide.ts`, `decision-card.ts`, the styles `stage.css`, `decision.css`, `ghost.css` and `layout.css`, the `capitalizeLabel` calls in `result.ts`, and their unit tests (see `lanes.md`). Lane B's group-end 4.18 carries it to Lane A's merge in task 3.22
    - In `src/ui/screens/night.ts` and its styles, lay out a Scene_Panel and a separate solid Card_Panel: below at 900 px or less, beside it above 900 px. The Card_Panel gets the height its content needs and the Scene_Panel keeps at least 160 px at 390 by 844. There is no Inner_Scroll at any Target_Viewport. At 1280 by 800 and 1440 by 900 everything fits without document scroll. Next and skip stay in a fixed position, there is no horizontal scroll from 320 to 1920 px, body text is at least 16 px, and below 390 by 844 the document scrolls
    - Move today's pill row out of `src/ui/components/stage.ts`, unchanged, into a new `src/ui/components/timeline-track.ts` with one export that `night.ts` calls (for example `renderTimelineTrack(host, input)`). Lane B holds this file until the Group 2 merge; from task 5.28 on, Lane C owns it and replaces its inside in task 6.5 without editing `night.ts`
    - Event_Card: exactly one Verdict_Stamp reading PASS, FAIL or ZOMBIFIED with an icon and `data-verdict`. Keep `data-outcome`, the class `card`, the h3 and `data-event`. Remove the "Survived" text. Show the stamp text at once. Show all content and source links
    - Use `capitalizeLabel` for the story lines, Autopsy, Result and accessible names. The avatar labels of the Cast_Strip get it in Lane C's task 3.8. Typed names stay as typed
    - Wick: the Speech_Bubble carries `data-card` and `data-line` and gets a new line for each card before the announcement, from outcome lists, a new `ghost.line.question.*` list (at least 3 lines of 1 to 120 characters with no advice), and moment lines for the Flashlight_Moment, Go_Bag_Game and Go_Bag_Report. Do this in `ghost-guide.ts` and `night.ts`; `flashlight.ts` belongs to Lane B. The line is chosen by Seed and card id, refreshed on return to the Night, and announced with the card as one message
    - Run the Review_Pass of every card state at 1280 by 800, 1440 by 900 and 390 by 844, checking for no Inner_Scroll and the whole card in view
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 25.2, 25.7_

  - [ ]* 3.10 Write property and unit tests for Wick lines
    - **Property 3: Wick line choice is deterministic and well-formed**
    - Also check that every list (pass, fail, zombified, question, correct, wrong, unanswered, flashlight, go-bag) exists in `en.json` with at least 3 lines
    - **Validates: Requirements 6.3, 6.10, 29.13**

  - [x] 3.11 Build the House3D renderer on the real screens and remove the proof
    - Create or complete `src/ui/three/house3d.ts` implementing `HouseRenderer`. It builds the house from `SceneState.rooms` through `scene-graph.ts` with each Prop as a named group equal to its `data-prop`. It has the parallax depths (sky, far houses, house, foreground fog), merged static geometry and `InstancedMesh` for repeats, and `moveTo` to re-parent the one canvas between screens without a second WebGL context. The foreground fog stays out of the Card_Panel, never covers text or controls, and is decorative. Only three.js core and addons inside the `three` package are used, bundled from the App's own origin
    - Carry every Checkpoint_Fix into the real screens: the sightline Cutaway (3.25), the lights-out numbers and the Flashlight_Beam (3.27), the Particle_Budget_3D (3.29), the whole-scene lightning (3.31), the Stormy_Sky (3.33) and adaptive quality (3.38)
    - HouseView loads the Three_Chunk with dynamic `import()` only while the Active_Renderer is 3D and only after `houseView.requestThree()` is called. Until Group 3, the app calls it when the first house screen shows; Lane B's Title_Screen calls it after the `title-interactive` mark (task 4.7). Show Simple until the chunk is ready, and switch with no shift of text or controls. The renderer exposes `addPass(pass)` for an extra viewport in the same frame, which Lane B's Creator_Preview uses (task 4.9). The Night_Stage uses HouseView
    - Remove `src/ui/three/proof.ts`, `src/ui/proof-entry.ts`, the `proof=3d` route, `proof.css` and `tests/e2e/3d/proof.spec.ts`. In the same task, move the still-relevant proof checks to `tests/e2e/3d/night-3d.spec.ts` on the Night_Stage: rooms and Props, lights out with `data-flashlight-beam`, rain Particles within `particleBudget("3d", width)`, the lightning count, the reduced-motion still state, the garage `data-lifted-walls`, the `aria-hidden` canvas, and every `@webkit-smoke` tag of task 3.39 with its renderer-path branch. Update `tests/e2e/proof-fallback.spec.ts` and `tests/unit/ui/proof-entry.test.ts` the same way, and list the moved checks in `docs/progress-log.md`
    - Lane boundaries: `house3d.ts`, `scene-graph.ts`, `materials.ts`, `primitives.ts` and `renderer.ts` stay Lane A's, but once `lane-d` or `lane-e` is merged they carry Lane D's art wiring and Lane E's `walkHost()` additions; keep every such addition and its exports. Do not edit `src/ui/three/art/**`, `avatar3d.ts`, `wick3d.ts`, `characters/**` or `player/**`. Place figures and art only through their exported builders. Write any change needed inside those files as a request to Lane D or Lane E in `docs/progress-log.md` and in the requests section of `lanes.md`
    - Lane A, after task 3.7. `src/ui/screens/night.ts` is held by Lane B until 3.22: change only the stage mount there (the named exception in `lanes.md`); Lane B resolves any conflict when it merges `main`. Lane E's tasks 3.12, 3.13 and 3.16 wait for this commit (`showtime task 3.11:`)
    - Run the Review_Pass of the Night_Stage with each room in focus on both renderers
    - _Requirements: 3.1, 3.4, 3.5, 3.9, 54.2, 54.3, 42.1, 42.2, 42.3, 42.4, 42.5, 42.6, 42.7, 42.8, 42.9, 42.10, 42.11, 47.1, 47.2, 47.11, 51.10, 52.12, 55.11, 55.16, 58.5, 58.6_

  - [ ] 3.12 Build the chibi avatars and Wick in 3D
    - Lane E, on `lane-e`. Wait until Lane A's task 3.11 is on `main` (`git log main --oneline --grep "^showtime task 3.11:"`), then start with `git merge main`. Lane E owns `src/ui/three/avatar3d.ts`, `wick3d.ts`, `characters/**` and `src/sim/animation.ts` (third-person spec) and, until 3.22, the figure wiring in `house3d.ts` and `scene-graph.ts` (additive: keep Lane A's and Lane D's code). Use its own `buildSurvivor`, `buildPet`, `buildWick` and the Character_Rig. Commit as `showtime task 3.12: ...` and write the entry to `docs/progress-log/lane-e.md`
    - API stability: `buildSurvivor`, `SurvivorFigure`, `buildWick` and `WickFigure` keep their signatures. House3D and Lane B's Creator_Preview use the figures only through these exports
    - Wire the figures into House3D (`house3d.ts`, `scene-graph.ts`) through their public API only: one figure per Family_Avatar and one Wick from `SceneState.avatars` and `SceneState.wick`, placed in the focused room, turned about 45Â° toward the camera, with a soft floor shadow. Apply each Avatar_Reaction (idle, cheer, wince, shrug, zombified, celebrate) and Wick expression through the exported pose or rig call
    - Rebuild only a changed member's figure within one frame, by calling the builder again for that member and disposing the old figure. Lane B's Creator_Preview uses the same exported builder
    - Check the result against Requirements 32 and 43 (every Survivor_Type and Pet type with a distinct grayscale silhouette, every look field shown, at most 16 meshes per avatar and 12 for Wick, the same zombified pose for every skin tone with the mobility aid kept). Lane E closes any gap inside its builders in the same task, without changing the exported signatures above
    - Run the Review_Pass of a Survivor of each type, each Pet type and a wheelchair user on both renderers
    - _Requirements: 58.5, 58.6, 32.1, 32.2, 32.3, 32.4, 32.6, 32.7, 32.8, 32.11, 43.1, 43.2, 43.3, 43.4, 43.5, 43.6, 43.7, 43.8, 43.9_

  - [ ] 3.13 Build the Camera_Rig, View_Drag, picking and the DOM room and spot lists
    - Lane E, on `lane-e`, after task 3.12 (which waits for Lane A's 3.11). Until 3.22, Lane E owns `src/ui/three/camera-rig.ts`, the picking code, the new `src/ui/components/room-list.ts` and its additive mount in `house-view.ts`, with i18n keys under `stage.list.*` (see `lanes.md`). Commit as `showtime task 3.13: ...`
    - Complete `src/ui/three/camera-rig.ts`: tween to `cameraTargetFor` in 600 ms or less with ease-in-out, an instant cut under reduced motion, and `data-camera` `moving` or `still`. During a pan, apply the union of both rooms' Lifted_Walls, then the new room's set. Mouse and pen drag above 8 px is clamped by `clampDrag`. Touch is yaw-only with `touch-action: pan-y`. Spring-back takes 600 ms or less. Drags are ignored under reduced motion, a focus change ends a drag, and a Screen_Shake offset moves the position, not the target
    - Picking: a tap that moves 8 px or less on a room or Search_Spot runs the same action as the matching DOM button, with the same focus move and announcement
    - Add a DOM room list and a spot list (`src/ui/components/room-list.ts`) of real buttons with accessible names outside the canvas, mounted by HouseView for both renderers, so the Simple_Stage shares them without an edit to `simple-stage.ts`. Lane C uses the spot list from task 5.14
    - Keep the Walk_Mode hooks working: while `walkHost()` has claimed the camera, the Camera_Rig does not place the camera. Do not edit Lane D's `src/ui/three/art/hero-camera.ts`; a needed change there is a request to Lane D
    - _Requirements: 58.5, 58.6, 3.2, 3.3, 3.5, 3.6, 45.1, 45.2, 45.3, 45.4, 45.5, 45.6, 45.7, 45.8, 45.9, 45.10, 45.11, 45.12, 53.2, 53.6_

  - [x] 3.14 Add the Graphics_Setting, the fallback and context-loss handling
    - Lane B, on `lane-b`, after task 4.4 and before its group-end 4.18. Wait until Lane A's task 3.7 is on `main` (`git log main --oneline --grep "^showtime task 3.7:"`), then start with `git merge main`. Until 3.22, Lane B owns `graphics-setting.ts`, `settings-panel.ts`, `settings.css`, the `settings.graphics` check in `app-state.ts`, the graphics setting in `store.ts` and the `graphics.*` keys, and adds the renderer switch, chunk-failure and Context_Loss wiring to `house-view.ts` and `house3d.ts` additively (see `lanes.md`)
    - Create `src/ui/components/graphics-setting.ts` and add it to every settings panel: a radio group "Graphics" with "3D" and "Simple". Picking an option saves `settings.graphics`, switches within 1 s without a reload, keeps every game value and the focused control, and announces "Graphics: 3D" or "Graphics: Simple". Picking "3D" while the Active_Renderer is Simple sets the Quality_Level to `high` and opens a Warm_Up_Window
    - Put the "Try 3D again" button of task 3.38 next to the Graphics_Setting as well, with the text "Running Simple graphics because 3D was too slow." while the Quality_Controller is the reason for Simple. The saved choice stays selected
    - With no saved choice, use 3D when WebGL2 is present and write nothing. When WebGL2 is missing, disable "3D" and show "3D graphics are not available on this device." If the chunk load or renderer creation fails, use Simple for the session and announce "Switched to Simple graphics." once
    - Context_Loss: switch to Simple within 1 s, keep the state, do not reload, announce "3D graphics stopped. Switched to Simple graphics." once per session, leave `settings.graphics` unchanged, and write `data-renderer="simple"`, `data-quality="simple"` and `data-context-lost="true"`. Open no Warm_Up_Window until the user picks "3D" or "Try 3D again". On restore, stay on Simple and dispose the old resources. Picking 3D again creates a fresh canvas, and stays on Simple if that fails
    - Extend `src/services/app-state.ts` (a Shared_File: add only the `settings.graphics` check) to accept a missing `settings.graphics`, `3d` or `simple`, and report any other value as `range` at `settings.graphics`. Include it in export and import, and remove it on delete-all
    - Run the Review_Pass of the settings panel in both states and with "Try 3D again" shown
    - _Requirements: 48.1, 48.2, 48.3, 48.4, 48.5, 48.6, 48.7, 48.8, 48.9, 48.11, 48.12, 49.1, 49.2, 49.3, 49.4, 49.5, 49.6, 56.5, 56.8, 56.9, 56.11, 56.14_

  - [ ]* 3.15 Write unit tests for the graphics setting and renderer fallback
    - Validator cases for missing, `3d`, `simple` and an invalid value. The renderer switch keeps the state. The chunk-failure and context-loss paths announce once
    - _Requirements: 48.5, 48.8, 49.2_

  - [ ] 3.16 Finish 3D accessibility, stacking and print
    - Lane E, on `lane-e`, after task 3.13. Until 3.22, Lane E owns the canvas attributes and stacking (`house3d.ts`, `house-view.ts` additively, `house3d.css`), the print rules (`print.css`, additions only) and a new `src/ui/components/stage-status.ts` for the status area, mounted from `house-view.ts`, with i18n keys under `stage.status.*` (see `lanes.md`). Before committing, run `npm run build`, `npm test` and `$env:E2E_PORT=5177; npm run test:e2e` (0 failed and 0 skipped, with the rule 7 exception of `lanes.md` for the specs of task 3.17). Commit as `showtime task 3.16: ...`; Lane A's task 3.22 waits for this commit
    - The 3D_Canvas has `aria-hidden="true"` and `role="presentation"`, no `tabindex` and no fallback content. It sits below the Card_Panel and every control and gets no pointer events there. No text is drawn into the canvas. The Scene_Mirror and canvas are hidden in print. The lights, windows (also while a lifted wall hides them) and focused room are stated in visible stage status text for both renderers, in a status area that other screens can add a line to
    - _Requirements: 2.14, 13.4, 22.5, 22.12, 32.9, 42.15, 44.19, 50.10, 53.1, 53.3, 53.5, 53.7_

  - [ ] 3.17 Turn off WebGL in the default project and adapt the existing tests (required)
    - Lane A, inside task 3.22, on the trial branch `merge-3.22`, once Lane B's group-end 4.18 (with 3.9) and Lane C's group-end `3.8-end` (with 3.8) are merged there. Also fix the failures that Lanes B, C and E listed in their Lane_Logs under the rule 7 exception of `lanes.md`. Commit on `merge-3.22` as `showtime task 3.17: ...`; it reaches `main` with the fast-forward of task 3.22
    - Launch the default `chromium` project with `--disable-webgl` and `--disable-3d-apis`, so every existing spec runs on the Simple_Stage. Remove the init-script stub of task 1.14. Keep the `chromium-3d` and `webkit-3d` projects as tasks 1.14 and 3.39 set them up
    - Adapt only these, as Requirement 26 lists:
      - `tests/e2e/flows.spec.ts`: PASS, FAIL or Zombified instead of "Survived"
      - tests reading the `outcome` or `card-verdict` test ids: read the single Verdict_Stamp
      - `accessibility.spec.ts`: `.card .outcome` becomes the Verdict_Stamp
      - `night-stage.spec.ts`, `decision-card.spec.ts`, `decision-helpers.ts`, `live-rerun.spec.ts` and `ghost-guide.spec.ts`: read the Scene_Mirror, `data-room` and the timeline list items instead of the tile grid, `--stage-col` and `--stage-row`, inner scroll or pill classes
      - `avatars.spec.ts`: keep the case-insensitive check and add a case-sensitive one
    - List every adapted test and the three projects in `docs/progress-log.md`
    - _Requirements: 26.9, 26.10, 26.12, 26.13, 26.16, 26.17, 55.3, 55.6_

  - [ ]* 3.18 Write e2e tests for the card fixes and the rooms
    - At each Target_Viewport, for every Event and every Decision_Question pending and revealed: no Inner_Scroll, the whole card in view, and Next and skip in view. No document scroll at 1280 by 800 and 1440 by 900. FAIL, PASS and ZOMBIFIED stamps, with no "Survived" text. Case-sensitive capitalized labels. The bubble `data-card` equals the current card after each Next. Props per room via `data-prop` and the focused room via `data-room`, for both renderers
    - _Requirements: 30.1, 30.2, 30.3, 30.4, 30.5, 30.6_

  - [ ]* 3.19 Write `chromium-3d` and default-project e2e tests for the renderers
    - `tests/e2e/3d/`: the Graphics_Setting survives a reload for both values, and Simple makes no Three_Chunk request. A Context_Loss forced through `WEBGL_lose_context` switches to `simple` with one announcement while the same card and meter stay, a restore keeps Simple, and picking 3D returns to `3d`. Draw calls, triangles and Particles stay within budget on the Night_Stage at 1280 and 390 px. The Frame_Counter is flat on an Idle_Scene under reduced motion and while hidden. `data-dpr` is 2 at 1280 and 1.5 at 390 with device scale 3. Exactly one WebGL canvas across screen changes
    - Default project: `data-renderer="simple"`, the disabled "3D" option with its text, no Three_Chunk request, and a whole night (every card, decisions, Flashlight_Moment, Go_Bag_Game) playable to the result
    - _Requirements: 42.7, 46.2, 46.6, 46.9, 47.1, 47.2, 48.2, 48.7, 49.1, 49.4, 49.5, 54.8, 55.4, 55.5_

  - [ ] 3.20 Add the Perf_Test and `npm run test:perf` (required)
    - Create `playwright.perf.config.ts` (`workers: 1`, `retries: 2`, `headless: false`, Chromium with hardware acceleration and `--ignore-gpu-blocklist`) and `tests/perf/night.perf.ts`, outside the `tests/e2e` folder so `playwright.config.ts` never picks it up. (The design names `tests/e2e/perf/`. `tests/perf/` meets its rule that the file lives outside the e2e run.)
    - The perf config reads its port through `readE2EPort` from `e2e-port.ts` (task 3.23), like `playwright.config.ts`: the same default 5173, `use.baseURL`, `webServer.command` with `--strictPort` and `webServer.url` (Requirement 57.2). The Perf_Test sets the Quality_Hold `{"hold":"high"}`
    - Read the GPU renderer string through `WEBGL_debug_renderer_info` and fail with "no GPU was used" for SwiftShader or llvmpipe. Measure the 95th percentile frame interval over 3 s on the Night_Stage: hurricane at 1280 by 800 and 390 by 844 on 3D, and hurricane at 390 by 844 on Simple, unthrottled (20 ms or less) and with CPU throttle 4 (40 ms or less). Weather cases follow in task 7.9 and the two GPU projects in task 3.40
    - Add `"test:perf"` to `package.json`. Document it in `README.md` and in `.kiro/steering/tech.md` (headed, real GPU, outside the 0-failed gate, run only at the final gate). Record the script and config in `docs/progress-log.md`
    - Do not run `npm run test:perf` in this task. Check the config with `npx playwright test -c playwright.perf.config.ts --list` only. The first run is in task 7.18 (Requirement 58.11)
    - _Requirements: 15.6, 15.7, 15.12, 15.13, 26.19, 28.6, 47.13, 47.14, 54.4, 54.7, 55.7, 57.2, 57.4_

  - [ ]* 3.21 Extend the axe scans for the Night_Stage
    - With Simple: Event_Card, Decision_Card before and after the answer, Flashlight_Moment including the Still_Kit_Choice, Go_Bag_Game and report. With `chromium-3d`: an Event_Card and a Decision_Card before and after the answer
    - _Requirements: 22.8, 55.4_

  - [ ] 3.22 Lane A merge gate for Group 2 and production redeploy (required)
    - Lane A, after task 3.11. Wait until Lane B's group-end 4.18 (covering 3.9, 4.1, 4.4 and 3.14) is on `lane-b`, Lane C's group-end `showtime task 3.8-end:` (covering 5.10 and 3.8) is on `lane-c`, and Lane E's `showtime task 3.16:` is on `lane-e` (`git log lane-e --oneline --grep "^showtime task 3.16:"`). Lane C's screens need task 4.4 from this merge. Until then, stop and report that Lane A is waiting
    - This task holds the merge procedure that tasks 3.41, 7.19 and 7.18 repeat. Do the merges on a trial branch made from `main` (`git switch -c merge-<task id> main`), so a failing lane can be left out without resetting `main`
    - Lanes B and C: merge the latest group-end commit of each branch that is not merged yet. The group-end tasks are 2.14, 4.18, 4.15 and 6.9 on `lane-b` and 5.26, `3.8-end` and 5.25 on `lane-c`. Find the newest with `git log lane-b --format="%H %s" --grep "^showtime task \(2\.14\|4\.18\|4\.15\|6\.9\):"` (on `lane-c`: `--grep "^showtime task \(5\.26\|3\.8-end\|5\.25\):"`) and merge it with `git merge <hash>`. Never merge a lane commit that comes after its newest group-end
    - Lanes D and E: they have no group-end commits in this spec's sense. Merge the current tip of `lane-d` and of `lane-e` (`git merge lane-d`, `git merge lane-e`). If the gate below fails because of a Lane D or Lane E change, rebuild the trial branch with that lane merged only up to its newest commit that passed its own gate (its latest group gate commit, found with `git log lane-d --format="%H %s" -i --grep "gate"`), or leave that lane out if it has none, and run the gate again. Record in the progress entry which commit of each lane was merged and why. In this task, `lane-e` must include its `showtime task 3.16:` commit; if Lane E's showtime tasks 3.12, 3.13 or 3.16 fail the gate, record it in `docs/blockers.md`, file a request to Lane E and wait for the fix instead of leaving `lane-e` out
    - Task 3.17: once `lane-b` and `lane-c` are merged on `merge-3.22`, run task 3.17 there and commit it as `showtime task 3.17: ...` before the gate
    - Resolve conflicts: keep both sides' additions in Shared_Files, keep the owner's version in owned files (for `playwright.config.ts`, Lane A's `readE2EPort` version, not the lanes' inline `E2E_PORT` line), and take the union of completed statuses in `tasks.md` and `tasks.meta.json` (a task completed in any Lane stays completed). Keep Lane D's and Lane E's wiring additions in `house3d.ts`, `scene-graph.ts`, `materials.ts`, `primitives.ts`, `renderer.ts` and `app.ts`
    - Quality reconciliation (Requirement 58.17), at the first merge where both exist: Lane A's Quality_Controller (`src/sim/quality.ts`, `src/ui/three/quality-controller.ts`) stays the only code that measures frames and decides the level. In `house3d.ts`, remove any call to Lane D's `observeFrame` or `initialQuality` from the render loop and set Lane D's post-processing level from the Lane A Quality_Level (for example bloom on at `high` only, none at `low` or Simple). Do not edit `src/ui/three/art/**`; write the matching change for Lane D (read the level from `src/sim/quality.ts` instead of measuring) in the requests section of `lanes.md` and in the progress entry
    - Fold the new entries of `docs/progress-log/lane-b.md`, `lane-c.md`, `lane-d.md` and `lane-e.md` into `docs/progress-log.md` in date order, naming the Lane in each entry, and note the last folded entry of each Lane_Log. Do not edit the Lane_Logs
    - Run `npm run build`, `npm test` and the e2e run on the trial branch, 0 failed and 0 skipped: `chromium` and `chromium-3d` in full (`$env:E2E_PORT=5173; npx playwright test --project=chromium --project=chromium-3d`) and `webkit-3d` only on the `@webkit-smoke` subset (`$env:E2E_PORT=5173; npx playwright test --project=webkit-3d --grep "@webkit-smoke"`), as rule 9 of `lanes.md` states. Every project runs in full at tasks 7.19 and 7.18. `npm run test:perf` is not run here
    - When the gate is green, move `main` to the trial branch (`git switch main`, `git merge --ff-only merge-<task id>`) and delete it (`git branch -d merge-<task id>`)
    - Record the Three_Chunk gzip size. Redeploy with `netlify deploy --prod --build` to `zombie-ready-72h` and verify that the Live_Site URL answers HTTP 200
    - Add a `docs/progress-log.md` entry with the date, the deploy URL, the merged commit of each of the four lanes and what shipped. Commit as `showtime task 3.22: ...`, then push with `git push origin main`. Lanes B and C then merge `main` in tasks 4.17 and 5.28; Lane C's Timeline_Track and Supplies_Hunt screens start only after that (Requirement 28.16). With this merge, the files Lanes B, C and E held for tasks 3.8, 3.9, 3.12, 3.13, 3.14 and 3.16 return to Lane A (then `timeline-track.ts` passes to Lane C in 5.28 and `avatars.ts` to Lane B in 4.17)
    - _Requirements: 28.3, 28.7, 28.12, 28.16, 29.17, 47.17, 58.2, 58.9, 58.13, 58.16, 58.17_

  - [x] 3.23 Make the e2e port configurable (required)
    - Lane A, first task after Group 1a, on `main`, before any worktree exists
    - Create `e2e-port.ts` at the repo root: `readE2EPort(env = process.env): number` returns 5173 when `E2E_PORT` is not set and throws `E2E_PORT must be a whole number from 1024 to 65535 (got "<value>")` for anything else that is not a whole number from 1024 to 65535
    - `playwright.config.ts` calls it and sets `use.baseURL` to `http://localhost:<port>`, `webServer.command` to `npm run dev -- --port <port> --strictPort` and `webServer.url` to the same origin, keeping `reuseExistingServer: !process.env.CI`. `playwright.perf.config.ts` does not exist yet; task 3.20 makes it use the same helper
    - Make every e2e test reach the App through relative URLs on the `baseURL`. Add `tests/unit/e2e-port.test.ts`: the default, valid ports, the error message for `abc`, `80`, `70000` and `5173.5`, and a scan that no file under `tests/e2e/` holds `localhost:5173` or `127.0.0.1:5173`
    - Document E2E_PORT, its default and the Lane ports (A 5173, B 5174, C 5175, set as `$env:E2E_PORT=5174; npm run test:e2e` in PowerShell) in `README.md` and in `.kiro/steering/tech.md` with the npm scripts
    - Run `npm test` and `npm run test:e2e` with E2E_PORT unset and with `$env:E2E_PORT=5176`. Commit on `main` as `showtime task 3.23: ...`
    - _Requirements: 57.1, 57.3, 57.4, 57.5, 57.7, 57.8_

  - [x] 3.24 Set up the lanes (required)
    - On `main`, after task 3.23: commit the updated `requirements.md`, `design.md`, `tasks.md`, `tasks.meta.json` and the new `lanes.md` of `.kiro/specs/showtime/` if they are not committed yet. Create `docs/progress-log/lane-b.md` and `docs/progress-log/lane-c.md`, each with a header (title, Lane, branch, folder, E2E_PORT, "entries use the format of docs/progress-log.md; Lane A folds them on merge") and commit them as `showtime task 3.24: ...` before branching
    - Create the worktrees from that commit: `git worktree add ../zombie-ready-lane-b -b lane-b` and `git worktree add ../zombie-ready-lane-c -b lane-c`. Leave the existing `zombie-ready-lane-d` and `zombie-ready-lane-e` worktrees untouched
    - Run `npm install` in each new worktree, so no `node_modules`, `dist`, `test-results` or `.playwright-mcp` folder is shared
    - Verify: `npm test` passes in each worktree. Then run a quick e2e smoke (`npx playwright test tests/e2e/smoke.spec.ts --project=chromium`) at the same time in all three folders, with E2E_PORT 5173 on `main`, 5174 in `lane-b` and 5175 in `lane-c`. Each run starts its own Vite server and passes. Record the result in `docs/progress-log.md`
    - _Requirements: 57.6, 58.1, 58.7, 58.8, 58.14_

  - [x] 3.25 Checkpoint_Fix 1: lift every wall that hides a Prop, so the garage shows the car, generator and tool wall (required)
    - In `src/sim/house-layout.ts` add `LIFTABLE_WALLS` (every partition, outside wall, floor slab and roof piece that House_3D builds as its own group, with id, box, owner room and kind) and change `cutawayFor` to `cutawayFor(room, aspect)`: from the camera position of `cameraTargetFor(room, aspect)`, cast segments to the eight corners of each Prop box of the room (`src/sim/room-props.ts`) and list every Liftable_Wall a segment crosses (slab test), never the focused room's own floor slab or back walls, joined with the structural lifts of today (rooms above, roof). Sorted ids
    - If a Prop corner falls outside the view frustum for some aspect from 0.4 to 3, fix the target or distance in `cameraTargetFor`, not the Cutaway
    - In `src/ui/three/scene-graph.ts` build each Liftable_Wall as its own group with its windows, Props and hooks as children, and hide exactly the listed walls. The proof mirror writes `data-lifted-walls` (sorted ids separated by spaces; empty under Simple)
    - Unit tests: the garage at the proof aspect lifts `outer:garage:right`; every Prop box lies inside its room box (`tests/unit/sim/room-props.test.ts`); `tests/unit/sim/house-layout.test.ts` updated for the new signature without dropping a case. In `tests/e2e/3d/proof.spec.ts`, the garage in focus gives a `data-lifted-walls` value that contains `outer:garage:right`
    - Run the Review_Pass of the garage and of every other room on the proof at 1280 by 800 and 390 by 844, and record it and the closed blocker in `docs/progress-log.md` and `docs/blockers.md`
    - _Requirements: 42.12, 42.13, 42.14, 42.15, 42.16, 50.12, 55.16, 55.19_

  - [x] 3.26 Write property test for the Cutaway sightlines (required)
    - **Property 36: The Cutaway clears every Prop sightline and the camera frames every Prop**
    - **Validates: Requirements 42.12, 42.13, 55.19**

  - [x] 3.27 Checkpoint_Fix 2: make lights out dramatic and add the Flashlight_Beam (required)
    - Create `src/sim/lighting.ts` with the named constants `AMBIENT_ON`, `WARM_ON`, `LIGHTS_OUT_AMBIENT_FACTOR = 0.3` (must be â‰¤ 0.35) and `BEAM_OPACITY = 0.25` (in (0, 0.5]) and a first `lightingState` that returns, after "Lights out", the ambient at `AMBIENT_ON Ã— 0.3`, every entry of `warmLights` at 0, `windows: "dark"`, the moonlight unchanged, and `flashlightBeam` and `flashlightOn` true exactly when the flashlight count is at least 1. `src/ui/three/constants.ts` re-exports the numbers
    - In `src/ui/three/lights.ts` apply it: the hemisphere light drops, the warm point lights go to 0, the window panes switch to `--scene-window-dark`, and the Flashlight_Beam is one open-ended `ConeGeometry` with a `MeshBasicMaterial` in the flashlight token color, `transparent`, opacity `BEAM_OPACITY`, `depthWrite: false`, no shadow, built once and toggled by `visible`. Its apex is at the avatars' hand height in the focused room and its axis points at the same floor or back-wall target as the `SpotLight`, whose `angle` matches the cone half-angle, with `penumbra` about 0.5, so the lit circle lands where the cone ends. Exactly one extra draw call
    - The proof mirror writes `data-flashlight-beam` (`on` or `off`; `off` under Simple). Text stays on DOM panels with unchanged contrast
    - Unit tests: the scene-graph test (`tests/unit/ui/three-scene.test.ts`) finds the beam as one mesh with opacity in (0, 0.5], `depthWrite` false and no shadow, and the draw calls stay at 150 or less with the beam on. In `tests/e2e/3d/proof.spec.ts`, lights out with a flashlight gives `data-flashlight-beam="on"`, `data-lights="off"`, `data-windows="dark"` and `data-draw-calls` of at most 150
    - Run the Review_Pass of lights on and lights out in the kitchen and the garage at 1280 by 800 and 390 by 844
    - _Requirements: 13.3, 44.3, 44.4, 44.5, 44.14, 44.15, 44.16, 44.17, 44.18, 44.19, 50.12, 55.16_

  - [x] 3.28 Write property test for the lights-out numbers (required)
    - **Property 35: Lights-out Lighting_State numbers**
    - **Validates: Requirements 44.3, 44.4, 44.5, 44.14, 44.15, 44.16, 55.18**

  - [x] 3.29 Checkpoint_Fix 3: raise the 3D Particle budget and keep the Simple budget (required)
    - Lane C, on `lane-c`, after task 6.1. Lane C owns `src/sim/weather.ts`, `src/sim/lightning.ts` and `src/ui/three/weather3d.ts` temporarily, for tasks 3.29 to 3.32, until Lane A merges them in task 3.41; `house3d.ts`, `proof.ts` and the proof Scene_Mirror take only additive wiring (see `lanes.md`)
    - In `src/sim/weather.ts` add `particleBudget(renderer, width, quality = "high")`: for `"3d"` 600 above 480 px and 250 at or below, halved (rounded down) at `medium` and `low`; for `"simple"` and `"iso"` 60 above 480 px and 30 at or below at every level. Keep `PARTICLE_BUDGET(width)` as the Simple alias until the proof is gone
    - The proof's rain asks for most of the 3D budget (for example 480 of 600 drops at 1280 px) as one `InstancedMesh`. Switch `tests/e2e/3d/proof.spec.ts` from `PARTICLE_BUDGET(width)` to `particleBudget("3d", width)` in this task, and check that rain `data-particles` is above 60 and within the 3D budget at 1280 and 390 px
    - Update the existing budget tests without weakening them: `tests/unit/sim/weather.test.ts` gains rows for both renderers, both widths and every Quality_Level and keeps the 60 and 30 Simple rows; `tests/unit/ui/three-scene.test.ts` checks the rain mesh clamps to `particleBudget("3d", width)` and that the draw-call and triangle budgets hold with 600 drops
    - Run the Review_Pass of the "Rain and lightning" demo at 1280 by 800 and 390 by 844
    - _Requirements: 11.11, 15.3, 44.10, 47.5, 29.11_

  - [x] 3.30 Write property test for the Particle budget (required)
    - Lane C, on `lane-c`
    - **Property 34: Particle budget by renderer and Quality_Level**
    - **Validates: Requirements 11.11, 15.3, 44.10, 47.5, 56.4, 29.11, 55.1**

  - [x] 3.31 Checkpoint_Fix 4: Lightning_Events of 1 or 2 flashes that light the whole scene (required)
    - Create `src/sim/lightning.ts` (move the scheduler of task 1.5 there, re-exported from `weather.ts` so existing imports keep working): the flash count of each Lightning_Event is 1 or 2, a pure function of the Seed and the event index, with both counts in every 20 consecutive events. Keep at most one event in any 8 s, never more than 3 flashes in any one second and no flash under reduced motion
    - Lane C, on `lane-c`. Lane A creates `src/sim/lighting.ts` in task 3.27 in parallel, so Lane C does not edit it: put the whole-scene lightning math below (lightning level to sky mix, ambient gain, flash light intensity, identity at 0) as pure exported functions and constants in `src/sim/lightning.ts`, and drive the 3D lights from them. Lane A folds them into `lightingState` after the merge in task 3.41
    - The lightning input `lightning` in [0, 1] (forced to 0 under reduced motion), which Lane A later adds to `lightingState`: the sky mixes toward a new `--scene-sky-flash` token by `l`, the ambient is multiplied by `1 + (LIGHTNING_AMBIENT_GAIN âˆ’ 1) Ã— l` with `LIGHTNING_AMBIENT_GAIN = 2.5` (must be â‰¤ 3), and one flash directional light gets `LIGHTNING_FLASH_INTENSITY Ã— l`. At `l = 0` the result equals the state without lightning
    - In `src/ui/three/lights.ts` and `weather3d.ts`, drive the sky, the hemisphere light and the flash light together from the scheduler, and return them to the current Lighting_State when the event ends. Add `--scene-sky-flash` to `tokens.css` with a contrast or flash unit test that its luminance stays below the WCAG 2.3.1 general-flash step against the stormy sky
    - In `tests/e2e/3d/proof.spec.ts`, a MutationObserver on the lightning count sees 1 or 2 flashes per event and never more than 2. Keep `tests/property/lightning.test.ts` (Property 31) passing unchanged or point it at the new module without dropping a check
    - Run the Review_Pass of a flash frame and the frame after at 1280 by 800 and 390 by 844
    - _Requirements: 13.6, 13.7, 13.14, 13.15, 44.11, 16.3_

  - [x] 3.32 Write property test and unit test for the lightning (required)
    - Lane C, on `lane-c`. Test the pure functions of `src/sim/lightning.ts`; Lane A re-points the `lightingState` part at task 3.41 without dropping a check
    - **Property 37: Lightning is seeded, lights the whole scene within bounds, and reverses**
    - Also the unit test of Requirement 29.35: same counts for the same Seed, 1 or 2 flashes per event, and both counts in every run of 20 consecutive events for 100 generated Seeds
    - **Validates: Requirements 13.6, 13.7, 13.14, 13.15, 44.11, 29.35, 55.20**

  - [x] 3.33 Checkpoint_Fix 5: make the Stormy_Sky darker and greyer (required)
    - Lane C, on `lane-c`. Lane C owns the `--scene-sky-storm` and `--scene-fog-storm` tokens and `tests/unit/storm-sky.test.ts` temporarily, until task 3.41
    - In `src/ui/styles/tokens.css`, replace `--scene-sky-storm` with a darker, greyer value such as `#15171d`, and darken `--scene-fog-storm` to match
    - Add `tests/unit/storm-sky.test.ts`: it parses `tokens.css`, computes the relative luminance and HSL saturation of `--scene-sky-night` and `--scene-sky-storm`, and fails with the measured numbers unless `L_night / L_storm â‰¥ 1.3` (plain luminance ratio) and the storm saturation is at most half the night saturation. Keep `tests/unit/contrast.test.ts` and `tests/unit/tokens.test.ts` green
    - Run the Review_Pass of the stormy proof sky at 1280 by 800 and 390 by 844
    - _Requirements: 44.20, 29.34_

  - [x] 3.34 Checkpoint_Fix 6a: add the pure adaptive-quality module (required)
    - Lane B, on `lane-b`, after task 2.12. Lane B owns `src/sim/quality.ts`, `src/sim/renderer-choice.ts` and its tests, `src/ui/three/quality-controller.ts` and the quality message and "Try 3D again" UI temporarily, for tasks 3.34 to 3.38, until Lane A merges them in task 3.41; `house3d.ts`, `proof.ts` and the proof Scene_Mirror take only additive wiring (see `lanes.md`)
    - Create `src/sim/quality.ts` as the design states: `QualityLevel`, `QUALITY_ORDER`, `STEP_P95_MS = 25`, `SIMPLE_P95_MS = 40`, `WARM_UP_MS = 3000`, `MIN_SAMPLES = 20`, `p95` (nearest rank), `nextQualityLevel(samples, level)` (never steps up, deterministic), `qualitySettings(level, width, dpr)` (`high` = DPR_Cap, the 47.3 shadow map and the full budget; `medium` = pixel ratio at most 1, shadow map at most 1024, half budget, no point-light or spotlight shadow; `low` = `medium` with no shadow-casting light), the warm-up sampler `addFrame` and `windowReady`, and `parseQualityHold(raw)` (valid `hold` of `high`, `medium` or `low`, valid `frameMs` from 1 to 1000, anything else `null`)
    - Add the `quality` input to `activeRenderer` in `src/sim/renderer-choice.ts` (Simple at `simple`). Update `tests/property/renderer-choice.test.ts` and `tests/unit/sim/renderer-choice.test.ts` for the new input without dropping a case
    - Unit tests in `tests/unit/sim/quality.test.ts`: an example for each step, the fixed point within three steps, and `parseQualityHold` with valid and invalid input
    - The Quality_Level is never written to Storage or an export
    - _Requirements: 56.1, 56.2, 56.3, 56.4, 56.6, 56.7, 56.12, 56.13, 56.16, 48.4_

  - [x] 3.35 Write property test for the quality step-down (required)
    - Lane B, on `lane-b`
    - **Property 33: Quality step-down is monotonic, bounded and deterministic**
    - **Validates: Requirements 56.2, 56.3, 55.17**

  - [x] 3.36 Write property test for the warm-up sampler (required)
    - Lane B, on `lane-b`
    - **Property 38: The warm-up sampler only measures rendered, running, visible frames**
    - **Validates: Requirements 56.6, 56.7, 56.16**

  - [x] 3.37 Write property test for the quality settings (required)
    - Lane B, on `lane-b`
    - **Property 39: Lower Quality_Levels never raise rendering cost**
    - **Validates: Requirements 46.7, 47.3, 56.4**

  - [x] 3.38 Checkpoint_Fix 6b: add the Quality_Controller, its message and "Try 3D again" (required)
    - Lane B, on `lane-b`. The wiring into the proof render loop in `house3d.ts` is additive only; on a conflict Lane A keeps its version and re-applies the wiring in task 3.41 if needed
    - Create `src/ui/three/quality-controller.ts` and wire it into the proof's render loop (task 3.7 moves it into HouseView). After every frame House_3D renders, call `addFrame` with `performance.now()`, the Render_Scheduler state and the document visibility. Scheduler moves to `idle` or `once` and visibility changes push a `gap`. It never requests a frame, so under reduced motion the level stays `high`
    - When `windowReady`: the same level stops measuring for the page session; `medium` or `low` applies `qualitySettings` within the frame (pixel ratio, shadow map size and dispose, shadows on or off, weather instance count), renders once and opens a new window, with no announcement; `simple` switches the Active_Renderer to Simple within 1 s, keeps the game state and focus, announces "3D graphics were too slow on this device. Switched to Simple graphics." once in the polite live region, and shows a "Try 3D again" button in the Scene_Panel status area. "Try 3D again" sets `high`, re-creates House_3D, opens a new window, hides the button and moves focus to the screen heading. `settings.graphics` is never written
    - The Quality_Hold: read `parseQualityHold(sessionStorage["zr-quality-test"])`; `hold` fixes the level and closes no window; `frameMs` replaces every sample. No UI control. Add a shared fixture under `tests/e2e/3d/` that sets `{"hold":"high"}` by `addInitScript` for every `chromium-3d` and `webkit-3d` test except the adaptive-quality spec
    - The proof mirror writes `data-quality` (`simple` while Simple for any reason). Context_Loss sets `simple` and opens no window until the user acts. Every level keeps the Requirement 47.1 to 47.5 budgets
    - Add the strings under `quality.*` in `en.json`. Add `tests/e2e/3d/adaptive-quality.spec.ts`: `frameMs` 30 steps `high` to `medium` to `low`; 45 then switches to `simple` with one announcement and the button while the proof state stays; "Try 3D again" with no `frameMs` returns `high` and `3d`; 10 keeps `high`
    - One quality system: this Quality_Controller is the only code that measures frames and picks the Quality_Level. Do not edit Lane D's `src/ui/three/art/quality.ts` or `post.ts`. Expose the current Quality_Level (and a change callback) so that, after `lane-d` is merged, `house3d.ts` passes it to Lane D's Post_Pipeline `setLevel`. Lane D's own frame sampling (`observeFrame`, `initialQuality`) is not wired into the render loop; the merge task records the request to Lane D to read the level from `src/sim/quality.ts`
    - Run the Review_Pass of the Simple fallback with the message and the button at 1280 by 800 and 390 by 844
    - _Requirements: 58.17, 56.5, 56.6, 56.7, 56.8, 56.10, 56.11, 56.12, 56.13, 56.14, 56.15, 56.16, 55.14, 55.15_

  - [x] 3.39 Checkpoint_Fix 8: add the `webkit-3d` project and the `@webkit-smoke` subset (required)
    - Lane C, on `lane-c`, after task 3.33. Lane C owns the `webkit-3d` project in `playwright.config.ts` and the `@webkit-smoke` tagging of the `tests/e2e/3d` specs temporarily, until task 3.41. On merge, Lane A keeps its `readE2EPort` version of `playwright.config.ts` and adds the `webkit-3d` project from `lane-c`. The Quality_Hold fixture of task 3.38 comes from Lane B; if it is not on `lane-c` yet, add the `{"hold":"high"}` init script locally in the `webkit-3d` tests and let Lane A unify it at task 3.41
    - Add the `webkit-3d` project to `playwright.config.ts`: `devices["Desktop Safari"]`, 1 worker, `testDir` `tests/e2e/3d`, `grep: /@webkit-smoke/`, Scene_Mirror and DOM reads only, no pixel comparison, the Quality_Hold fixture of task 3.38. Run `npx playwright install webkit` and add it to the setup notes in `README.md`
    - Add a shared helper `rendererPath(page, testInfo)` that waits for the Scene_Mirror, reads `data-renderer`, pushes the annotation `renderer-path` with `3d` or `simple`, and returns the path. Tagged tests run the 3D assertions on `3d` and on `simple` assert the fallback (the text "3D graphics are not available on this device.", `data-renderer="simple"`, `data-quality="simple"`, no Three_Chunk request). No test calls `test.skip`
    - Tag at least one test each with `@webkit-smoke`: rooms and Props in the Scene_Mirror, lights out with `data-flashlight-beam`, weather Particles within `particleBudget`, the reduced-motion still state, and a new test that the page makes only own-origin requests
    - Run `$env:E2E_PORT=5175; npm run test:e2e` with all three projects, 0 failed and 0 skipped. Record in `docs/progress-log/lane-c.md` which `renderer-path` each tagged test took on this machine
    - _Requirements: 55.3, 55.11, 55.12, 55.13, 55.14, 29.17, 54.8_

  - [ ] 3.40 Checkpoint_Fix 7: run the Perf_Test on the Baseline_GPU and the High_Power_GPU (required)
    - Needs task 3.20. Extend `playwright.perf.config.ts` with two projects: `perf-low-power` (`PERF_GPU=low-power`, Chromium flag `--force-low-power-gpu`) and `perf-high-performance` (`--force-high-performance-gpu`). Where Chromium ignores the flag under ANGLE D3D11, document in `README.md` and `.kiro/steering/tech.md` the Windows Settings > System > Display > Graphics preference for the Playwright Chromium executable ("Power saving" = AMD Radeon 780M, "High performance" = NVIDIA RTX) and running each project with `--project`. The laptop runs on mains power and the Windows power mode is recorded
    - Each project first reads `UNMASKED_RENDERER_WEBGL` and `RENDERER` and attaches both strings to the report. Put the check in a pure helper (`tests/perf/gpu.ts`, `expectedGpu(project, rendererString)`): the low-power run fails, naming the expected GPU and the string it read, unless the string contains `Radeon 780M` or `AMD Radeon(TM) Graphics`; the high-performance run fails unless it contains `NVIDIA`. Add `tests/unit/perf-gpu.test.ts` for the helper
    - Only `perf-low-power` compares with the 20 ms and 40 ms limits; `perf-high-performance` records numbers and asserts only the GPU check. Each case records the Quality_Level at its end
    - Do not run `npm run test:perf` in this task (Requirement 58.11). Check the projects with `npx playwright test -c playwright.perf.config.ts --list`. Task 7.18 runs it on Lane A alone on the machine, records both Renderer_Strings and applies the simplification order of Requirement 15.19 if the 780M misses a limit
    - _Requirements: 15.6, 15.7, 15.8, 15.16, 15.17, 15.18, 15.19, 15.20, 28.6_

  - [x] 3.41 Lane A merge after the Checkpoint_Fixes and the pure scene modules, with production redeploy (required)
    - After Lane A's tasks 3.25 to 3.28, 3.1, 3.4 and 3.5. Wait until Lane B's task 2.14 and Lane C's task 5.26 are committed on their branches (`git log lane-b --oneline --grep "^showtime task 2.14:"`, and `lane-c` for 5.26), because they carry the Checkpoint_Fixes 3.34 to 3.38 (Lane B) and 3.29 to 3.33 and 3.39 (Lane C). Until then, stop and report that Lane A is waiting
    - Follow the merge procedure of task 3.22 on the trial branch `merge-3.41`: `lane-b` at `showtime task 2.14`, `lane-c` at `showtime task 5.26`, and the current tip of `lane-d` and `lane-e`, each of those two only up to its newest green commit if the gate fails because of it
    - Resolve conflicts, keep both sides' additions in Shared_Files, reconcile the one quality system, fold all four Lane_Logs and take the union of completed statuses, as task 3.22 states. In `playwright.config.ts` keep Lane A's `readE2EPort` version and add the `webkit-3d` project from `lane-c`. In `house3d.ts`, `proof.ts` and the proof Scene_Mirror keep Lane A's code and re-apply the additive wiring of tasks 3.29 to 3.39 where a conflict dropped it
    - Fold Lane C's whole-scene lightning math from `src/sim/lightning.ts` (sky mix, ambient gain â‰¤ 3, flash light intensity, identity at 0) into `lightingState` in `src/sim/lighting.ts` as the input `lightning`, and point the lightning tests at it without dropping a check. From this merge on, ownership of every file Lanes B and C held temporarily for tasks 3.29 to 3.39 returns to Lane A
    - Run `npm run build`, `npm test` and the e2e run on the trial branch, 0 failed and 0 skipped: `chromium` and `chromium-3d` in full (`$env:E2E_PORT=5173; npx playwright test --project=chromium --project=chromium-3d`) and `webkit-3d` only on the `@webkit-smoke` subset (`$env:E2E_PORT=5173; npx playwright test --project=webkit-3d --grep "@webkit-smoke"`), as rule 9 of `lanes.md` states. Then fast-forward `main` to it. No `npm run test:perf`
    - Reference only: the local branch `preview-local` (worktree `../zombie-ready-preview`) merges `main` at `227bf41` with `lane-b`, `lane-c`, `lane-d`, `lane-e` and `lane-f`, and a Kiro CLI integrator resolves the `house3d.ts`, `lights.ts`, `scene-graph.ts` and `three-scene.test.ts` conflicts there. Lane A may read its merge commits (`git log preview-local --merges`, `git show <hash>`) as a guide to the same conflicts. Lane A never merges `preview-local`
    - Record the Three_Chunk gzip size. Redeploy with `netlify deploy --prod --build` and verify HTTP 200 on the Live_Site URL, so the Checkpoint_Fixes reach the live proof at `/?proof=3d`
    - Add a `docs/progress-log.md` entry with the date, the deploy URL, the merged commit of each of the four lanes and what shipped. Commit as `showtime task 3.41: ...`, then run `git push origin main`. Lane B (task 4.16) and Lane C (task 5.27) wait for this commit, then merge `main`. Lane A then runs 3.7 and 3.11
    - _Requirements: 28.3, 28.7, 28.12, 29.17, 47.17, 58.2, 58.9, 58.13, 58.16, 58.17_

- [ ] 4. Delivery Group 3 (Lane B): Title_Screen, Character_Creator and saved looks
  - [x] 4.1 Complete the look model
    - Lane B, after task 4.16 (which brings Lane A's task 3.4 into `lane-b`). From here on Lane B owns `src/model/look.ts` and `src/model/household.ts`
    - In `src/model/look.ts`, add `rollSurvivorLook` and `rollPetLook` (Seed, id, type and roll counter, valid, deterministic, infant gets no mobility aid) and `describeLook(label, look)`, which returns a capitalized sentence from i18n strings under `look.*`
    - Add `look` to `Survivor` and `Pet` in `src/model/household.ts`. New members get their Default_Look. Changing the type to infant sets the mobility aid to `none` and keeps the other fields. Other type changes keep the look
    - The Scene_State reads `member.look` since task 3.5, so `src/sim/scene.ts` needs no change
    - _Requirements: 34.4, 34.5, 34.6, 34.7, 34.8, 34.16, 33.11_

  - [ ]* 4.2 Write property test for Default_Look and Look_Roll
    - **Property 21: Default_Look and Look_Roll are valid, deterministic and infant-safe**
    - **Validates: Requirements 34.6, 34.7, 29.30**

  - [ ]* 4.3 Write unit tests for the look lists and look independence
    - The option list sizes are 8, 8, 7, 6, 5, 3 and 6, 6, 6. Different ids give more than one distinct look in at least 90 percent of 100 generated households of 4 or more members. Two households that differ only in looks give an equal engine result (task 5.24 adds the Shopping_List half)
    - _Requirements: 29.30, 29.31, 34.1, 34.2, 34.14_

  - [x] 4.4 Raise AppState to version 2 with migration
    - In `src/services/app-state.ts` (a Shared_File: Lane B owns the version, look and hunt parts; Lane A adds only the `settings.graphics` check in task 3.14): `STATE_VERSION = 2`. Accept version 1 or 2 and report `version` otherwise. A version 1 state migrates silently (Default_Look on every member, `hunt: {}`, every other field equal). A version 2 state requires valid looks and reports the field path, such as `household.survivors[1].look.hairStyle`. A missing `hunt` is empty. Export is version 2 with looks, `hunt` and `settings.graphics`. Import restores an equal state. Delete-all clears everything
    - Add a shared test builder that adds a Default_Look and a version 1 fixture under `tests/fixtures/`. Adapt the unit and e2e tests that read the state version or build literal members, and list them in `docs/progress-log/lane-b.md`
    - _Requirements: 26.22, 34.9, 34.10, 34.11, 34.12, 34.13, 34.15, 27.9_

  - [ ]* 4.5 Write property test for the look migration
    - **Property 19: Look migration is valid, stable and preserving**
    - **Validates: Requirements 34.10, 29.26**

  - [ ]* 4.6 Write property test for export and import
    - **Property 20: Export/import round trip keeps looks and the graphics setting**
    - Generate states with looks, Hunt_Answers and every `settings.graphics` value
    - **Validates: Requirements 34.12, 48.6, 29.27, 55.1**

  - [ ] 4.7 Build the Title_Screen
    - Lane B, after task 4.17 (the Group 2 merge is in `lane-b`). Create `src/ui/components/title-screen.ts`. It is the first screen until the user leaves it in this browser session. It shows the House_View at night with lit windows (Simple SVG first, House_3D when the chunk is ready, with no shift), an h1 "Zombie-Ready" in real text, Wick floating with a gentle bob, the question text, the Unofficial_Notice and one large Start button first in the tab order with a 3:1 focus ring. Everything fits every Target_Viewport without scrolling. There is no motion under reduced motion, and the screen is announced in the polite live region and excluded from print
    - Set `performance.mark("title-interactive")` once the heading, text and enabled Start are rendered, then call `houseView.requestThree()` (task 3.11), so the Three_Chunk request starts only after the mark. Start works before the chunk is ready. With saved data it opens the Creator with the saved Household. The Title_Screen stays outside the nav, and returning to it keeps all data. Add its route to `src/ui/app.ts` as an addition
    - Add the shared `skipTitle` helper (an init script that marks the title as seen) to `tests/e2e/helpers.ts` (a Shared_File, additions only) and apply it once for the specs that assume the household form on load. List the adapted specs in `docs/progress-log/lane-b.md`
    - Run the Review_Pass on both renderers
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 7.12, 26.11, 26.23, 40.10, 47.9, 47.10_

  - [x] 4.8 Build the Character_Creator
    - Extend `src/ui/screens/household.ts` and add `src/ui/components/creator-card.ts` and `look-controls.ts`. Keep every id, accessible name and button order (`#new-name`, `#new-type`, `#new-pet-type`, `#nav-household`, `flag-{id}-{flag}`, `new-flag-{flag}`, Add, Edit, Remove, confirm-remove) and the at-least-one-survivor rule text. The screen shows the House_View at night with an open front door
    - Each member gets a Creator_Card with a "Customize look of {label}" opener. Look options are radio groups with visible text and a check mark: skin tone, hair style, hair color, outfit, accessory and mobility aid (none for infants), plus coat, pattern and collar for pets. Changes save to Storage. "Roll the dice for {label}" uses the Look_Roll, keeps focus and announces `describeLook`
    - The Trait_Cards for the four flags show an icon and plain text, "On" or "Off" with a check icon, and keep the same ids, coupling rules and refusal message. Looks change no flag or engine input
    - Add six outfit and six collar tokens in Lane B's block of `tokens.css` and their contrast pairs. Walk_In and exit take 600 ms or less, instant under reduced motion. Show "+N more" above 8 members. Announce household changes. Add Wick creator lines under `creator.*` (at least 3 lines of 1 to 120 characters, no advice). Controls are at least 44 by 44 px at 390 by 844, with no horizontal scroll or Inner_Scroll. Next still goes to the Threat_Screen; Lane C changes that one target in task 5.13
    - Run the Review_Pass at 1280 by 800, 1440 by 900 and 390 by 844: each Survivor_Type, each Pet type, a card open and closed, a wheelchair user
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11, 8.12, 22.2, 25.9, 25.10, 28.11, 34.3, 33.1, 33.2, 33.3, 33.4, 33.5, 33.6, 33.7, 33.8, 33.9, 33.10, 33.11, 33.12, 33.13, 33.14, 33.15, 33.16_

  - [ ] 4.9 Build the Creator_Preview for both renderers
    - On 3D, `src/ui/three/creator-preview.ts` (owned by Lane B) draws the member's model with the figure builder of task 3.12 on a small stage of rounded primitives, as a second viewport through the renderer's `addPass` (task 3.11), with `setViewport` and `setScissor` on the one renderer. It adds no shadow caster or extra lights beyond the budget. The Turntable_Turn makes at most one turn per 10 s, pauses after 8 s idle, stops when the card closes or the screen or document hides, and shows a still three-quarter pose under reduced motion. A look change renders within one frame and 100 ms, even while paused or reduced
    - Add the preview-visible and look-change inputs for the turntable to `src/sim/render-scheduler.ts` as additions (the named exception in `lanes.md`), keeping every existing transition and `tests/property/render-scheduler.test.ts` green
    - On Simple, the preview is the 2D SVG avatar (`aria-hidden="true"`). A renderer switch while a card is open keeps the look and the focus. Show the `describeLook` text next to the preview and update it on every change
    - Set the Scene_State `preview` field (task 3.5) only while a card is open, so the Scene_Mirror holds `data-preview`, `data-preview-renderer`, the `data-look-*` attributes and `data-turntable`
    - Run the Review_Pass on both renderers
    - _Requirements: 33.5, 33.17, 33.18, 33.19, 33.20, 33.21, 43.7, 43.10, 46.10, 46.11, 47.18, 50.11, 52.13, 53.8_

  - [ ]* 4.10 Write property test for the turntable
    - **Property 29: Turntable runs only under the allowed conditions**
    - **Validates: Requirements 46.10, 46.11, 55.10**

  - [ ] 4.11 Draw the Share_Card and the Cast_Strip from saved looks
    - Update `src/ui/components/share-card.ts` and the 2D avatar SVG (`src/ui/components/avatars.ts`, owned by Lane B after the Group 2 merge) to draw each member from its saved look, in 2D for both renderers, still with no names, places or logos. Adapt any Share_Card or avatar pixel or layout test for the saved look and list it in `docs/progress-log/lane-b.md`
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

  - [ ] 4.15 Lane B group-end check for Group 3 (required)
    - In `../zombie-ready-lane-b`: merge `main` into `lane-b`, resolving conflicts as task 2.14 states
    - Run `npm run build`, `npm test` and `$env:E2E_PORT=5174; npm run test:e2e` (all three projects) with 0 failed and 0 skipped tests
    - Write a `docs/progress-log/lane-b.md` entry: the date, "Group 3 complete", the test results, the adapted tests and every request to another Lane. Commit as `showtime task 4.15: Lane B group-end for Group 3`. Lane A merges exactly this commit
    - **No deploy** and no `npm run test:perf`
    - _Requirements: 28.12, 28.13, 28.14, 29.17, 58.7, 58.8, 58.12_

  - [x] 4.16 Lane B: merge `main` after Lane A's merge 3.41 (required)
    - Wait until `main` holds a commit whose message starts with `showtime task 3.41` (`git log main --oneline --grep "^showtime task 3.41"`). Until then, stop and report that Lane B is waiting
    - Needs task 2.14 done. Merge `main` into `lane-b`, resolving conflicts as task 2.14 states. Run `npm test` and `$env:E2E_PORT=5174; npm run test:e2e` with 0 failed and 0 skipped. Write a `docs/progress-log/lane-b.md` entry and commit as `showtime task 4.16: ...`
    - _Requirements: 28.12, 28.14, 58.5, 58.7_

  - [ ] 4.17 Lane B: merge `main` after the Group 2 merge gate 3.22 (required)
    - Wait until `main` holds a commit whose message starts with `showtime task 3.22`. Until then, stop and report that Lane B is waiting
    - Merge `main` into `lane-b`, resolving conflicts as task 2.14 states. From this merge on, Lane B owns `src/ui/components/avatars.ts`, `share-card.ts` and `share-layout.ts`. Run `npm test` and `$env:E2E_PORT=5174; npm run test:e2e` with 0 failed and 0 skipped. Write a `docs/progress-log/lane-b.md` entry and commit as `showtime task 4.17: ...`
    - _Requirements: 28.12, 28.14, 58.5, 58.7_

  - [x] 4.18 Lane B group-end check for the look model and AppState version 2 (required)
    - After tasks 3.9, 4.1, 4.4 and 3.14, before task 4.17. This group-end covers all four. Lane C's Supplies_Hunt needs the stored `hunt` field of task 4.4, and Lane A's task 3.22 waits for 3.9 and 3.14, so Lane A merges this commit in task 3.22
    - In `../zombie-ready-lane-b`: merge `main` into `lane-b`, resolving conflicts as task 2.14 states (Lane B resolves `night.ts` conflicts from Lane A's 3.11 stage mount in its own file). Run `npm run build`, `npm test` and `$env:E2E_PORT=5174; npm run test:e2e` (every project on the branch) with 0 failed and 0 skipped tests, except the rule 7 exception of `lanes.md`: a failure in a spec that task 3.17 adapts, caused only by a Requirement 26 change of 3.9, does not block and is listed for Lane A
    - Write a `docs/progress-log/lane-b.md` entry: the date, "Look model, AppState version 2, card fixes and Graphics_Setting complete", the test results, the adapted tests, the 3.17 failures for Lane A and every request to another Lane. Commit as `showtime task 4.18: Lane B group-end for the look model, 3.9 and 3.14`. Lane A merges exactly this commit
    - **No deploy** and no `npm run test:perf`
    - _Requirements: 28.12, 28.13, 28.14, 29.17, 58.7, 58.8, 58.12_

- [ ] 5. Delivery Group 4 (Lane C): Search_Spot_Map, Supplies_Hunt, Family_Meeting, Shopping_List and found items
  - [x] 5.1 Add the Search_Spot_Map data and loader
    - Lane C, first task. Create `src/data/search-spots.json` with exactly the 16 spots and items of Requirement 35.3, and `src/data/loaders/search-spots.loader.ts`. It fails loudly with a `CatalogValidationError` naming the map and the item or spot if an item has zero or several spots, a Meeting_Item has a spot, a spot is empty, a room is unknown, or a room lacks an always-applicable item
    - Add the pure lookups `spotOf`, `itemsOf`, `roomOf` and `applicableItemsOf` (through `itemApplies`). Load the map in `src/data/catalogs.ts`. Add spot names and "go and check" lines under `spot.*` in `en.json` with no advice or quantities
    - _Requirements: 35.1, 35.2, 35.3, 35.4, 35.5, 35.6, 35.7, 35.8, 35.9, 27.7, 27.8_

  - [ ]* 5.2 Write property and unit tests for the Search_Spot_Map
    - **Property 14: Search_Spot_Map is total and one-to-one over Physical_Items**
    - Add unit tests for each loader failure, checking the error names the map and the entry
    - **Validates: Requirements 35.4, 35.5, 29.21**

  - [x] 5.3 Add the hunt reducer, progress and Shopping_List
    - Create `src/sim/hunt.ts` with `applyHuntAnswer` (the same writes as the Quick_List's `setCount`, `setHas` and `setWaterGallons`: `found` writes the count or true, `missing` writes 0 or false, `unsure` writes nothing), `huntProgress` (rooms searched 0 to 8, items found), `needQuantity` (water from `waterNeedGallons`, flashlights and blankets 1 per Survivor, food 3 days) and `shoppingList` (exactly the applicable `missing` and `unsure` items, each once, grouped in Room_Map order, with the Need_Quantity for counted items). The `HuntAnswer` type lives here until Lane B's task 4.4 adds the stored `hunt` field; then `app-state.ts` imports it from here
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

  - [x] 5.7 Add Wick's house layout and the Practice_Inventory reducer
    - Create `src/sim/wicks-house.ts` with `wicksHouseLayout(seed, round, household)`: deterministic, exactly âŒŠ0.3 Ã— nâŒ‹ missing, every other item in one of the 16 spots with at most 4 per spot, counted amounts a whole number from 1 to the Need_Quantity, first round 1. Add `applyTake`, which changes the Practice_Inventory only
    - _Requirements: 38.1, 38.2, 38.3, 38.10_

  - [ ]* 5.8 Write property test for Wick's house isolation
    - **Property 17: Wick's house never touches real state**
    - **Validates: Requirements 38.10, 38.11, 29.24**

  - [ ]* 5.9 Write property test for the Wicks_House_Layout
    - **Property 18: Wicks_House_Layout is deterministic and within limits**
    - **Validates: Requirements 38.1, 38.2, 38.3, 29.25**

  - [ ] 5.10 Add the stage item props to the Scene_State
    - Lane C, after task 5.27 (Lane A's `src/sim/scene.ts` of task 3.5 is in `lane-c`). Create `src/sim/stage-items.ts` with `stageItemProps(household, inventory)`: the Applicable Physical_Items, held as Item_Props and not held as Missing_Outlines, each at its spot and room, at most 23
    - Add the one `stageItemProps` call to `buildSceneState` in `src/sim/scene.ts` (the named exception in `lanes.md`). The Scene_Mirror of task 3.5 already writes `data-item`, `data-spot` and `data-held`
    - Extend the Property 22 test generator (task 3.6) with households and inventories for the item clause, if that optional test exists
    - _Requirements: 41.1, 41.2, 41.3, 41.11, 50.5_

  - [ ]* 5.11 Write property test for the stage item props
    - **Property 23: Stage item props cover exactly the applicable physical items**
    - **Validates: Requirements 41.1, 41.2, 41.3, 41.11, 29.32**

  - [ ] 5.12 Persist Hunt_Answers and connect them to the Quick_List
    - Lane C, after task 6.5. In `src/ui/store.ts` (a Shared_File, additions only), save Hunt_Answers in the AppState `hunt` field of Lane B's task 4.4 through the existing debounced save path. A changed answer replaces the earlier one and its Inventory effect. A change on the Quick_List removes that item's Hunt_Answer. Storage failures use the existing `saveFailed` status
    - Task 4.4 reaches `lane-c` with the merge of task 5.28, because Lane A merges Lane B's task 4.18 in task 3.22. If `src/services/app-state.ts` in `lane-c` still has no `hunt` field, stop and report that Lane C waits for Lane B's task 4.18 to be merged
    - _Requirements: 37.7, 37.8_

  - [ ] 5.13 Add the hunt screen to the flow and the nav
    - Add `"hunt"` to `SCREEN_IDS` in `src/ui/context.ts` and `#nav-hunt` with the label `nav.hunt` "Supplies hunt" (additions). The nav order is household, hunt, threat, supplies, night, result, manual. Locks: `hunt` and `supplies` while there is no Survivor; `night` and `result` while there is no Survivor or no Threat; never `household`, `threat` or `manual`. Lane C owns `lockReason` in `src/ui/app.ts` (the named exception in `lanes.md`)
    - Flow: Creator Next goes to the hunt (change only the one `ctx.go("threat")` target in `src/ui/screens/household.ts`, the named exception), Shopping_List Next to the Threat_Screen, and Threat Next to the Quick_List review step. The hunt mode and step live in session memory, so a reload starts at the mode choice with the saved answers. Opening a step moves focus to its heading and announces it
    - Add the helpers `openQuickList`, `openCreatorCard`, `startHunt`, `openSpot`, `answerItem` and `finishHunt` to `tests/e2e/helpers.ts` (additions), keeping the `addSurvivor`, `addPet` and `chooseThreat` signatures. Adapt the tests that read the household Next button or expect the Quick_List to be locked without a Threat. Keep the Supplies-screen tests unchanged, since they use `#nav-supplies`. List the adapted tests in `docs/progress-log/lane-c.md`
    - _Requirements: 26.23, 26.24, 26.25, 28.10, 28.11, 40.1, 40.2, 40.3, 40.4, 40.5, 40.6, 40.7, 40.8, 40.9_

  - [ ] 5.14 Build the Supplies_Hunt screen and Real_House_Mode
    - Create `src/ui/components/hunt.ts` and `src/ui/screens/hunt.ts` with the House_View and the mode choice "Search my real house" and "Search Wick's house", each with short text. Picking a room button or canvas room pans the camera and lists its spots through the spot list of task 3.13, whose names give the room, spot, applicable count and answered count. Only applicable items and spots are shown
    - The spot card has Escape and Close, returns focus to the spot button, shows the "go and check" text and lists items with their catalog labels and source links. Each item has a radio group Found, Don't have, Not sure. Found on a counted item asks for the count with the Quick_List label and unit (gallons or liters through `unitToGallons`), validated by `checkCount` with a minimum of 1 and the existing error text. Show "You have N of M the scenario needs" when below need
    - Progress text "N of 8 rooms searched" and "M of K items found" as status text. Found chips fly into the Go_Bag_Bar in 600 ms or less. Don't have and Not sure stamp "On the shopping list" in 400 ms or less. Both are instant under reduced motion. Finish records unanswered items as Not sure and says so, then goes to the Family_Meeting
    - Add a "Quick list" button `hunt-quick-list`, Wick lines under `hunt.*` (intro, found, missing, finished: at least 3 each of 1 to 120 characters, no advice), announcements for the opened spot, each answer and each progress change, the lock text "gate.survivorRequired", and the Unofficial_Notice. At 390 by 844: Scene_Panel at least 160 px, card below, no horizontal scroll or Inner_Scroll, body text at least 16 px, controls at least 44 by 44 px
    - Run the Review_Pass at 1280 by 800, 1440 by 900 and 390 by 844 on both renderers: mode choice, a counted and a yes/no item, and each answer
    - _Requirements: 36.1, 36.2, 36.3, 36.4, 36.5, 36.6, 36.8, 36.9, 36.10, 36.11, 36.12, 36.13, 36.14, 36.15, 36.16, 36.17, 37.1, 37.2, 37.3, 37.4, 37.5, 37.6, 37.9, 37.10, 37.11, 37.15, 45.10, 53.2, 25.9, 25.10_

  - [ ] 5.15 Build Wicks_House_Mode
    - Opening a spot reveals its hidden items with "Take it" buttons, or "Nothing here". Taking an item adds a chip and writes the session-only Practice_Inventory, never Storage or export. The real Inventory, Plan and Hunt_Answers are untouched
    - Hunt_Clock: exactly 240 s, paused while hidden, announcing only its start and end, ending the game at 0. It is not shown while "no timer" is on or reduced motion is set, and then the game ends when every item is taken or on Finish. No other length is offered
    - Hunt_Result: "N of M items found", missing items grouped by room with source links, labeled as practice, not printed and not counted in real progress. "Play another round" uses round + 1. "Try it with your real house" switches mode, discards the Practice_Inventory and focuses the first room button. Add Wick lines with no advice
    - On the Result screen, show the "Try it with your real house" invitation when the Hunt_Answers are empty: build it in `src/ui/components/hunt-invite.ts` and add one mount line to `src/ui/screens/result.ts` (the named exception in `lanes.md`)
    - Run the Review_Pass at 1280 by 800, 1440 by 900 and 390 by 844: playing with and without the clock, and the Hunt_Result
    - _Requirements: 38.4, 38.5, 38.6, 38.7, 38.8, 38.9, 38.10, 38.11, 38.12, 38.13, 38.14, 38.15, 38.16, 38.17_

  - [ ] 5.16 Build the Family_Meeting
    - Show the kitchen in focus with the table Prop, avatars around it and Wick. Present one Meeting_Card per Applicable Meeting_Item with "Question N of M", Back, Next and skip without change. Wick asks in a Speech_Bubble, and the card shows the catalog label and source link. Reuse the Quick_List checkbox `item-{id}` writing the same field, the inputs `note-meetingPlace` and `note-outOfAreaContact` with their hints and max lengths, and the existing medical note on the three confirmations. Announce each card. Fit 390 by 844 with 44 px controls. After the last card, show the Shopping_List
    - Run the Review_Pass at 1280 by 800, 1440 by 900 and 390 by 844
    - _Requirements: 39.1, 39.2, 39.3, 39.4, 39.5, 39.6, 39.7, 39.8, 39.9_

  - [ ] 5.17 Build the Shopping_List
    - Render `shoppingList` grouped by room with h3 headings, each item with its label, "Not sure" where it applies, the Need_Quantity in the unit setting and a source link. Show "Nothing on your shopping list" when empty. Add a "Print the list" button, a Next button to the Threat_Screen, a link back to the hunt, no medical advice and the visible Unofficial_Notice
    - Print CSS (additions to `src/ui/styles/print.css`): black on white with a box before each item and no scene art, avatars, Wick, Go_Bag_Bar or buttons
    - Run the Review_Pass on screen and with print emulation
    - _Requirements: 37.12, 37.13, 37.14, 37.16, 37.17, 37.18, 37.19_

  - [ ] 5.18 Update the Quick_List
    - Keep the `supplies` screen with every control, id, validation, link, unit control, the Survival_Clock and `#start-night`. Add the line "Prefer to search room by room?" with a button to the hunt and a link back to it. It opens without a Threat, showing text in place of the Survival_Clock and keeping `#start-night` disabled. Change the `#nav-supplies` label to "Quick list" only where the adapted tests read it
    - Run the Review_Pass with and without a Threat
    - _Requirements: 39.10, 39.11, 39.12, 39.13, 40.9_

  - [ ] 5.19 Draw found items in the night and the hunt
    - Create `src/ui/svg/item-props.ts`: one rounded SVG drawing per Physical_Item, at most 8 elements per group and 200 in total, with a dashed, unfilled Missing_Outline variant. Create `src/ui/three/items3d.ts` (owned by Lane C): item groups of at most 8 meshes and dashed edge-line outlines within the draw budget. Use warm colors only on items that help the player. Nothing is animated, and the props sit behind the weather, lighting and Card_Panel
    - Mount them with one addition each in `src/ui/three/house3d.ts` and `src/ui/components/simple-stage.ts`, and add the Stage_Items_Status line "Here: {held}. Missing: {missing}." with whole-house counts to the stage status area of task 3.16 through one addition in `src/ui/screens/night.ts` (the named exceptions in `lanes.md`). It is visible text, not announced separately. Counted items appear once, with the count shown in text. Redraw at once on Inventory change. The Supplies_Hunt draws Found as an Item_Prop and Don't have as a Missing_Outline with the same code. The Flashlight_Moment, Go_Bag_Game and engine never read the props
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

  - [ ] 5.25 Lane C group-end check for Group 4 and the Timeline_Track (required)
    - In `../zombie-ready-lane-c`: merge `main` into `lane-c`, resolving conflicts as task 2.14 states (keep both sides' additions in Shared_Files, union of completed statuses)
    - Run `npm run build`, `npm test` and `$env:E2E_PORT=5175; npm run test:e2e` (all three projects) with 0 failed and 0 skipped tests
    - Write a `docs/progress-log/lane-c.md` entry: the date, "Group 4 screens and Timeline_Track complete", the test results, the adapted tests and every request to another Lane. Commit as `showtime task 5.25: Lane C group-end for Group 4`. Lane A merges exactly this commit
    - **No deploy** and no `npm run test:perf`
    - _Requirements: 28.12, 28.13, 28.14, 29.17, 58.7, 58.8, 58.12_

  - [x] 5.26 Lane C group-end check for the pure Group 4 modules and the timeline positions (required)
    - After tasks 5.1, 5.3, 5.7, 6.1 and the Checkpoint_Fixes 3.29 to 3.33 and 3.39. This group-end covers both; Lane A merges it in task 3.41. Lane C's next group-end, `showtime task 3.8-end:` after 5.10 and 3.8, is described in `lanes.md` and has no line of its own here; Lane A merges it in task 3.22. In `../zombie-ready-lane-c`: merge `main` into `lane-c`, resolving conflicts as task 2.14 states
    - Run `npm run build`, `npm test` and `$env:E2E_PORT=5175; npm run test:e2e` (every project on the branch) with 0 failed and 0 skipped tests
    - Write a `docs/progress-log/lane-c.md` entry: the date, "Group 4 pure modules and timeline positions complete", the test results and every request to another Lane. Commit as `showtime task 5.26: Lane C group-end for the pure modules`. Lane A merges exactly this commit
    - **No deploy** and no `npm run test:perf`
    - _Requirements: 28.12, 28.13, 28.14, 29.17, 58.4, 58.7, 58.8, 58.12_

  - [ ] 5.27 Lane C: merge `main` after Lane A's merge 3.41 (required)
    - Wait until `main` holds a commit whose message starts with `showtime task 3.41` (`git log main --oneline --grep "^showtime task 3.41"`). Until then, stop and report that Lane C is waiting
    - Merge `main` into `lane-c`, resolving conflicts as task 2.14 states. Run `npm test` and `$env:E2E_PORT=5175; npm run test:e2e` with 0 failed and 0 skipped. Write a `docs/progress-log/lane-c.md` entry and commit as `showtime task 5.27: ...`
    - _Requirements: 28.12, 28.14, 58.5, 58.7_

  - [ ] 5.28 Lane C: merge `main` after the Group 2 merge gate 3.22 (required)
    - Wait until `main` holds a commit whose message starts with `showtime task 3.22`. Until then, stop and report that Lane C is waiting
    - Merge `main` into `lane-c`, resolving conflicts as task 2.14 states. From this merge on, Lane C owns `src/ui/components/timeline-track.ts`. Run `npm test` and `$env:E2E_PORT=5175; npm run test:e2e` with 0 failed and 0 skipped. Write a `docs/progress-log/lane-c.md` entry and commit as `showtime task 5.28: ...`. The Timeline_Track and the Supplies_Hunt screens start after this task (Requirement 28.16)
    - _Requirements: 28.12, 28.14, 28.16, 58.4, 58.5, 58.7_

- [ ] 6. Delivery Group 5 (Lane C: Timeline_Track; Lane B: Finale)
  - [x] 6.1 Add the timeline positions, lanes and Dawn_Mix
    - Lane C, pure part. Create `src/sim/timeline.ts` with `hourPosition(hour)` (clamp(hour / 72) Ã— 100) and `assignLanes(markers, minGapPercent)`
    - Dawn_Mix: Lane A delivers `dawnMix(hour)` in `src/sim/lighting.ts` in task 3.5, because Lane A owns that file. This task does not add it; task 6.5 imports it after the Group 2 merge
    - _Requirements: 10.1, 10.12, 10.14, 27.1_

  - [ ]* 6.2 Write property test for timeline positions
    - **Property 4: Timeline position is monotonic and bounded**
    - **Validates: Requirements 10.14, 29.7**

  - [ ]* 6.3 Write property test for timeline lanes
    - **Property 5: Timeline lanes never overlap**
    - **Validates: Requirements 10.12**

  - [ ]* 6.4 Write property test for Dawn_Mix
    - **Property 7: Dawn_Mix is flat then rising, within range**
    - Lane A, after task 3.5
    - **Validates: Requirements 13.9, 29.10**

  - [ ] 6.5 Build the Timeline_Track
    - Lane C, after task 5.28. Replace the inside of `src/ui/components/timeline-track.ts` (extracted by Lane A in task 3.9) without changing its export or `night.ts`. It draws a 0 to 72 track with labels at 0, 24, 48 and 72, and a Progress_Marker (moon to sun by `dawnMix`) that moves by `transform` in 600 ms or less, at once under reduced motion. Event and Decision markers have different shapes and are at least 12 by 12 px, with lanes so they do not overlap
    - Presented cards are list items with hour, title and outcome (PASS, FAIL, Zombified, or Right, Wrong, No answer) plus an icon. Upcoming markers are `aria-hidden` and not list items. Mark the current card with `aria-current="step"` and a non-color marker, and show "Hour N of 72". The Fall_Hour reads "Zombified", the marker stops there and the later track shows as inactive with a pattern. Keep `data-event`, `data-outcome`, `data-decision` and `.timeline__text`. It sits in the Scene_Panel top area without pushing the Card_Panel out and without horizontal scroll. Strings go under `timeline.*`, styles in a new `src/ui/styles/timeline.css`
    - Run the Review_Pass at 1280 by 800, 1440 by 900, 390 by 844 and 320 px wide
    - _Requirements: 4.9, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 10.12, 10.13, 10.15, 10.16, 10.17_

  - [ ] 6.6 Build the Finale
    - Lane B, after task 4.15. Create `src/ui/components/finale.ts` and show it first in `src/ui/screens/result.ts` after the last card, a skip or a Replay. It is full-screen, with the headline, the hour or Dawn text and the star text in view at every Target_Viewport, on solid panels
    - Dawn_Finale: the sun rises over the House_View (through the Scene_State Dawn_Mix on 3D, a sunrise layer on Simple), avatars celebrate, and Star_Pops take 600 ms or less each, starting 400 ms or less apart. Show "N of 3 stars" with filled and empty stars that differ by shape
    - Zombie_Finale: a silly, harmless shuffle and a Fall_Hour Stamped_Label with a Stamp_Thunk, the encouraging text and "0 of 3 stars"
    - Under reduced motion, show the final picture at once. Keep `#result-headline` and `quick-thinking-gain`. Focus the headline and announce result, stars and hour as one message. "See the autopsy" moves focus and the view to the Autopsy, which is followed by the Badge_Shelf, Share_Card, Replay and Field_Manual link. Replay updates and announces the result. There are no flashes above 3 per second, and the Finale is excluded from print. Strings go under `finale.*`
    - Adapt the result-headline tests to wait for the Finale (Requirement 26.14) and list them in `docs/progress-log/lane-b.md`
    - Run the Review_Pass of the Dawn and Zombie finales on both renderers
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11, 9.12, 9.13, 9.14, 9.15, 9.16, 9.17, 13.10, 13.11, 26.14_

  - [ ]* 6.7 Write e2e tests for the Timeline_Track
    - The list items match the presented cards, marker positions increase with the hour, no two markers overlap at 320, 390 and 1280 px, and the Progress_Marker moves forward with each card
    - _Requirements: 30.9_

  - [ ]* 6.8 Write e2e tests for the Finale, with axe scans
    - For a Dawn night and a Zombified night, the headline and the star or hour text are in view at every Target_Viewport and the Autopsy follows below. axe scans of the Dawn_Finale, the Zombie_Finale and the Result screen
    - _Requirements: 22.8, 30.8_

  - [ ] 6.9 Lane B group-end check for the Finale of Group 5 (required)
    - Lane B's last task. The Timeline_Track half of Group 5 is checked by Lane C in task 5.25
    - In `../zombie-ready-lane-b`: merge `main` into `lane-b`, resolving conflicts as task 2.14 states. Run `npm run build`, `npm test` and `$env:E2E_PORT=5174; npm run test:e2e` (all three projects) with 0 failed and 0 skipped tests
    - Write a `docs/progress-log/lane-b.md` entry: the date, "Finale complete, Lane B finished", the test results, the adapted tests and every open request to another Lane. Commit as `showtime task 6.9: Lane B group-end for the Finale`. Lane A merges exactly this commit
    - **No deploy** and no `npm run test:perf`
    - _Requirements: 28.12, 28.13, 28.14, 29.17, 58.3, 58.7, 58.8, 58.12_

- [ ] 7. Delivery Group 6 (Lane A): weather, lighting, earthquake shake, motion polish, performance and reduced motion
  - [ ] 7.1 Complete the pure weather module and the shake rule
    - Lane A, after task 3.22. Extend `src/sim/weather.ts` with `weatherPlan(threat)` (the eight distinct, non-empty sets of the design), `waterLevel(hour)` (0 at hour 0, nondecreasing, at most 0.25), `particleCount(threat, renderer, width, quality, reduced)` (0 under reduced motion, 0 for Simple, otherwise within `particleBudget(renderer, width, quality)` of task 3.29) and `shouldShake(threat, card, reduced)` (earthquake only; on the first card and the Events the earthquake modifier changes; never on Decision, Flashlight or Go_Bag cards; never under reduced motion). Feed them into the Scene_State (`data-weather`, `data-water-level`, `data-particles`, `data-shake-count`)
    - _Requirements: 11.1, 11.10, 11.11, 11.18, 12.1, 12.5, 12.6, 12.7, 27.1_

  - [ ]* 7.2 Write property test for the Water_Level
    - **Property 6: Water_Level is bounded and never recedes**
    - **Validates: Requirements 11.10, 29.10**

  - [ ]* 7.3 Write property test for the Weather_Plan
    - **Property 8: Weather_Plan is total and distinguishing**
    - **Validates: Requirements 11.18, 29.11**

  - [ ]* 7.4 Write property test for the Particle count
    - **Property 9: Particle count stays within the renderer's budget**
    - **Validates: Requirements 11.11, 15.3, 44.10, 47.5, 29.11, 55.1**

  - [ ]* 7.5 Write unit tests for the Weather_Plan and the shake rule
    - Each threat maps to its effects. The Particle count stays within the budget of its renderer at both widths. The shake applies only to the earthquake, the first card and the modified Events
    - _Requirements: 29.11, 29.12_

  - [ ] 7.6 Complete the Lighting_State
    - Extend `src/sim/lighting.ts` with the full `lightingState(ctx)`: moonlight, ambient, sky and fog colors interpolated by Dawn_Mix between night and sunrise tokens, the state held at the Fall_Hour value when zombified, `lightningLevel` 0 under reduced motion, and warm colors only for the allowed elements. Keep the lights-out numbers of task 3.27 and the lightning gain of task 3.31 unchanged, with Properties 35 and 37 green. The Scene_State takes its lighting from it
    - _Requirements: 13.11, 44.1, 44.8, 44.9, 44.12, 44.13_

  - [ ]* 7.7 Write property test for the Lighting_State
    - **Property 30: Lighting_State follows the lights-out and dawn rules**
    - **Validates: Requirements 44.3, 44.4, 44.5, 44.8, 44.9, 44.12, 55.1**

  - [ ] 7.8 Add Simple still weather, the weather text, the Vignette and the sunrise layer
    - Create `src/ui/components/weather-layer.ts`: still SVG forms per threat on the Simple_Stage (bent trees, funnel, water at its level, smoky sky, frosted windows, dark far windows, cracks, blazing sun) with no Particles. All of it is `aria-hidden` and sits behind the Card_Panel and text. Add the visible text "Weather: â€¦" under `weather.*` in `en.json` for both renderers, a DOM Vignette over the Scene_Panel edges only, and a sunrise-layer opacity by Dawn_Mix on Simple in 600 ms or less, at once under reduced motion. Animation and resources stop when the Night_Stage hides. Add the sunrise and wildfire tokens in Lane A's block of `tokens.css` and the contrast pairs
    - Run the Review_Pass of every threat on Simple
    - _Requirements: 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.12, 11.13, 11.14, 11.15, 11.16, 11.17, 13.1, 13.10, 13.12, 13.13, 52.4, 52.5_

  - [ ] 7.9 Add instanced 3D weather with hurricane rain, the Particle_Budget and the Perf_Test weather cases
    - Complete `src/ui/three/weather3d.ts`: one `InstancedMesh` per Weather_Effect, animated only by instance matrices and material opacity, with the instance count from `particleCount` (within the Particle_Budget_3D of task 3.29, halved at `medium` and `low`) and the counts reported to `data-particles`. Start with hurricane rain and wind-bent trees
    - Before adding any other effect, extend `tests/perf/` with the weather cases: hurricane, flood, winter storm and wildfire at 1280 by 800 on 3D, hurricane at 390 by 844 on 3D and on Simple, unthrottled and at CPU throttle 4, in both GPU projects of task 3.40. Check them with `--list` only; task 7.18 runs and records them (Requirement 58.11)
    - Run the Review_Pass of the hurricane on 3D
    - _Requirements: 11.2, 11.11, 11.12, 15.3, 15.8, 28.6, 44.10, 47.5_

  - [ ] 7.10 Add the remaining 3D weather and the full 3D lighting
    - Add the tornado funnel and debris, flood water at `waterLevel`, wildfire smoky sky and embers, earthquake cracks and tilted Props, winter snow and frost, heat shimmer and blazing sun, and power-outage dark far windows, all from primitives with no models or textures
    - Complete `src/ui/three/lights.ts` from the Lighting_State: moonlight as the only shadow caster (the shadow map from `qualitySettings`: 2048Â² above 480 px and 1024Â² at or below at `high`), hemisphere light, up to 8 warm point lights off at "Lights out", the Flashlight_Beam and spotlight of task 3.27 in the focused room, distance fog, Dawn_Mix colors, and the whole-scene Lightning_Flash of task 3.31 for hurricane, tornado and flood
    - Under reduced motion: still forms, 0 instances, no sway, flicker or flash
    - Lane boundaries: Lane D's emissive kinds, Light_Pools, Ambient_Decor and Post_Pipeline live in `src/ui/three/art/**` and in its additions to `materials.ts`; drive them only through their exports (for example `setWarmLightsOn` at "Lights out"). Lane E's Wick lantern light and character materials live in `characters/**`. Do not edit those files; record needed changes as requests to Lane D or Lane E
    - Run the Review_Pass of every threat on 3D
    - _Requirements: 58.5, 58.6, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.14, 13.2, 13.3, 13.6, 13.7, 13.8, 44.2, 44.3, 44.4, 44.5, 44.6, 44.7, 44.8, 44.11, 44.12, 47.3, 47.4, 56.4_

  - [ ] 7.11 Add the earthquake Screen_Shake
    - On House_3D, add a camera position offset of 6 px or less on screen. On Simple, use a CSS `transform` of the scene layer only. Each shake takes 400 ms or less, once per card, by `shouldShake`, with no flash, no more than 3 oscillations per second, and the Card_Panel, Timeline_Track and controls still. Keep focus and announce nothing. Increment `data-shake-count`
    - Run the Review_Pass of an earthquake night on both renderers
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 45.12_

  - [ ] 7.12 Add the motion polish
    - Card_Flip in 500 ms or less (`transform` and `opacity`, same final layout). Stamp_Thunk in 400 ms or less with squash, stretch and settle. Wax_Drip as a round drop in 600 ms or less with "-N", then the new height and meter text. Wick bobs and reacts in 600 ms or less without looping. Avatar anticipation is 150 ms or less, and the whole reaction 600 ms or less, as DOM and SVG transforms and House_3D object transforms
    - Every effect starts within 100 ms of the card without delaying Next, focus or the announcement, and shows its final state at once under reduced motion. Keep `data-reaction` and `data-expression`. Edit only Lane A files; `avatars.ts` belongs to Lane B since the Group 2 merge, so avatar reaction timing there is a request in `docs/blockers.md` until task 7.18
    - On House_3D, the avatar and Wick reaction poses and their timing come from Lane E's `src/sim/animation.ts` and the Character_Rig in `characters/**`. Lane A only triggers them through the exported API and does not edit those files, `avatar3d.ts` or `wick3d.ts`; a timing gap there is a request to Lane E in `docs/progress-log.md` and the requests section of `lanes.md`
    - Run the Review_Pass of the card states at 1280 by 800, 1440 by 900 and 390 by 844
    - _Requirements: 58.5, 58.6, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 14.10, 14.11, 14.12_

  - [ ] 7.13 Harden performance
    - Audit the Lane A screens: only `transform` and `opacity` animate in the DOM (plus WebGL, 2D canvas and SVG transform attributes), at most 120 animated DOM and SVG elements, layout reads and style writes in separate phases, one rAF loop that stops when hidden, no layout-affecting animation, and the 8 s idle pause of ambient loops while weather Particles keep running. Findings on Lane B or Lane C screens go to `docs/blockers.md` for task 7.18
    - Check through the Scene_Mirror that draw calls stay at 150 or less and triangles at 150,000 or less for every threat at 1280 and 390 px at every Quality_Level. Merge geometry or lower counts where needed in Lane A files, and record the measured values and changes. When the excess comes from Lane D's art (`src/ui/three/art/**`, its denser props) or Lane E's characters and markers (`characters/**`, `player/**`), do not edit them: record the measured numbers as a request to that Lane in `docs/progress-log.md`, `docs/blockers.md` and the requests section of `lanes.md`. The art-pass spec counts the Post_Pipeline draws on top of the 150 scene draw calls; if a showtime budget test fails only for that reason, follow rule 11 of `lanes.md` (record it and ask the owner)
    - _Requirements: 58.5, 58.6, 15.1, 15.2, 15.3, 15.4, 15.5, 15.9, 15.10, 46.5, 46.8, 47.1, 47.2, 47.15, 47.18, 56.15_

  - [ ] 7.14 Finish reduced motion and flash safety
    - Under reduced motion, on every Lane A screen and both renderers: no shake, Particles, parallax, Camera_Pan, View_Drag, sway, Card_Flip, Stamp_Thunk, Wax_Drip, bob, flicker, flash or countdown. The camera stays still with instant cuts and `data-camera="still"`, and the scheduler renders only on change, so the Quality_Level stays `high`. A live preference change stops all animation within 1 s without a reload. No information is carried by motion alone, and no effect anywhere exceeds 3 flashes per second. Task 7.18 repeats this check on the merged Lane B and Lane C screens (Walk_In, Star_Pop, the Hunt_Clock)
    - _Requirements: 15.11, 16.1, 16.2, 16.3, 16.5, 16.6, 56.16_

  - [ ]* 7.15 Write e2e tests for weather, shake and the 3D budgets
    - Each threat's `data-weather`. `data-particles` within the budget at 1280 and 390 px. `data-shake-count` grows only at the Events of Requirement 12. The weather status text. In `chromium-3d`, draw calls, triangles and Particles stay within Requirement 47 for every threat at 1280 and 390 px
    - _Requirements: 30.10, 11.16, 55.4_

  - [ ]* 7.16 Write e2e tests for reduced motion on both renderers
    - The computed `animation-name` is `none` and `transition-duration` is 0 s for every animated element. No Particles, Screen_Shake or Camera_Pan. On 3D, `data-camera="still"` and a Frame_Counter flat over 2 s without a state change. A live preference change stops animation within 1 s
    - _Requirements: 16.4, 16.5, 30.11_

  - [ ]* 7.17 Write the final axe and network e2e checks
    - axe scans with Simple of each Night_Stage card state in each threat's weather. A full night, the hunt, the creator and the Finale make only own-origin static requests (plus the existing FEMA and NWS calls) in all three projects
    - _Requirements: 22.8, 23.7, 30.13, 30.14, 54.8_

  - [ ] 7.18 Lane A final gate and production redeploy (required)
    - Wait until Lane B's task 6.9 and Lane C's task 5.25 are committed on their branches. Until then, stop and report that Lane A is waiting
    - Follow the merge procedure of task 3.22 on the trial branch `merge-7.18`: the newest unmerged group-end commits of `lane-b` (6.9) and `lane-c` (5.25), and whatever is on `lane-d` and `lane-e` at this point (not waited for), each only up to its newest green commit if the gate fails because of it. Resolve conflicts, keep both sides' additions in Shared_Files, reconcile the one quality system, fold all four Lane_Logs and take the union of completed statuses. Every Delivery_Group of Lanes B and C is now in `main`, so Lane A may edit any file of Lanes B and C from here on. Lane E's files (`avatar3d.ts`, `wick3d.ts`, `characters/**`, `player/**`, `src/sim/navigation.ts`, `src/sim/animation.ts`) and Lane D's `src/ui/three/art/**` stay theirs: changes there remain requests in the requests section of `lanes.md`
    - Fix the open requests in `docs/blockers.md` that tasks 7.12 to 7.14 left for Lane B and Lane C screens, and repeat the 7.13 and 7.14 audits on the merged screens, including the Lane D art and the Lane E characters and Walk_Mode (findings there are requests to Lane D or Lane E)
    - Run `npm run build`, `npm test` and `$env:E2E_PORT=5173; npm run test:e2e` with every Playwright project on the trial branch (today `chromium`, `chromium-3d`, `webkit-3d`), 0 failed and 0 skipped, then fast-forward `main` to it
    - Then run `npm run test:perf` alone on the machine, on mains power. First check that no test suite or dev server of Lanes B, C, D or E is running: no listener on ports 5174 to 5177 (`Get-NetTCPConnection -State Listen -LocalPort 5174,5175,5176,5177 -ErrorAction SilentlyContinue` returns nothing) and no Playwright or Vitest process started from another worktree. If one is running, stop and report that Lane A is waiting for the machine to be free. Run `npm run test:perf` with both GPU projects of task 3.40 (one project at a time with the Windows graphics preference where the flags do not select the GPU). Record in `docs/progress-log.md` every weather case, viewport, renderer, throttle rate and GPU, the peak animated elements, the draw calls and triangles, the Quality_Level at the end of each case, both Renderer_Strings of each GPU run and the Windows power mode. If the Radeon 780M misses 20 ms or 40 ms, apply the simplification order of Requirement 15.19 one step at a time, re-running after each and logging each step. A failure left after the reductions goes to `docs/blockers.md` and does not block
    - Record the Three_Chunk gzip size. Redeploy with `netlify deploy --prod --build` to `zombie-ready-72h` and verify HTTP 200 on the Live_Site URL
    - Add a `docs/progress-log.md` entry with the date, the deploy URL, the merged commit of each of the four lanes and what shipped. Confirm the README and `docs/assets.md` list every new asset and library. Add no Service_Worker. When one exists (main spec Phase 2), it must precache every static asset of this spec, including the Three_Chunk. Commit as `showtime task 7.18: ...`, then run `git push origin main`
    - _Requirements: 15.14, 15.15, 15.16, 15.17, 15.18, 15.19, 23.8, 23.10, 28.3, 28.7, 28.8, 28.9, 28.12, 29.17, 47.17, 58.9, 58.10, 58.11, 58.13, 58.16, 58.17_

  - [ ] 7.19 Lane A merge during Group 6, with production redeploy (required)
    - After task 7.11. Follow the merge procedure of task 3.22 on the trial branch `merge-7.19`: the newest unmerged group-end commits of `lane-b` and `lane-c` (expected: Lane B's 4.15; a lane with no new group-end is not merged and is not waited for), and the current tip of `lane-d` and `lane-e`, each only up to its newest green commit if the gate fails because of it. Resolve conflicts, keep both sides' additions in Shared_Files, reconcile the one quality system, fold all four Lane_Logs and take the union of completed statuses
    - Run `npm run build`, `npm test` and `$env:E2E_PORT=5173; npm run test:e2e` with every Playwright project on the trial branch, 0 failed and 0 skipped, then fast-forward `main` to it. No `npm run test:perf`
    - Record the Three_Chunk gzip size. Redeploy with `netlify deploy --prod --build` and verify HTTP 200, so the Title_Screen and the Character_Creator reach the Live_Site before the final gate
    - Add a `docs/progress-log.md` entry with the date, the deploy URL, the merged commit of each of the four lanes and what shipped. Commit as `showtime task 7.19: ...`, then run `git push origin main`
    - _Requirements: 28.3, 28.7, 28.12, 29.17, 47.17, 58.9, 58.13, 58.16, 58.17_

## Notes

- **Optional tasks are skipped.** Every task marked with `*` is skipped from the Checkpoint on and is not run by any Lane (Requirements 28.15, 58.15). They stay in the list and in the dependency graph only to show what was left out. The required test tasks carry "(required)" in their titles.
- **Lanes.** `.kiro/specs/showtime/lanes.md` lists, for each Lane, its ordered task ids, its files and its waits. Lane A runs in this folder on `main`, Lane B in `../zombie-ready-lane-b` on `lane-b`, Lane C in `../zombie-ready-lane-c` on `lane-c`. Lanes D (`../zombie-ready-lane-d`, `lane-d`, art-pass spec) and E (`../zombie-ready-lane-e`, `lane-e`, third-person spec) keep their own task lists in their own spec folders; their ids are not in this file or its graph. Lane E's showtime tasks 3.12, 3.13 and 3.16 are the exception. Each Lane updates task statuses only in its own worktree's `tasks.md` and `tasks.meta.json`. On every merge, conflicts in those two files are resolved by the union of completed statuses.
- **Moved Group 2 tasks (owner decision of 2026-12-03, to shorten Lane A's critical path).** Lane B runs 3.9 (after 2.14) and 3.14 (after Lane A's 3.7); Lane C runs 3.8 (after 3.7); Lane E runs 3.12, 3.13 and 3.16 (after Lane A's 3.11). Each holds the files of its tasks until the merge in 3.22, as `lanes.md` lists. Lane A runs 3.17 on the trial branch `merge-3.22` after merging Lanes B and C. The task lines keep their ids and their place under Group 2.
- **Group ends and merges.** Lanes B and C end each of their groups with a group-end task (2.14, 4.18, 4.15 and 6.9 for Lane B; 5.26, `3.8-end` and 5.25 for Lane C; 2.14 and 5.26 also cover the moved Checkpoint_Fixes 3.34 to 3.38 and 3.29 to 3.33 and 3.39; 4.18 also covers 3.9 and 3.14; `3.8-end` covers 5.10 and 3.8 and is described only in `lanes.md`) that merges `main`, runs `npm run build`, `npm test` and `npm run test:e2e` on the Lane's port and writes the Lane_Log, with no deploy. Lane A merges only those group-end commits of Lanes B and C, plus the current tips of `lane-d` and `lane-e` (each only up to its newest green commit if it breaks the gate; at 3.22 `lane-e` must include `showtime task 3.16:`), in tasks 3.41, 3.22, 7.19 and 7.18, on a trial branch. Only Lane A deploys, after the full gate, and then runs `git push origin main`.
- **E2E scope of the gates.** At 3.41 and 3.22 the gate runs `chromium` and `chromium-3d` in full and `webkit-3d` only on its `@webkit-smoke` subset. At 7.19 and 7.18 every Playwright project runs in full (`lanes.md` rule 9).
- **preview-local (reference only).** The local branch `preview-local` (worktree `../zombie-ready-preview`) merges `main` at `227bf41` with `lane-b` to `lane-f`; at 3.41 Lane A may read its merge commits as a guide to the `house3d.ts`, `lights.ts`, `scene-graph.ts` and `three-scene.test.ts` conflicts, and never merges it.
- **Waits.** A task that waits checks `main` (or the lane branch) for the commit message `showtime task <id>:`. When it is not there, the Lane stops and reports that it is waiting. All worktrees share one repository, so every branch is visible from every folder.
- **Dependency graph.** The waves below predate the move of 3.8, 3.9, 3.12, 3.13, 3.14, 3.16 and 3.17. Where they disagree with `lanes.md`, the order and waits in `lanes.md` govern.
- **Task 1.16 was a hard stop**, now passed: the owner kept the 3D_Track.
- Property tests cover the Properties of the design, each with at least 100 generated cases (the project convention is `numRuns: 300`), tagged `// Feature: showtime, Property {n}: {text}`. The required ones are Properties 11, 12 and 13 (Lane B) and 33 to 39 (Checkpoint_Fixes: 33, 38 and 39 on Lane B, 34 and 37 on Lane C, the rest on Lane A).
- `npm run test:perf` is never part of the 0-failed gate and runs only in task 7.18, with no suite or dev server of Lanes B to E running. Its failures after reductions go to `docs/blockers.md`.
- Same-wave tasks of different Lanes run in separate worktrees, so two Lanes may add to the same Shared_File in one wave; Lane A merges both additions. Within one Lane, each wave holds at most one implementation task.

## Task Dependency Graph

Each wave lists tasks of Lanes A, B and C (Lanes D and E schedule their own specs). Read one Lane by keeping only its ids from `lanes.md`. Optional `*` tasks appear in the graph but are skipped.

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
    { "id": 9, "tasks": ["3.23"] },
    { "id": 10, "tasks": ["3.24"] },
    { "id": 11, "tasks": ["3.25", "2.1", "5.1"] },
    { "id": 12, "tasks": ["3.26", "3.27", "2.2", "5.2", "5.3"] },
    { "id": 13, "tasks": ["3.28", "3.29", "2.3", "5.4", "5.5", "5.6", "5.7"] },
    { "id": 14, "tasks": ["3.30", "3.31", "2.4", "5.8", "5.9", "6.1"] },
    { "id": 15, "tasks": ["3.32", "3.33", "2.5", "6.2", "6.3"] },
    { "id": 16, "tasks": ["3.34", "2.6", "2.7", "2.8", "2.9", "2.10", "2.11", "2.12", "5.26"] },
    { "id": 17, "tasks": ["3.35", "3.36", "3.37", "3.38", "2.13"] },
    { "id": 18, "tasks": ["3.39", "2.14"] },
    { "id": 19, "tasks": ["3.1"] },
    { "id": 20, "tasks": ["3.2", "3.3", "3.4"] },
    { "id": 21, "tasks": ["3.5"] },
    { "id": 22, "tasks": ["3.6", "6.4"] },
    { "id": 23, "tasks": ["3.41"] },
    { "id": 24, "tasks": ["3.7", "4.16", "5.27"] },
    { "id": 25, "tasks": ["3.8", "4.1", "5.10"] },
    { "id": 26, "tasks": ["3.9", "4.2", "4.3", "4.4", "5.11"] },
    { "id": 27, "tasks": ["3.10", "3.11", "4.5", "4.6"] },
    { "id": 28, "tasks": ["3.12", "4.18"] },
    { "id": 29, "tasks": ["3.13"] },
    { "id": 30, "tasks": ["3.14"] },
    { "id": 31, "tasks": ["3.15", "3.16"] },
    { "id": 32, "tasks": ["3.17"] },
    { "id": 33, "tasks": ["3.18", "3.19", "3.20"] },
    { "id": 34, "tasks": ["3.21", "3.40"] },
    { "id": 35, "tasks": ["3.22"] },
    { "id": 36, "tasks": ["7.1", "4.17", "5.28"] },
    { "id": 37, "tasks": ["7.2", "7.3", "7.4", "7.5", "7.6", "4.7", "6.5"] },
    { "id": 38, "tasks": ["7.7", "7.8", "4.8", "6.7", "5.12"] },
    { "id": 39, "tasks": ["7.9", "4.9", "5.13"] },
    { "id": 40, "tasks": ["7.10", "4.10", "4.11", "5.14"] },
    { "id": 41, "tasks": ["7.11", "4.12", "4.13", "4.14", "5.15"] },
    { "id": 42, "tasks": ["4.15", "5.16"] },
    { "id": 43, "tasks": ["7.19", "5.17"] },
    { "id": 44, "tasks": ["7.12", "6.6", "5.18"] },
    { "id": 45, "tasks": ["7.13", "6.8", "5.19"] },
    { "id": 46, "tasks": ["7.14", "6.9", "5.20", "5.21", "5.22", "5.23", "5.24"] },
    { "id": 47, "tasks": ["7.15", "7.16", "7.17", "5.25"] },
    { "id": 48, "tasks": ["7.18"] }
  ]
}
```
