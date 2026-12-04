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

## Tasks 2.1 to 2.4: floors, walls and Clutter (one commit, built together)

- New `art/decor-kit.ts` (the `Decor` writer with low-poly shape helpers; it records the floor footprint of each Clutter item), `art/surfaces.ts` (planks, checker and small tiles, concrete slabs, stone flags, banded wallpaper with optional wainscot or tile dado, left-wall wallpaper, picture frames with an original moon-and-hill painting, curtains with a scalloped valance, sills) and `art/rooms.ts` (the Decor_Set of each room and `roomShade`, the Baked_AO shade function with the Prop footprints).
- Rooms: living room (planks, striped wallpaper over a wainscot, rug, coffee table with a mug and a book, bookshelf full of books on the outside wall, plant, toy blocks and a ball, cushions, two frames); kitchen (checker tiles, tile backsplash, counter with jars, fruit bowl and cutting board, pan rail with three pans, cafe curtain, sill with a plant, runner rug, two chairs, fruit on the table); front door hall (planks along z, rug runner, three pairs of shoes, umbrella stand, frame); garage (concrete slabs, a bike, stacked boxes, a shelf with paint cans); bedroom (planks, rug, teddy bear on the bed, dresser with books and a ghost toy, laundry basket, two frames, long curtains, toys); bathroom (small tiles, tiled dado, pedestal sink, towel bar and towel, bath mat, plant, rubber duck); basement (stone flags, brick back wall, jars on the shelves, crates, boxes, a hose coil); yard (flower clumps, a bench, a watering can).
- Wiring in `scene-graph.ts`: `structure.setShade(roomShade(room))` (decor parts only), `decorateRoom()` into the structure PartSet, Prop sets `setShade(shade, { body: true })` so furniture darkens toward the floor and the corners; `HouseBuild.art.clutter` lists the Clutter footprints. `primitives.ts`: `setShade(fn, { body })`.
- Budget: the first build was 128,693 triangles (no Cutaway) because rounded boxes cost 108 triangles each; `dBox` now keeps a bevel only for a bevel of 0.03 or more on boxes at least 0.12 thick: 113,429 triangles and 124 draw calls with no Cutaway (Node upper bound).
- Tests: `art-scene.test.ts` gained the clear-zone test (no Clutter footprint overlaps `familyClearZone` in any room) and the one-Decor_Set-per-room test. All `tests/unit/ui` pass.
- Review_Pass 1 (1280 by 800, `r1-*`): kitchen and bedroom read as lived-in rooms; floors, wallpaper and Clutter are on palette and rounded. Found, not mine to fix: in the living room, basement and garage close-ups the showtime camera and Cutaway leave a neighbor or outside wall in front of part of the room (the bathroom partition over the living room, the hall over the basement's right half, the garage's own outside right wall). Request to Lane A below.

## Requests between Lanes

- To Lane A (Cutaway, `src/sim/house-layout.ts` / `cutawayFor`): with the base camera, the garage's outside right wall hides the car, the bike and the shelf; the bathroom's left partition hides the back right of the living room; the front door hall hides the right half of the basement. Lifting these in the Cutaway of those rooms would show the art-pass Clutter. Lane D did not change the Cutaway.

## Task 2.5: Blob_Shadow

- New `art/dress.ts`: `createFamilyShadow(kit)` (two soft dark discs under the Family_Avatar and Wick, one mesh, `scene-outline` token) and `dressScene(view)`, the runtime hook. `house3d.ts` calls `dressScene(view)` once and disposes it; the shadow is a child of the family group, so it moves with the family.
- Review_Pass (`r2-*`, 1280 by 800 and 390 by 844): the family reads as standing on the floor; nothing overlaps text; no horizontal scroll at 390. One pass, no change needed.

## Tasks 3.1 to 3.5: Exterior, Neighborhood, Sky_Set and Ground_Fog (one commit, built together)

- Resumed after the coordinator stop: the stopped agent had this group uncommitted; it built, passed the unit tests and looked right in the gallery, so it was finished and committed rather than redone.
- New `art/exterior.ts`: siding boards with a clapboard shade step, street-side windows with frames, mullions, shutters and flower boxes (panes in each room's window PartSet, so they light and darken with the house windows), the exterior front door with a wreath, the garage door with panels and a window row, corner trims, roof shingles with scalloped edges; the plot (porch deck with two steps, posts, roof, doormat, bench and a warm wall lamp; rear lawn with a stone retaining wall; a seven-step stoop; path stones; a mailbox; a picket fence with an open garden gate); 14 instanced background trees (one draw call); about 150 grass tufts in one instanced mesh.
- New `art/neighborhood.ts`: neighbor houses with a 45 degree gable, chimney, door, porch light, two lit windows and an attic window, in three siding tints; one house beside the plot on each side; names `far-houses`, `far-houses:windows` and the far-window material kept, so the power outage still darkens them. Two rings of low rounded hills (one mesh, no shadow).
- New `art/sky.ts`: 170 stars of varied size and three soft tints (instanced, the moon's patch kept clear), a big moon with a two-ring additive halo, seven rounded instanced clouds in a group the drift can turn, and two layers of ground fog discs below the main floor.
- `scene-graph.ts` (wiring): `facadeRoom` per room, `roofShingles` in the roof builder, `neighborhood()` instead of the far-house builder (the old private builder is left unused to keep the diff small), the `art:exterior` group, the new sky; the yard `trees` Prop now has layered canopies (dark, mid, light), the `fence` Prop flat pickets with round tops, and the yard `moon` Prop stands on a garden post. Prop names unchanged.
- `dress.ts`: `aimMoonlight` places the moonlight at the sky moon's azimuth, 52 degrees up, same distance and target (part of task 4.3, done here because the moon moved).
- Choices: decor sphere and soft-disc segments were lowered (6 by 4, 14) and the fog alpha lowered to 0.24 to keep the triangle budget and keep the fog soft.
- Tests: `art-scene.test.ts` gained the Exterior, Neighborhood and Sky_Set test; all `tests/unit/ui` pass; `tsc --noEmit` clean.
- Review_Pass (`s1-*`, `s2-*`, 1280 by 800 and 390 by 844): the title shot shows the house, the neighbor houses with lit windows, hills, the moon with its halo and soft fog; the street-side exterior shows siding, shutters, flower boxes, the porch and the fence. Pass 1 found the missing porch lamp and the round-blob yard trees; pass 2 after the fix looks right. Counters on the RTX 4060: 128 draw calls and 135,198 triangles in the exterior view, 144 and 140,450 in the hero view at 390 px.
