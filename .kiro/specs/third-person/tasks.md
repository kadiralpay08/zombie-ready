# Implementation Plan: Third-person

## Overview

The tasks use TypeScript (strict mode, Vite, Vitest, fast-check, Playwright) and three.js `0.187.0`. They are done by lane E of the parallel build, in the worktree on branch `lane-e`, with E2E_PORT 5177. Each task ends with a commit whose message starts with `lane-e:` and an entry in `docs/progress-log/lane-e.md`.

Rules that apply to every task:

- **Keep existing tests green.** `npm run build`, `npm test` and `npm run test:e2e` stay green; no existing test changes.
- **Stable exports.** `buildSurvivor`, `SurvivorFigure`, `buildWick` and `WickFigure` keep their signatures and fields. New behavior comes through new exports.
- **Shared files are additive only**: `src/i18n/en.json`, `src/ui/styles/tokens.css`, `src/ui/app.ts`, `src/ui/three/house3d.ts`, `src/ui/three/scene-graph.ts`.
- **Pure logic** goes in `src/sim/navigation.ts` and `src/sim/animation.ts`; three.js only under `src/ui/three/`.
- **Tokens only** for colors; character and walk numbers live in the two constants modules named in the requirements.
- **Review_Pass** for every visual task: screenshots at 1280 by 800 and 390 by 844 in `.playwright-mcp/lane-e/`, at most two refinement passes, result in the lane log.

## Tasks

- [ ] 1. Pure logic: animation and navigation
  - [ ] 1.1 Write the Pose_Function and timing helpers
    - Create `src/sim/animation.ts` with `poseAt`, `reactionCurve`, `heldPose`, `blinkAt`, `glanceAt`, `damp`, `walkPhaseOf` and the `Pose`, `PoseInput`, `MouthShape` and `ReactionId` types of the design
    - _Requirements: 1.2, 1.3, 1.4, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_
  - [ ] 1.2 Write unit and property tests for the Pose_Function
    - `tests/unit/sim/animation.test.ts`: mouth shape per reaction, held poses, the zombie shuffle, the wheelchair push
    - `tests/property/animation.test.ts`: Properties 4, 5, 6 and 7, 100 or more cases each
    - _Requirements: 6.4, 6.5, 6.6, 1.3, 9.1, 13.4_
  - [ ] 1.3 Build the Nav_Grid with doorways, obstacles and Portals
    - Create `src/sim/navigation.ts`: `CELL_SIZE`, `PLAYER_RADIUS`, the obstacle rectangles, the doorway passages, the three Portals, `buildNavGrid`, `NAV_GRID`, `isWalkable`, `roomAt`, `levelOfRoom`, `floorY`, `portalAt`, `nearestWalkable`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.7_
  - [ ] 1.4 Add path finding, the Walker step, Near_Spot and spot anchors
    - `findPath` (A* with 8 neighbours, no corner cutting, line-of-sight smoothing), `stepWalker` (keys, path following, reduced-motion step, wall sliding, heading), `nearSpot`, `SPOT_ANCHORS` for the 16 Search_Spot ids and `spotPosition`
    - _Requirements: 7.5, 7.6, 8.1, 8.2, 8.3, 8.4, 8.5, 11.2, 11.5_
  - [ ] 1.5 Write unit and property tests for navigation
    - `tests/unit/sim/navigation.test.ts`: doorways open, walls closed, furniture blocked, Portals on their Levels, room lookup at doorways, the 0.5 step, anchors walkable
    - `tests/property/navigation.test.ts`: Properties 1, 2 and 3, 100 or more cases each
    - _Requirements: 7.2 to 7.7, 13.4_
  - [ ] 1.6 Open the bedroom and bathroom doorway in the house model
    - Additive edit to `src/ui/three/scene-graph.ts`: add `bathroom` to the doorway partitions, so the model matches the Nav_Grid
    - _Requirements: 7.3_
  - [ ] 1.7 Group gate: merge main, run build, unit and property tests, commit

- [ ] 2. Characters
  - [ ] 2.1 Add the character tokens and constants
    - Additive tokens in `tokens.css` (pants, shoes, pattern contrasts, mouth, ghost aura); `src/ui/three/characters/constants.ts` with sizes, proportions per Survivor_Type and face offsets; `CHARACTER_TOKENS` list
    - _Requirements: 2.2, 2.4_
  - [ ] 2.2 Build the Character_Rig and the face
    - `characters/rig.ts` (`CharacterRig`, rest transforms, `apply(pose, extras)`), `characters/face.ts` (eyes, brows, half-sphere mouth for the four Mouth_Shapes, the silly round eyes)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 6.1_
  - [ ] 2.3 Rebuild the Survivor with hair, clothing, accessories and body types
    - `characters/survivor.ts`: `buildCharacter(look, kit, { name, type })`, 8 distinct hair shapes, sleeves with cuffs, collar, trousers, shoes, accessories on the head group, Survivor_Type proportions; `avatar3d.ts` re-exports and keeps `buildSurvivor`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
  - [ ] 2.4 Rebuild the mobility aids
    - Wheelchair frame with backrest, push handles, armrests, footrests and casters; a wheel group with hand rims and spokes that turns; the cane in the right hand
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [ ] 2.5 Build the pets
    - `characters/pet.ts`: `buildPet(type, look, kit, name)` for dog, cat and other, with the six coat patterns, the collar and tag, a tail group and leg groups; exported from `avatar3d.ts`
    - _Requirements: 4.1, 4.2, 4.3_
  - [ ] 2.6 Rebuild Wick as a glowing translucent ghost
    - `characters/ghost.ts`: `buildGhost` with the translucent body, aura, hem, face, arms, lantern and light; `wick3d.ts` keeps `buildWick`
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [ ] 2.7 Write the character tests
    - `tests/unit/ui/three-characters.test.ts`: mesh limits for every combination, distinct hair silhouettes, wheel group only for the wheelchair, pet patterns distinct, Wick limits and translucency, the rig applies poses by transforms, the character tokens exist, the scene budget still holds
    - _Requirements: 2.1, 2.5, 3.1, 4.2, 4.3, 5.2, 13.4, 14.3_
  - [ ] 2.8 Group gate: merge main, run build, unit and e2e tests, commit

