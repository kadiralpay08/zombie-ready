# Lane D progress log: the art pass

Spec: `.kiro/specs/art-pass/`. Branch `lane-d`, worktree `C:\Users\Kadir Alpay\zombie-ready-lane-d`, E2E_PORT 5176.

## Setup (2026-12-03)

- `git merge main`: already up to date at `2df34b7`.
- `playwright.config.ts` did not read `E2E_PORT`, and main did not either, so the first commit adds it (baseURL and webServer, default 5173).
- Baseline of the 3D_Proof before the art pass: 87 draw calls and 58,804 triangles in the browser (kitchen focus, RTX 4060). Node upper bound (every visible mesh once plus every shadow caster again): 104 draw calls / 69,524 triangles with the kitchen in focus, 135 / 82,680 with no Cutaway.
- Spec written and committed: 14 requirements, 30 tasks. It names the showtime rules it changes (42.9 post-processing, 47.1 draw calls, 44.13 warm colors).

## Task 1.1: art Design_Tokens

- Added 43 `--art-*` color tokens to `src/ui/styles/tokens.css` (one new block after the room tokens, nothing reordered) and listed them in `src/ui/three/art/art-tokens.ts`.
- No text sits on any of them, so no contrast-test row is needed (same rule as the showtime `--scene-*` tokens).
- Tests: `tests/unit/ui/art-tokens.test.ts` (new), `tokens.test.ts`, `three-palette.test.ts`: pass.

## Task 1.2: kit and materials

- `primitives.ts` (wiring only, defaults unchanged): sphere `rings` and capsule `segments` options, part `shade`, `PartSet.setShade(fn)` for Baked_AO, a `decor` slot (vertex colors, never casts a shadow), vertex colors for `bulb` parts, `BuildOptions.outlineInto` and `absorbOutlines` so a Prop's outline can join its room's outline mesh.
- `materials.ts`: kinds `bulb`, `ember`, `pool`, `soft`, `halo`, `cloud`; `setWarmLightsOn` now also dims bulbs, darkens embers and hides Light_Pools (only materials already made are touched; later ones start in the current state); `setEmberLevel` for the candle flicker.
- `art/soft.ts`: soft discs (flat cylinder caps with five alpha rings) merged into one mesh per kind.
- `art/art-constants.ts`: art constants (frame budget 250, glow strengths, low-poly detail).
- Tests: `tests/unit/ui/art-kit.test.ts` (new, 8 tests) and every `tests/unit/ui` test: pass. `tsc --noEmit`: clean.

## Task 1.3: Baked_AO, footprints and art helpers

- `art/ao.ts`: `aoFactor(point, room, footprints, { walls })` with floor, back wall, side wall, corner, ceiling and footprint contact terms; a term is skipped on its own surface; clamped to [0.55, 1].
- `art/footprints.ts`: the floor rectangle of every showtime Prop, `familyClearZone(room)` and `rectsOverlap`.
- `art/art-math.ts`: `seededRandom`, `scatter`, `sagPoints`, `flicker` (0.8 to 1, smooth), `cloudOffset`, `batPose`.
- Tests: `tests/unit/ui/art-math.test.ts` (13 tests), `tests/property/art-ao.test.ts` (Properties 1 to 3, 300 runs each): pass.

## Task 1.4: Adaptive_Quality

- `art/quality.ts`: `QualityLevel` (`high`, `medium`, `low`), `isSoftwareGpu`, `initialQuality` (low on SwiftShader/llvmpipe/Basic Render, medium at 480 px or less, else high), `observeFrame` (45-interval window, steps down when more than 11 exceed 20 ms, ignores intervals over 250 ms, never rises), `QUALITY_SETTINGS`.
- Tests: `tests/unit/ui/art-quality.test.ts` (5), `tests/property/art-quality.test.ts` (Properties 4 and 5): pass.

## Task 1.5: Hero_Camera