- [ ] 3. Walk_Mode
  - [ ] 3.1 Add the Walk_Host interface and the house3d hook
    - `player/walk-host.ts`; additive `walkHost()` in `house3d.ts` with the tick, `running`, `claimCamera`, the focus handler and `onDispose`
    - _Requirements: 9.5, 14.2_
  - [ ] 3.2 Add the walk constants, strings and styles
    - `player/constants.ts`; `walk.*` strings in `en.json`; `--motion-walk-fade` and walk tokens in `tokens.css`; `src/ui/styles/walk.css` imported from `index.css`
    - _Requirements: 10.2, 12.2, 12.4_
  - [ ] 3.3 Build the Walk_Surface, the hint and the Floor_Fade
    - `player/walk-surface.ts`: the focusable `role="application"` surface, held keys, search keys, pointer taps, the visible hint, the focus ring and the fade layer
    - _Requirements: 8.1, 10.2, 10.3, 12.1, 12.2, 12.5_
  - [ ] 3.4 Build the Follow_Camera
    - `player/follow-camera.ts`: damped follow at the walk angle, distance by aspect, level snap, per-room cut under reduced motion
    - _Requirements: 9.1, 9.2, 9.4_
  - [ ] 3.5 Build the spot and Portal_Pad markers
    - `player/markers.ts`: four instanced meshes, near glow, per-Level visibility, the orb bob
    - _Requirements: 10.4, 11.1, 14.3_
  - [ ] 3.6 Write `createWalkMode`
    - `player/walk-mode.ts`: the API of the design, Walker loop, poses on the Player and Wick, Wick follow, cutaway, flashlight aim, Portal transitions, Near_Spot, search by key and tap, click-to-walk with picking, idle pause after 8 s, `goToRoom`, `react`, dispose
    - _Requirements: 8.2, 8.3, 8.4, 8.5, 9.3, 9.5, 10.1, 10.5, 11.3, 11.4, 11.6, 6.7, 13.1, 14.2_
  - [ ] 3.7 Write the Scene_Mirror attributes and the announcements
    - `data-walk`, `data-player-room`, `data-player-level`, `data-player-x`, `data-player-z`, `data-near-spot`; one polite announcement per room change and per new Near_Spot
    - _Requirements: 12.3, 13.2_
  - [ ] 3.8 Group gate: merge main, run build, unit and e2e tests, commit

- [ ] 4. Playground, end-to-end tests and review
  - [ ] 4.1 Build the Walk_Playground
    - `src/ui/playground-entry.ts` and `player/playground.ts`; the DEV-only branch in `app.ts`; demo spots with DOM buttons, reaction buttons, status text, live region and Scene_Mirror
    - _Requirements: 14.1, 11.6_
  - [ ] 4.2 Write the walk end-to-end tests
    - `tests/e2e/3d/walk.spec.ts` in the chromium-3d project, as the design's testing strategy lists
    - _Requirements: 13.3, 12.1, 12.3_
  - [ ] 4.3 Check that the production build has no playground code
    - Build, then search `dist/assets` for the playground marker string; record the Three_Chunk gzip size
    - _Requirements: 14.1, 14.4_
  - [ ] 4.4 Review_Pass of the characters
    - Close-up screenshots of every Survivor_Type, hair style, accessory, mobility aid, pet and Wick at 1280 and 390, up to two refinement passes
    - _Requirements: 1.1 to 5.4_
  - [ ] 4.5 Review_Pass of Walk_Mode
    - Screenshots walking, near a spot, on the stairs, upper floor, basement, yard and under reduced motion at 1280 and 390, up to two refinement passes
    - _Requirements: 8.1 to 12.5_
  - [ ] 4.6 Measure the walk budgets
    - Read draw calls, triangles and frames from the Scene_Mirror in the playground at 1280 and 390, record them, and simplify if a limit is exceeded
    - _Requirements: 14.2, 14.3_
  - [ ] 4.7 Final gate: merge main, run `npm run build`, `npm test` and `npm run test:e2e` with `--workers=2`, fix failures, update the lane log, commit