- `art/hero-camera.ts`: `heroCameraAt(timeMs, aspect, reduced)` (orbit, one turn in 120 s, crane between 13 and 19 degrees; still frame at yaw 32, pitch 14 under reduced motion), `heroDistance(aspect)` (fits the plot box at every yaw: 39.5 at aspect 1.6, 47.4 at 1, 90.4 at 0.5), `fitDistance`, `cameraBasis`, `PLOT_BOX`, `HERO_TARGET`.
- Tests: `tests/unit/ui/art-hero-camera.test.ts` (4), `tests/property/art-hero-camera.test.ts` (Properties 6 and 7): pass.

## Task 1.6: Prop outlines merged, budget test

- `scene-graph.ts` (wiring): each room builds its Props first with `outlineInto` the room structure (or the left partition for the coat hooks), so a Prop group keeps its body mesh and name but no outline mesh of its own.
- Node upper bound after the change (rain off): 116 draw calls / 82,680 triangles with no Cutaway (was 135), 89 / 69,524 with the kitchen in focus (was 104). 19 draw calls saved for the art.
- New `tests/unit/ui/art-scene.test.ts`: Props unchanged, worst-case budgets for no Cutaway and every room focus with rain on, light limits, materials. `three-scene.test.ts` still passes.

## Task 1.7: dev-only Art_Gallery

- `src/ui/gallery-entry.ts` (main chunk, no three): shell, Unofficial_Notice, WebGL2 probe, fallback text, dynamic import of `src/ui/three/art/gallery.ts`. `src/ui/styles/gallery.css` is imported only by the entry, so production has none of it.
- `app.ts`: one guarded branch, `import.meta.env.DEV && ?gallery=art`. Vite replaces `import.meta.env.DEV` with `false` in production, so the branch and the gallery chunk drop out.
- `house3d.ts` (additions): `House3DView` (`room`, `hero`, `exterior`), `view` option, `view` getter, `setView()`, `view` in the counters; the hero view follows `heroCameraAt` as an Ambient_Loop and pushes the fog behind the house; the exterior view is the fixed `EXTERIOR_VIEW`; both lift no room. Ambient_Loop reasons (rain, hero, later decor) are counted so the scheduler hears one on and one off.
- Gallery controls: eight room close-ups, Exterior, Title shot, Lights out/on; mirror `data-renderer`, `data-room`, `data-view`, `data-lights`, `data-motion`, counters, room and Prop children. Quality and ambient buttons come with tasks 4.4 and 5.1. URL options `room=` and `view=` for screenshots.
- Token added: `--gallery-control-min-height` (44 px controls). Strings: `gallery.*` in `en.json`.
- Review: first gallery screenshots taken (`g0-*`); they show the baseline art, which the next groups replace.

## Task 1.8: Group 1 gate (2026-12-03)

- `npm run build`: pass (Three_Chunk `proof-*.js` 149.95 kB gzip; the main entry has no three.js; no gallery chunk or gallery code in `dist`).
- `npm test`: 81 files, 821 tests, pass. `npm run test:e2e` with E2E_PORT 5176 and 2 workers: 126 passed, 0 failed, 0 skipped (7.5 min), before the merge; after the merge the `chromium-3d` project passed again (7 tests) with main's `readE2EPort` config.
- `git merge main`: one conflict in `playwright.config.ts`; kept main's `readE2EPort` version as `lanes.md` rule 2 says.
- Choice after the merge: `lanes.md` rule 10 makes Lane A's Quality_Controller the only frame-measuring code. `art/quality.ts` lost its frame-sampling controller and now holds only the showtime level type, `defaultQuality(rendererString)` and `postSettings(level, width)`. Requirement 9, the design and task 1.4 were rewritten to match; Properties 4 and 5 now check that lower levels never cost more and that `low`/`simple` run no post-processing.
- Rule 12: lanes B to E never run `npm run test:perf`, so Requirement 12.5 now uses a temporary headed frame-time check of the Art_Gallery.
