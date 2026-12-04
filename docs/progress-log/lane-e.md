# Lane E progress log: characters and third-person play

Spec: `.kiro/specs/third-person/`. Branch `lane-e`, worktree `zombie-ready-lane-e`, E2E_PORT 5177.

## 2026-12-03

### Setup
- Merged main (already up to date at 2df34b7). `playwright.config.ts` did not read E2E_PORT, so the first commit adds it (`PORT = Number(process.env.E2E_PORT ?? 5173)`).
- Wrote and committed the third-person spec: 14 requirements, design, 30 tasks. It names the Showtime rules it changes inside Walk_Mode only (45.1, 45.3, 45.5 to 45.8, 45.10) and the constants-module exception to 53.4.

### Task 1.1 and 1.2: Pose_Function and its tests
- New `src/sim/animation.ts`: `poseAt`, `heldPose`, `reactionCurve` (120 ms anticipation, action with follow-through, exactly 0 from 600 ms), `blinkAt` (150 ms, seeded, never two touching blinks), `glanceAt`, `bobAt`, `damp`, `walkPhaseOf`. Walk cycle, zombie shuffle and wheelchair push. Reduced motion returns the held pose only.
- Choice: a reaction settles into a held still pose that keeps its meaning (arms up for cheer, arms out front for zombified). Reduced motion shows that same pose at once, so no meaning lives only in motion.
- Tests: `tests/unit/sim/animation.test.ts` (10) and `tests/property/animation.test.ts` (Properties 4 to 7, 100 to 200 runs). All pass.

### Tasks 1.3 to 1.6: Nav_Grid, path finding, Walker and the bathroom doorway
- New `src/sim/navigation.ts`: three Levels (basement, main with the yard, upper), 0.25 cells, an exact walkable rule (room interiors, doorway passages, furniture blocks, Portal_Pads) sampled into the grid, three Portals (basement stairs, upper stairs, yard door), A* with no corner cutting plus string pulling, `stepWalker` (keys, path, wall sliding, smooth heading, 50 ms clamp), `stepOnce` (0.5 reduced-motion step), `nearSpot`, `SPOT_ANCHORS` for the 16 Showtime Search_Spots, `spotPosition`, `stageMarkOf`.
- Choice: furniture keeps a 0.2 clearance, walls keep the full 0.28 radius. With 0.28 everywhere, the strip between the car and the generator closed and the garage tool wall could not be reached. The requirement text records this.
- Choice: the yard has no door in the model, so the garage and the yard are joined by a "yard door" Portal with pads on both sides of the wall, like the stairs.
- `scene-graph.ts` (additive): `bathroom` added to `DOORWAY_ROOMS`, so the upper floor has the bedroom and bathroom doorway that the Nav_Grid opens.
- Tests: `tests/unit/sim/navigation.test.ts` (11) and `tests/property/navigation.test.ts` (Properties 1 to 3). Property 6 of the animation tests now asserts once per case (it timed out under full-suite load).

### Task 1.7: group gate
- `git merge main`: already up to date. `npm run build`: green, Three_Chunk 148.5 kB gzip. `npm test`: 75 files, 792 tests pass.

### Tasks 2.1 to 2.7: characters
- New `src/ui/three/characters/`: `constants.ts` (body plans per Survivor_Type, face, wheelchair, pet and ghost sizes), `rig.ts` (`CharacterRig.apply(pose, extras)`, transforms only), `face.ts` (eyes with highlights, brows, one half-sphere mouth for smile, worried, cheer and silly), `survivor.ts` (`buildCharacter(look, kit, { name, type })`: 8 distinct hair shapes, sleeves with cuffs, collar, buttons, belt, trousers, shoes, accessories on the head group, the wheelchair frame with push handles, armrests, footrests and casters, rear wheels with tire rings, hand rims and spokes that turn, the cane in the right hand), `pet.ts` (`buildPet(type, look, kit, name)`: dog, cat, other, six patterns, collar and tag, tail and diagonal leg pairs), `ghost.ts` (translucent glowing Wick with an additive aura, hem, face, arms and lantern), `animator.ts` (`FigureAnimator`, shared by Walk_Mode and the lineup).
- `avatar3d.ts` and `wick3d.ts` keep `buildSurvivor`, `SurvivorFigure`, `buildWick` and `WickFigure`; the results now also carry a `rig`. New exports: `buildCharacter`, `buildPet`, `patternToken`, `CharacterRig`, `buildGhost`, `ghostPose`, `ghostMaterialsOf`.
- Mesh counts: standing Survivor 15, with the wheelchair 16, pets 11, Wick 10. Choice: the legs and the wheels have no outline shell, so a figure with two separately blinking eyes and two brows still fits 16 meshes.
- Choice: Wick's translucent body has no dark outline shell (it would show through); the soft additive aura gives the edge instead.
- Tokens (Lane E block): `scene-pants`, `scene-shoe`, `scene-cuff`, `scene-mouth`, `scene-pet-nose`, `scene-ghost-glow`.
- Tests: `tests/unit/ui/three-characters.test.ts` (10): mesh limits over every hair, accessory and aid, and every Survivor_Type; distinct hair shapes; type proportions; same detail for every skin tone; the wheel group and cane; rig transforms; every pet pattern distinct; Wick translucent and within 12 meshes. The Showtime scene tests still pass.
- Known gap: the ghost materials are not in the kit's MaterialCache, so `house-scene.ts` does not dispose them. `ghostMaterialsOf(kit)` returns them, so Lane A can add them to its dispose (request below).

### Tasks 3.1 to 3.7: Walk_Mode
- `src/ui/three/player/walk-host.ts` (the Walk_Host interface) and an additive `walkHost()` in `house3d.ts`: a tick inside the one frame loop, `running(on)` through the Render_Scheduler's animationStart and animationEnd, `claimCamera` (skips `placeFamily` and the rig's camera placement while claimed), a focus handler for `setRoom`, `onDispose` (also on context loss).
- `walk-surface.ts` (role application, tabindex 0, label, `aria-describedby` on the visible hint, focus ring, held arrow and WASD keys, E, Space and Enter, taps of 8 px or less, the Floor_Fade layer), `follow-camera.ts` (32 degree yaw, 34 degree pitch, distance widened on narrow panels, damping 6 per second, snap on Level change, Showtime room framing and cuts under reduced motion), `markers.ts` (4 instanced meshes: torus rings, orbs, Portal_Pads, arrows), `walk-mode.ts` (`createWalkMode` as the design documents it, plus `goToRoom`, `react`, `room`, `nearSpot`, `position`).
- Scene_Mirror: `data-walk`, `data-player-room`, `data-player-level`, `data-player-x`, `data-player-z`, `data-near-spot`. Announcements: "Now in: <room>." once per room change; "<spot> is right here. Press E to search." once per new Near_Spot.
- Choice: Wick floats at a fixed offset to the right of the Player as the camera sees it, not behind the Player's shoulder, because a shoulder offset hid the Player whenever it walked away from the camera.
- Choice: after a room button or a Portal, the Player arrives facing the viewer.

### Task 4.1: playgrounds (dev only)
- `src/ui/playground-entry.ts`, `player/playground.ts` (`/?playground=walk`, query `room=` and `aid=`) and `characters/lineup.ts` (`/?playground=characters`, query `set=family|hair|aids|pets`, `reaction=`, `walk=1`, `t=`, `focus=`). One `import.meta.env.DEV` branch in `app.ts`. Styles in `src/ui/styles/walk.css`. Strings under `walk.*` and `character.*`.

### Task 4.2: walk end-to-end tests
- `tests/e2e/3d/walk.spec.ts` (chromium-3d, 5 tests): canvas aria-hidden with no tabindex, the surface's name, description, hint and 3 px solid focus ring; kitchen to front door hall by holding the right arrow with exactly one "Now in: Front door." announcement; walking up to the hall shelf and searching with E; the DOM room and spot buttons; one reduced-motion key press moves 0.5 and the Frame_Counter stays flat for 2 s. 5 of 5 pass, and the 7 proof tests still pass.

### Task 4.3: production build
- After `npm run build`, `dist/assets` holds only `index-*.js` and the Three_Chunk `proof-*.js` (151.8 kB gzip). Neither contains `mountPlaygroundEntry`, `playgroundKind`, the `walk-surface` class or the lineup code. The main chunk holds the `walk.*` strings only as part of the i18n catalog, like every other key.

### Tasks 4.4 and 4.5: Review_Pass (two refinement passes each)
- Screenshots in `.playwright-mcp/lane-e/` (r2 to r5: character close-ups and lineups; w1 to w3: walk at 1280 by 800, 390 by 844 and reduced motion).
- Characters, pass 1: bigger mouth, trousers that follow the round hips with a belt (the straight band read as a skirt), the coily crown moved back off the face, a longer dog snout, wider lineup rows. Pass 2: Wick's hem tucked under the body, a smooth aura, a bigger mouth, and a lantern arm that lifts less so the lantern stays upright on cheer. Result: friendly, rounded and distinct in silhouette; the zombified pose is goofy (arms forward, lopsided grin, eyes of two sizes) with nothing scary.
- Walk, pass 1: Wick moved to the right of the Player on screen and arrival facing the viewer. Pass 2: the spot marker became a soft floor ring instead of a bright solid disc. Result: hint and near line sit on solid panels, the focus ring shows, the cutaway keeps the Player visible on all three floors and in the yard, and 390 px has no overflow.
- Remaining difference: in the lineup page the pet coat patterns sit mostly on the back, so a straight-on view shows less of them than the house camera does. This is cosmetic and limited to the dev page.

### Task 4.6: budgets (Scene_Mirror in the playground, SwiftShader)
- 1280 by 800: draw calls 68 (basement) to 125 (front door hall), triangles 36,974 to 64,776. 390 by 844: 65 to 125 draw calls, at most 64,776 triangles. Reduced motion: 132 draw calls at most (kitchen and hall in one frame). All within 150 draw calls and 150,000 triangles. Walk_Mode adds 4 draw calls (markers) and no light; the point lights stay at the Showtime count.
- The walk loop runs only through the host's single loop and stops 8 s after the last input (idle loops pause). Under reduced motion each key press draws one frame and an idle walk draws none (e2e check).

### Task 4.7: final gate (round 1)
- `git merge main`: already up to date (main at 7e7b550). `npm run build`: green, Three_Chunk 151.8 kB gzip, main chunk has no three.js. `npm test`: 77 files, 816 tests pass.
- `npm run test:e2e` through the shared lock, `--workers=2`: 131 of 131 tests passed; Playwright also reported one worker that did not exit within 300 s after stop (not part of any test, CPU at 100 % from other lanes). Re-run of `walk.spec.ts` alone with `--workers=1`: 5 of 5 pass and the worker exits cleanly, so the hang was load, not code.

### Requests to other Lanes
- To Lane A (`src/ui/three/house-scene.ts`): in `dispose()`, also dispose `ghostMaterialsOf(kit)` from `wick3d.ts` (Wick's translucent body and aura live outside the MaterialCache).
- To Lane A (`src/ui/three/house-scene.ts`, task 3.12): build each member with `buildCharacter(look, kit, { name, type })` for Survivor_Type proportions, `buildPet(type, look, kit, name)` for pets, and drive them with `FigureAnimator` from `characters/animator.ts` for idle, reactions and the zombified wobble.
- To Lane C (Supplies_Hunt): mount Walk_Mode with `createWalkMode(house.walkHost(), { spots, startRoom, onSearch, onRoomChange })`; `onSearch` should run the spot button's action. Spot positions default to `SPOT_ANCHORS` in `src/sim/navigation.ts`; pass `at` to override.

## Round 2

### Task 5.1: costume catalog, tokens, motion timing
- `characters/costumes.ts` (`COSTUMES`, `PET_COSTUMES`, guards, `costumeOfLook`, `petCostumeOfLook`, `COSTUME_PLANS`, `HAIR_LIFT`, `COSTUME_TOKENS`); 16 `--costume-*` tokens in the Lane E block of `tokens.css`; `drapeSwayAt` and `wingFlapAt` in `src/sim/animation.ts` with unit tests. Both are exactly 0 under reduced motion.

### Tasks 5.2 to 5.4: Survivor costumes, pet costumes, motion and `applyCostume`
- `characters/costume-parts.ts` builds the head, body and Drape parts. Head and body parts merge into the head and core meshes (no extra meshes); a cape or tail is its own pivot (2 meshes) and the arms then drop their outline shells, so every costumed Survivor stays at 16 meshes or fewer (standing 15, wheelchair 16).
- Witch: floppy hat with a rounded tip (lifted over tall hair) and a cape. Vampire: bow tie, high rounded collar fins, cape (no fangs). Pumpkin head: ribbed lobes open at the front so the face shows, hair hidden. Bedsheet ghost: sheet dome with two eye holes, wavy hem (to the lap when seated). Superhero: mask band and ovals with the eyes in front, chest badge, cape. Skeleton pajamas: onesie with cartoon ribs, spine and bones on sleeves and legs (also on seated legs). Cat: rounded ears, whiskers, pink nose, tail. Robot box: open-front box helmet with antenna and bolts, rounded body box with screen, buttons and dial, silver sleeves.
- Seated: the cape hangs behind the backrest and the push handles (tilted back 0.35 rad), the cat tail curls up behind the backrest.
- Pets (`pet.ts`, new optional 5th argument `costume`): pumpkin collar (ruff of lobes and a pumpkin charm in place of the tag), bat wings (two pivots with scalloped edges that flap), tiny witch hat. Pets stay at 15 meshes.
- The rig has optional `drape`, `wingLeft`, `wingRight` parts and `drapeX`, `drapeZ`, `wings` extras; `FigureAnimator` feeds them from the ambient clock, so they pause with the idle loop.
- `applyCostume(figure, id, kit)` and `applyPetCostume(figure, id, kit)` live in `costumes.ts` (the import cycle with the builders is safe because they only run after both modules loaded) and are re-exported from `avatar3d.ts`.
- Merged main: `aimFlashlight` lost its `on` argument in lane A's task 3.27; `walk-mode.ts` now calls `view.aimFlashlight(room)`.
- Choice: the lineup shows five costumes per page (`row=0..5`, a "Next five" button and a `yaw` query for back views), because 27 figures at once were too small to judge.

### Task 5.5: costume tests
- `tests/unit/ui/three-costumes.test.ts` (16 tests): catalog and guards, look field fallback, strings and tokens, mesh limits for every costume on every hair style, accessory and aid and on every Survivor_Type, distinct silhouettes, `none` equals round 1, equal detail on every skin tone, hair hidden or lifted per plan, the face on every costume, Drape pivots and seated cape position, sway and reduced motion, pet limits and wing flap, `applyCostume` keeping look, type, name, transform and index.

### Task 5.6: lineup sets, strings and handoff
- `costumes` and `pet-costumes` sets in `/?playground=characters`. `character.lineup.set.costumes`, `.pet-costumes`, `.nextPage`, and `costume.*` strings added. Fixed the character playground heading, title and intro keys (the page now reads `character.lineup.*`).

#### Costume handoff (for lane B)
- Import from `src/ui/three/avatar3d.ts`: `COSTUMES`, `PET_COSTUMES`, `CostumeId`, `PetCostumeId`, `isCostumeId`, `isPetCostumeId`, `costumeOfLook`, `petCostumeOfLook`, `applyCostume(figure, costumeId, kit)`, `applyPetCostume(figure, costumeId, kit)`.
- Survivor ids, in display order: `none`, `witch`, `vampire`, `pumpkin-head`, `sheet-ghost`, `superhero`, `skeleton-pajamas`, `cat`, `robot-box`. Pet ids: `none`, `pumpkin-collar`, `bat-wings`, `witch-hat`.
- Builders: `buildCharacter(look, kit, { name, type, costume })` and `buildPet(type, look, kit, name, costume)`. Without the `costume` option they read an optional `costume` field of the look (`SurvivorLook` and `PetLook`), and otherwise use `none`. `buildSurvivor(look, kit, name)` and `buildWick` are unchanged. The built group's `userData` holds `{ look, type, costume }`, and the figure has a `costume` field.
- Lane B adds the optional `costume?: CostumeId` field to `SurvivorLook` (and `costume?: PetCostumeId` to `PetLook`) in `src/model/look.ts`, its validation, save, export and import (an unknown value must read as `none`, which `costumeOfLook` already does), and the Character_Creator control.
- Visible names: `costume.survivor.<id>` and `costume.pet.<id>` in `en.json` (for example `costume.survivor.pumpkin-head` = "Pumpkin head"). Lane E added these keys; lane B may add its control label under `creator.*`.
- After `applyCostume`, create a new `FigureAnimator` for the returned figure (the old geometries are disposed).

### Task 5.7: Review_Pass of the costumes
- Screenshots in `.playwright-mcp/lane-e/` (c1 to c6: all costumes, backs with capes, wheelchair and cane rows, pets; d1: close-ups of the pumpkin head, bedsheet ghost, robot, superhero, skeleton, cat, vampire; 390 px lineups). Pass 1 enlarged the pet witch hat and the bat wings so they read from the house camera, and moved the lineup to five figures a page. Pass 2: the sheet ghost's shoulder yoke poked small shards through the cone; the cone top is now wider than the yoke, so the sheet is smooth.
- Result: rounded, friendly and distinct in silhouette; faces stay visible in every costume (pumpkin cut-out, open robot helmet, eye holes on the sheet); capes hang behind the wheelchair backrest and push handles; no spikes, fangs or gore. Remaining difference: the lineup page at 390 px shows the figures small (the scene panel is wide and short there). It is a dev-only page.

### Task 5.8: group gate (round 2, group 5)
- `git merge main` (lane A's tasks 3.1, 3.4, 3.5, 3.25, 3.27): `walk-mode.ts` now calls `view.aimFlashlight(room)` (the `on` argument was removed in 3.27) and passes the camera aspect to `setCutaway`. `npm run build` green (Three_Chunk 157.7 kB gzip, no three.js in the main chunk). `npm test`: 83 files, 873 tests pass.
- `walk.spec.ts` alone, `--workers=1`: 5 of 5 pass. The reduced-motion idle test failed alone before the fix: the frame of the key press needs about a second on SwiftShader with the heavier merged house, so the 500 ms wait read the count too early. The test now waits for that frame (a poll on `data-frames`) and then checks 1.5 s of idle; the assertion (no frames while idle) is unchanged.

### Tasks 6.1 to 6.4: Night_Choreography (pure) and its tests
- `src/sim/night-choreography.ts`: `NIGHT_ACTIONS` (26), `FORMATIONS`, `MOODS`, `PROP_IDS`, `EVENT_CHOREO` (pass and fail action and formation for each of the 19 Events), `DECISION_CHOREO` (the correct action of each of the 28 questions) with a threat fallback, `choreographyFor(card, catalog, { hasPet })`, `actionPose(action, mood, seated)`, `formationSlots`, `assignSlots`, `planMove`, `sampleMove`, `MAX_MOVE_MS` (2000) and `MIN_SLOT_GAP` (0.4). `poseAt` has the new optional `held` input (a Night_Action pose replacing the reaction's held pose; the reaction keeps its anticipation and follow-through, and reduced motion shows `held` at once).
- Choices: zombified is always the shuffle, `scatter`, `silly`. Pass is `happy` and fail `worried`. A wrong answer is a worried slump, an unanswered question a worried shrug. A question or Event the table does not know falls back (Events: look around in the living room; questions: by threat). `holdPet` becomes `gatherClose` when the household has no pet. A move's speed is `max(WALK_SPEED, length / (2 s - stagger))`; a member whose room is on another floor or behind the yard door pops to the arrival of the last Portal on the route (found by a search over the regions basement, main, upper and yard) and walks on.
- Tests: `tests/unit/sim/night-choreography.test.ts` (18 tests: every bundled Event for each outcome and every question for each answer, rooms from the Room_Map and the questions, table entries match the catalogs, zombified shuffle, earthquake and tornado crouch, fallbacks, action poses, held pose and reduced motion, slots, headings, moves, pops) and `tests/property/night-choreography.test.ts` (5 properties, 150 cases each: slots walkable, in the room and 0.4 apart for every room, formation and size 1 to 8; moves at most 2 s with only walkable samples; reduced-motion plans of zero duration; assignment; drape and wing bounds).

### Tasks 6.5 to 6.8: hand props, Choreo_Player, Night_Playground and e2e tests
- `player/night-props.ts`: seven prop shapes (radio, flashlight, phone, water jug, can, first aid kit, blanket), each one InstancedMesh and one for its outline, hidden and with `count` 0 when nobody holds it (2 draw calls per kind in use). Placed every frame on the right hand through the arm's world matrix (counter-turned against the arm swing so the prop stays about upright); the blanket sits on the neck pivot over the shoulders.
- `player/night-choreo.ts`: `createNightChoreography(host, family?, { mirror, hasPet })` returns `{ play(card, catalog?), familyRoom, dispose() }`. It moves the members and Wick into its own cast group (dispose puts them back), plans each member's move with `planMove` (110 ms stagger), plays the Night_Action pose through `FigureAnimator.hold` when a member arrives, floats Wick beside the family with damping, and asks the host for continuous frames only while a member moves, a reaction runs or the idle loop runs (it pauses after 8 s). It claims no camera, announces nothing and draws no text. `play` returns at once. Under reduced motion the members are placed at once in the still pose and one frame is requested per card. Scene_Mirror: `data-choreo-card` (`<id>:<outcome or answer>`), `data-choreo-room`, `data-choreo-action`, `data-family-room` (empty while moving).
- `FigureAnimator.hold(pose)` (new) feeds the `held` input of `poseAt`.
- `player/night-playground.ts` at `/?playground=night` (query `card=`, `costume=`, `petcostume=`): two adults, a child, a dog and Wick, 11 scripted cards with visible titles and outcomes, Next and Previous buttons that also pan the camera with `house.setRoom`. Strings under `walk.night.*`. Also fixed the walk playground's heading key (it read `playground.heading`, which does not exist; now `walk.playground.*`).
- `tests/e2e/3d/night-choreo.spec.ts` (chromium-3d, 4 tests, 4 of 4 pass): the family follows each card's Stage_Room across floors (living room, bathroom upstairs, kitchen) and the Next control updates the card at once; a decision question with a witch costume crouches; the zombified family shuffles and dawn ends in the yard with nothing announced in the live region; under reduced motion `data-family-room` equals the card's room right after each click and no frames are drawn while idle.

### Task 6.9: wiring into the Night_Stage (waiting)
- `showtime task 3.22:` is not on `main` yet (`git log main --oneline --grep "^showtime task 3.22:"` is empty; 3.22 also waits for this lane's own showtime tasks 3.12, 3.13 and 3.16, which wait for Lane A's 3.11). Not done: the additive `nightChoreography(family)` in `house3d.ts` (it would be `createNightChoreography(walkHost(), members, { hasPet })`) and the one line in `night.ts` that calls `play(card)` where the Night_Stage shows a card. The Choreo_Player, its tests and the playground are finished and need only that hook. Whoever wires it: pass the members built by showtime task 3.12 (one `CharacterFigure` or `PetFigure` each, wrapped as `{ kind, figure }`), and call `play({ kind: "event", id, outcome })` or `play({ kind: "decision", id, answer })` once per card, after `setRoom`.

### Task 6.10: Review_Pass and budgets of the choreography
- Screenshots in `.playwright-mcp/lane-e/` (n1 to n4: first renders; r1: cards 1, 3, 4, 5 and 9 at 1280 and 8 and 2 at 390; r2 and r3: after the fixes, plus the reduced-motion shot r3-c4-reduced). Pass 1 found the family standing in a column along the camera's depth axis, so members hid each other; pass 2 rotates every formation into the stage camera's frame (the base yaw of 45 degrees: the width runs across the screen, the faces turn toward the camera) and widens the huddle. Result: costumes, props (radio, water jugs, flashlights), the zombie shuffle and the dawn group read clearly in every room at both sizes, the reduced-motion shot is the same still pose with no motion.
- Remaining difference: in `crouchCover` (earthquake and tornado) a witch-hat family looks mostly like hats, because the crouch squashes the bodies; it is funny and friendly, so it stays.
- Budgets (Scene_Mirror, SwiftShader, 3 Survivors, a dog and Wick): the house alone at the bathroom is 117 draw calls; each Survivor adds about 21 (15 meshes plus 6 in the shadow pass), the dog about 12. Without a guard the family reached 154 to 199 draw calls (limit 150). New: `characters/lod.ts` with figure detail steps (1: members stop casting shadow-map shadows, 2: their outline shells are hidden), a guard in the Choreo_Player that starts at step 1 for 3 or more members and steps down when the last frame passed 147 draw calls, and an additive `drawCalls()` on the Walk_Host (one line in `house3d.ts`). Measured now: kitchen 136, bedroom 137, yard 142 and bathroom 156 at 390 by 844. Triangles 62,000 to 88,000 (limit 150,000). Prop draw calls: 2 per kind in use.
- Open (also for showtime task 3.12): the bathroom at 390 px stays 6 draw calls over 150 with a family of 3 Survivors and a dog, because the house itself already needs 117 and each figure needs at least 11 draw calls even at step 2. A family that size needs either a lower house baseline (merge static geometry and instance repeated Props, showtime Requirement 47.4 step 2, Lane A and Lane D) or cheaper figures. Task 3.12 will take this on when it wires the figures into House3D (merging the face parts and sharing outline shells). Recorded in Blockers.

### Task 6.11: final gate (round 2)
- `git merge main`: already up to date (main at 8544335). `npm run build`: green (Three_Chunk 157.7 kB gzip, no three.js in the main chunk, no playground code in `dist/assets`). `npm test`: 85 files, 897 tests pass. `npm run test:e2e` through the shared lock, `--workers=2`: 139 of 139 tests passed (chromium and chromium-3d, including the 4 night-choreo tests and the 5 walk tests), 0 failed, 0 skipped.
- Done: round 2 tasks 5.1 to 5.8 and 6.1 to 6.8, 6.10 and 6.11. Waiting: task 6.9 (wiring into the Night_Stage, needs `showtime task 3.22:` on `main`). Next for this lane: showtime tasks 3.12, 3.13 and 3.16, which wait for Lane A's 3.11 on `main`.
## Blockers

- Draw calls: a family of 3 Survivors and a dog in the bathroom at 390 by 844 reaches 156 draw calls (limit 150). The Night_Playground only; the real Night_Stage has no family wiring yet. See task 6.10. Owner: lane E showtime task 3.12 with Lane A's baseline reduction.
- Wiring of the Choreo_Player into the Night_Stage (task 6.9) waits for showtime task 3.22: on main.

## Round 3 (owner playtest fixes)

### Task 7.1 Collision from the Prop footprints
OBSTACLES now takes each floor-standing Prop's footprint from PROP_BOXES and the clearance equals the Player radius (0.28). The generator block had been at x 11.3 while the prop is drawn at x 15.35, and other props could be entered by up to 0.08. New tests: tests/unit/sim/navigation-collision.test.ts (6 pass); existing navigation unit and property tests pass. No visual change.


### Tasks 7.2 to 7.4 Camera_Zones, sightline lifts, search keys
- src/sim/walk-camera.ts: one or two zones per room (rooms wider than 4.2 split at the middle, 0.35 hysteresis), zoneFraming fits the zone box and its spots at the walk angle, walkCutaway adds walls crossed by camera-to-player, floor-ahead and spot sightlines to the room cutaway. 7 unit and property tests.
- HouseScene.setLiftedWalls (additive, house-scene.ts) hides exactly the given Liftable_Walls. FollowCamera.toFraming eases within 600 ms (hard stop at ZONE_EASE_MS) and cuts at once under reduced motion (the Showtime room framing is kept there). Q and E nudge the yaw by 45 degrees, one step either way; a zone change resets it. Mirror: data-camera-zone, data-camera-nudge.
- Search: keys are F, Space, Enter (E is the camera key now). The Walk_Surface takes focus when created and on every pointerdown, which is the likely cause of "E does not work": nothing had focus until the player tabbed to it. The visible prompt is "Press Space to search the {spot}.", and a visible and announced result "You searched the {spot}." follows the same onSearch call as the DOM button. Strings updated in en.json (walk.*), including the playground intro.
- Tests: walk.spec.ts (chromium-3d) updated and extended: Space and F search, focus on load and on click, stove collision, zone change with Q/E; 9 pass. Review_Pass comes with task 7.9.

### Tasks 7.5 to 7.9 Wick's flight, calm idles, tests, Review_Pass
- src/sim/wick-flight.ts: swoop, figure-eight, loop-the-loop and peek (every 4 to 7 s, seeded, never the same twice, 2.4 s or less each), a 700 ms spin on a found item, room clamp, facing (travel direction while moving, the Player while talking, the camera at rest). Reduced motion: rest slot only. Walk_Mode places Wick from it (damping 7) and requests frames only while input is recent, so an idle scene still draws nothing. 8 unit tests.
- Calm by default: the cause of the always-scared look was the lasting held pose of cheer (both arms up, open mouth) and wince after a reaction, e.g. after every search. Cheer, wince, shrug and celebrate now hold 1.5 s after their 600 ms and relax to the calm pose over 0.8 s (zombified stays a state; the lineup sheets and reduced motion keep still poses; Night_Choreography holds its own action poses). idleVariant gives each member a different breath rate, weight shift and phase. Tests updated and added in tests/unit/sim/animation.test.ts and the Property 4 test. Audit: Night_Choreography moods are happy on pass and correct answers, worried only on fail, wrong and unanswered, silly on zombified; no playground starts in a reaction.
- tests/unit/ui/playground-strings.test.ts: heading, title and intro of the walk, night and characters playgrounds resolve (the key fix itself shipped in task 5.6).
- Review_Pass 1 (screenshots in .playwright-mcp/lane-e/r3-*, 1280 and 390): kitchen start shows the whole room with the stove, fridge, table and spot ring; the Player stops at the table and stove; the prompt "Press Space to search the hall shelf." sits on a solid panel; Wick swoops and peeks behind the Player; the E nudge turns the view and the walls stay out of the way. No refinement needed. Not shot: a wheelchair user in walk mode.
### Waiting
- Lane F's playFootstep(surface): src/ui/audio/index.ts is not on main yet (checked at 01:25). To do after the merge that brings it.
- Task 6.9 (Night_Stage wiring) still waits for showtime task 3.22; showtime tasks 3.12, 3.13 and 3.16 wait for showtime task 3.11, which is not on main yet.

### Footsteps (Lane F request)
Walk_Mode calls playFootstep(surface) from src/ui/audio/index.ts once per footfall (every 0.45 units walked, one per key press under reduced motion; sound is not motion). FLOOR_SURFACE in navigation.ts maps rooms to tile, carpet, wood, concrete or grass. Unit test added. The playground heading key fix was already in task 5.6.


### Fix: exact block test in segmentWalkable
The Night_Choreography move property failed about one run in ten after the clearance change (a planned segment clipped a block corner between two 0.05 samples). segmentWalkable now also tests each furniture block exactly (Liang-Barsky), except for segments that start or end on a Portal_Pad. The property passed 6 of 6 repeated runs.

### Task 7.10 Group gate (round 3)
- git merge main (includes showtime task 3.41): one conflict in en.json, resolved by keeping main's additions and my walk.* strings. Footsteps added after the merge.
- npx tsc and npm run build green (Three_Chunk 184.18 kB gzip). Unit and property tests: 1230 pass (339 in sim and property, repeated 6 times without a flake).
- e2e through the lock script with port 5177: chromium and chromium-3d in full, 167 passed (20.4 min).
- Not run: the webkit-3d @webkit-smoke subset. The lock stayed with another lane for 30 minutes and my wait timed out. Lane A's final gate covers every project.
### Blockers
- Showtime tasks 3.12, 3.13, 3.16: showtime task 3.11 is not on main (checked 01:25 and at the merge of 3.41). Not started.
- Task 6.9 (Night_Stage wiring): waits for showtime task 3.22 on main.
- Not measured: Walk_Mode frame time on the Radeon 780M (it needs a GPU preference change, which the owner forbids). The swiftshader runs show 89 to 99 draw calls and about 49k triangles in the walk mirror.

## Showtime task 3.12: figures in House3D
- New src/ui/three/family3d.ts: one figure per SceneState avatar (buildCharacter/buildPet) and Wick, slots in two rows, soft floor shadows, FigureAnimator reactions (lasting for zombified/celebrate), Wick expression as cheer/wince/idle. Only members whose key (id, type, look) changed are rebuilt; old figures' geometry is disposed. House3D.setFigures wired from house3d-renderer apply(). HouseScene.avatar is now a getter with replaceAvatar so Walk_Mode and the choreography keep using the first Survivor.
- Draw calls: crowd of 5 or more drops outline shells and, from slot 2, the brow meshes (kept 8 members at 146 in the focused frustum, unit test).
- Tests: tests/unit/ui/family3d.test.ts, unit/ui all green, night-3d e2e 12 passed. Review_Pass 1 (1280 and 390): figures visible, card layout is Lane A's. Only the first figures are visible behind the card at 1280; not changed.

## Showtime task 3.13: Camera_Rig drag, picking, DOM room and spot lists
- camera-rig.ts: View_Drag (setDrag clamped by clampDrag, touch yaw-only, spring back 500 ms, ignored under reduced motion, a focus change ends it), Screen_Shake offset on the position (setShake). New picking.ts (8 px tap vs drag, pickAt for offered rooms and Search_Spots by SPOT_ANCHORS) wired in house3d.ts (touch-action pan-y, setPickTargets, onPick). New components/room-list.ts: nav with 8 room buttons and a spot list (setSpots for Lane C), visually hidden until keyboard focus; a canvas pick focuses and clicks the matching button. HouseView mounts it for both renderers (roomList, setSpots). CSS in house3d.css (canvas takes pointer events; cards and controls stay above). Keys stage.list.*.
- Choice: data-camera stays from the screen's Scene_State; Walk_Mode claim and Hero views ignore drag and picks.
- Tests: tests/unit/ui/camera-drag.test.ts, tests/e2e/room-list.spec.ts (chromium), full unit suite. Review_Pass: list shows as a solid panel on keyboard focus (box 1256x76 at 1280).

## Showtime task 3.16: 3D accessibility, stacking and print
- Canvas already had aria-hidden, role=presentation, no tabindex (renderer.ts); canvas hidden in print, plus .room-list and .stage-status. New components/stage-status.ts mounted in the Scene_Panel by HouseView (view.stageStatus): Room, Lights, Windows (from the Scene_State, so a lifted wall changes nothing), Weather, plus addLine(id, text) for other screens. Keys stage.status.*. CSS in house3d.css.
- Gate: build ok, unit suite green (the one run with 19 timeouts was machine load, the files pass alone), e2e through the lock: 169 passed.
- Request for Lane A (night.ts is not mine): on the Night_Stage the Card_Panel covers the status at 390 px; place view.stageStatus.element (or mirror its lines) in a free spot of the night layout. At 1280 it sits top-left of the panel, left of the card.
- Not measured: the real-GPU frame budget with 8 figures (unit frustum count is 146 of 150 draw calls).

## Third-person task 6.9: Choreo_Player on the Night_Stage (blocked, not wired)
- Merged main (fast-forward to 0d944a5). showtime 3.22 is on main (115ea82), so the wait condition is met. 
px tsc --noEmit passed and 
pm test passed: 134 files, 1290 tests.
- Wired a draft: House3D.walkHost().nightCard(card, questionId) (optional on WalkHost) built the choreography from the family's figures (Family3D.figures), suspended the family's own sync and posing while a night card played, released on the end of the night, and mapped the engine card to the choreography's card (event: zombified at meter 0 or after death, else pass or fail; decision: its answer). One line in 
ight.ts presentNext called it. 	sc passed and the night specs passed (night-3d 12/12 on chromium-3d, night-stage and flows 17/17 on chromium, one worker, E2E_PORT 5177).
- Verification failed. In a temporary spec (deleted) the family room after cards 1 to 3 was livingRoom, livingRoom, null with 4.5 s waits. The family never reached the Yard, and the screenshot showed one adult and Wick. The choreography works in the Night_Playground, so the real Night_Stage path is not ticking the walk. I did not diagnose it within the budget.
- Decision: the wiring is reverted so the real night keeps the family's own placement. The draft patch is saved outside the worktree at scratchpad\lanes\e-6.9-wiring.patch. Task 6.9 stays unticked.
- Screenshots (ignored, .playwright-mcp/lane-e/): night-choreo-1280x800.png and night-choreo-390x844.png. They show the draft's state: the decision card is readable, but the family is not acting.

## Blockers
- Third-person 6.9 (Night_Stage wiring): the draft does not move the family on the real Night_Stage (the room stays null after a card). Next step: check that the walk host's running and tick loop starts for a card played from the Night_Stage (the Night_Playground starts it another way), then apply the patch and re-shoot.

## Third-person 6.9 (retry, done)
- Cause found: `HouseView.writeMirror` (src/ui/components/house-view.ts) deletes every `data-*` attribute of `#scene-mirror` that is not in the serialized scene or in `EXTRA_ATTRS`, on each redraw. That wiped the Choreo_Player's `data-choreo-*`, `data-family-room` and `data-figure-detail` keys, so they read as missing. The player was never disposed and was not slow.
- Change: re-applied the draft patch (Night_Stage `nightCard`, `figures` accessor, walk host, house3d guards for `crew.update` and `setFigures`) and added those five names to `EXTRA_ATTRS` (one-line, additive, outside the 6.9 file list; needed for the fix).
- Tests: new chromium-3d check in night-3d.spec.ts (after Next to Phone at 4%, `data-choreo-room` is bedroom and `data-choreo-action` is set). Passed: night-3d and night-choreo (chromium-3d, 17), night-stage and flows (chromium, 17), tsc clean.
- Review_Pass: 1. Screenshots in .playwright-mcp/lane-e/night-card-family-in-room-1280.png and -390.png. At 1280 the adult stands in the bedroom beside the bed. At 390 the scene panel is very short, so the family is hidden behind Wick's bubble and the room pill (existing layout, not changed here).

## Game step 1: walk keys never scroll the page
- walk-surface.ts: a document keydown guard, owned by the newest live Walk_Surface. When the focus has slipped to the page (not an input, button, link, slider, dialog), a walk key (arrows, WASD, Space, Enter, F, Q, E) is prevented, the surface takes the focus back and handles the key. Keys on buttons, inputs and in dialogs are left alone. Surface keys were already prevented.
- Tests: two new chromium-3d checks in walk.spec.ts (page made 4000 px tall, Space and arrows with the focus on the page keep scrollY at 0; a Space on a button is not prevented). walk.spec: 11 passed. The hunt itself has no 3D e2e spec, so the check runs on the same Walk_Surface in the walk playground.

## Game step 2: smooth automatic camera
- src/sim/walk-camera.ts (pure): ollowYawDeg (+35 deg at a room's left edge, 0 in the middle, -35 at the right edge, smoothstep eased), ollowGoalInto (look-at point = center of a window of the room, at most 4.2 wide, that slides with the Player; distance fits the window at the swung yaw; no allocation), ollowEyeInto and SmoothValue (critically damped SmoothDamp spring). Zones (zonesOf, zoneAt) stay for the mirror and report the nearest side.
- follow-camera.ts: new ollowRoom damps the target (0.3 s) and the yaw and distance (0.4 s) and builds the eye from them, so the swing is an arc. Room changes through a doorway only move the goal, so they ease; a Portal jump or the start cuts. Reduced motion keeps the fixed Showtime framing with cuts. The old zone tween (	oFraming) is removed.
- walk-mode.ts: uses ollowRoom; the manual Q/E nudge is an offset on the yaw and resets when the room changes (it reset on a zone change before). New mirror key data-camera-yaw (degrees, rounded).
- Tests: 6 new Vitest checks in walk-camera.test.ts (13 pass). The e2e zone test was rewritten for the continuous follow (walks right across the kitchen into the hall and checks the yaw swings, then the nudge); walk.spec 11 pass.

## Game step 3: walls follow the view
- Layout: new Liftable_Walls `outer:livingRoom:left` and `outer:bedroom:left` (the outside left walls, with their wallpaper and siding). The basement's left wall is under the ground and stays in its floor group. House_3D builds each as one mesh (body only: its decor joins the body slot, no outline, no shadow) so it costs one draw call.
- Back wall: NOT split. With the walk yaw at most 35 + 45 (nudge) and a View_Drag of 15, the camera stays in front of the back wall (z above -3.5), so the back wall can never stand between the camera and the room. Splitting it would also mean rerouting the art pass's wallpaper, pictures and facade, and adds about 14 draw calls over the 150 budget. The room's floor group keeps its back wall. The sightline code is generic, so a back wall group could be added later.
- Draw-call budget paid for: `bed` joined the no-shadow props and the basement floor group casts no moonlight shadow (it is under the ground). art-scene and art-props-floor budgets pass again (bedroom focus 150).
- `WallLifter` (src/sim/walk-camera.ts, pure): segment-box tests on plain numbers and typed arrays, no allocation per frame; it returns the same sorted id array until the set changes. Walk_Mode watches the Player (feet and head), the floor ahead, the room's Search_Spots and six inside corners of the room, so a swung view hides the walls it would look through and shows them again when they stop blocking.
- Fade: house-scene `setWallFade` / `tickWalls`: a lifted wall drops (its height scales to 0 about its base) over 150 ms and rises again; 0 under reduced motion. house3d.ts ticks it in the one frame loop and keeps frames coming while a wall moves. Default fade is 0, so existing scene tests are unchanged.
- Tests: Vitest walk-camera (WallLifter) and a new wall-fade.test.ts; all tests/unit/ui and tests/unit/sim pass (655+). New chromium-3d check in walk.spec.ts (Q swings the view left, the kitchen's left partition hides, E brings it back; the Player's own floor group never hides). The walk playground mirror now has data-lifted-walls.

## Game step 4: View_Drag and the Night_Stage use the same wall rule
- The Night_Stage's NightChoreography does not move the camera (the Camera_Pan to the card's room stays on the rig), so only the user's View_Drag moves it. house3d.ts: while the room view is dragged (not claimed by Walk_Mode, not panning) `liftForDrag` runs a WallLifter from the dragged camera to the focused room's Props and four inside corners and hides the walls in the way; on release the room goes back to its Cutaway. Fades apply here too (150 ms, instant under reduced motion; View_Drag is off under reduced motion).
- Tests: new chromium-3d check in night-3d.spec.ts (drag the canvas: the focused room's floor never lifts, no page errors, the lifted set returns to the Cutaway on release). house-layout test for the outside left walls.
- Gate for my files: tsc clean, npm run build OK (Three_Chunk 211.6 kB gzip), vitest 1307 pass (one earlier full run showed a single failure that did not repeat on two re-runs; the cause was not found), chromium-3d walk (12), night-3d and night-choreo (18) pass, chromium night-stage and hunt (14) pass.
- Review_Pass (1 pass): shots in .playwright-mcp/lane-e/ (walk-living-right-1280.png, walk-living-left-1280.png, walk-living-start-390.png). Walking right in the living room swings the view to -15 degrees and the outside left wall drops away; walking left swings it to +16 and the wall is back. 390 px: the room, Player and Wick are readable. The 390 px walk reached the stairs, so only the start shot at 390 is meaningful. Preparedness: no safety text touched.
- Not measured: frame time on the Radeon 780M (no system changes allowed, not run).

## Blockers
- Back wall is not a separate Liftable_Wall (see step 3): not reachable by any camera angle the game allows.

## Game round 2, step 1: flaky choreography property test
- Cause: segmentWalkable checked the straight line only at 0.05 spacing. The move bathroom to kitchen (seed 41317763) ran along a 0.003-wide sliver beside the kitchen doorway corner (z = -1.42), between two samples, so the sampled point at 700 ms was outside the walkable floor.
- Fix (src/sim/navigation.ts): segmentWalkable now cuts the segment at every crossing of a walkable-rectangle edge (rooms, doorways, Portal_Pads, furniture) and tests each cut point and the middle of each piece. That is exact for a union of rectangles. The block test and the public signature are unchanged. The test is unchanged.
- Tests: the seeded replay (seed 41317763, path 23:1:1:1:7:7) and six random batches of 150 runs pass; night-choreography and navigation unit and property tests pass (26 tests); tsc clean.

## Game round 2, step 2: hero and exterior framing for any aspect
- Measured: the hero fit already keeps every plot corner in frame for aspects 0.6 to 2.4 at every sway yaw (new test). The Exterior view was the one fixed camera: it now pulls back along its own direction when the aspect is narrow (exteriorCameraAt in src/ui/three/art/hero-camera.ts, used by house3d.ts). The fit is shared (fitDistanceAlong).
- Tests: tests/unit/ui/art-hero-exterior-framing.test.ts (projects the plot corners for each aspect; the Exterior keeps its direction); existing hero unit and property tests pass.
- Review_Pass (1 pass, no change needed): threat screen at 1280x800 shows the whole house in the free area beside the docked panel; 390x844 shows the whole house above the bottom sheet. Shots in .playwright-mcp/lane-e/ (r2-threat-1280.png, r2-threat-390.png).
- Observed, not my file: at 390 px the Lane B top bar scrolls sideways (a horizontal scrollbar under the nav chips). The page itself does not scroll.
- Not verified: the supplies hunt at 1280x800 uses the room view, not the hero, so its crop in the brief could not be reproduced on the hunt; the hunt's 3D view was not on screen in this browser (Simple stage drawn).

## Game round 2, step 3: the night's room view
- Cause: the night never set the House_View to the room view. The shared view kept the hero view that the threat backdrop had set, so the night showed the street-side house, and the room's walls hid the living room.
- Fix: src/ui/components/night-scene.ts (Lane F's file, one line): withHouseView calls view.setView("room"). src/ui/components/house-view.ts: focusRoom switches a hero or exterior view back to room. src/ui/three/house3d.ts: placeFamily lifts the walls for the settled room view with the same rule as View_Drag and Walk_Mode (liftForDrag); panning keeps the two-room Cutaway.
- Result: at 1280x800 the living room's interior (windows, pictures, sofa, floor) shows with the walls between camera and room lifted. Shot: .playwright-mcp/lane-e/r2-night-1280-lift3.png.
- Review_Pass (1 pass): 1280x800 done (room visible). 390x844 (r2-night-390-lift3.png): the night card covers most of the 3D scene, and the card shows a horizontal scrollbar. That is Lane F's card layout.
- Tests: full Vitest unit and property run: 137 files, 1314 tests pass. Playwright (workers 2, E2E_PORT 5177): night-3d, night-stage, game-shell (12) pass; walk, hunt, room-list, night-fallback (6) pass. tsc clean, npm run build OK (Three_Chunk 211.87 kB gzip).

## Blockers
- Night card at 390x844 covers the 3D scene and scrolls sideways (Lane F's card layout). Not fixed in this lane.
- At 1280x800 the card covers the lower part of the living room. The room is visible but not fully clear of the card.
- Back wall is not a separate Liftable_Wall (see step 3): not reachable by any camera angle the game allows.

## Round 3: night-3d idle and family room (Dec 4)
- Cause 1 (family room): the Choreo_Player resolved #scene-mirror once at creation, but the Night_Stage plays its first card before the mirror is in the page, so it never wrote data-choreo-* / data-family-room. It now resolves the mirror on each write.
- Cause 2 (never idle): the animator rewrites Wick's y as its first y plus the bob, which fought the follow damping, so Wick's gap to its goal never closed and the loop never paused. Follow now runs on a separate base position and the bob offset is added on top.
- Test change: night-3d 'renders nothing while idle' waits IDLE_PAUSE_MS (the family's idle bob is an ambient loop allowed for 8 s) before comparing frame counts.
- Ran night-3d, walk, creator-stage, night-choreo specs in chromium-3d: 36 passed (before the test wait change, all but the idle test); idle test then passed. No visual change.

## Game feel round, step 0: the black flash after a search answer
- Probe (temporary spec, removed): in the real 3D hunt at 1280x800 with a real GPU (ANGLE D3D11, RTX 4060; headless and headed Chrome), I answered Found, Don't have and Not sure and sampled the scene's pixels (mean brightness of a 400x300 crop) plus the mirror (frames, quality, renderer) every 100 ms for 8 samples after each answer. Brightness stayed 58 to 66 (the room, never black), frames kept rising, quality stayed high, renderer stayed 3d. Also run on SwiftShader through the committed spec.
- Code read: the answer calls pushScene (setScene with a reaction and a Wick expression), then reverts after 900 ms. redraw/setState does not swap renderers (the swap needs a quality step or context loss), applySize draws at once when visible(), IntersectionObserver keeps the full-screen panel visible, no backdrop-filter or filter sits over the canvas. I found no path that clears the canvas without a redraw.
- Not reproduced, so no source change. I could not test the Radeon 780M (choosing the adapter is a system setting). Likely only on a slow GPU: a quality step (pixel-ratio change clears the canvas; applyQuality redraws at once) or a first-use shader compile during the reaction.
- Added tests/e2e/3d/hunt-answer.spec.ts: after three answers the frame count never falls and rises, data-renderer stays "3d" in every 40 ms sample; the longest flat run of the frame count is recorded as an annotation.

## Game feel round, step 1: title orbit
- The hero view already swayed 26 degrees either side over 70 s (still under reduced motion; the loop runs only in the hero view, so other screens idle). New: input (pointerdown, keydown, wheel, touchstart) freezes the orbit where it is and it carries on without a jump after HERO_RESUME_MS (4 s) without input; the ambient loop is released while frozen. house3d.ts, hero-camera.ts.
- Tests: tests/e2e/3d/title-orbit.spec.ts (pixel difference: moving, frozen after a key, still under reduced motion) pass. tsc clean.

## Game feel round, steps 2 and 3: run and pause
- Shift: stepWalker takes a running flag (WALK_RUN_SCALE 1.6 in src/sim/navigation.ts); WalkSurface tracks Shift (cleared on blur) and Walk_Mode passes it. The walk cycle is driven by distance walked, so the animation speeds up to match.
- Pause: when <html> has data-pause-open the surface ignores keys and taps, held keys read as none, and Walk_Mode drops its path and stops (the loop idles). Walking resumes on the next key.
- Step 5 (floor footsteps) was already done: FLOOR_SURFACE maps room to wood, tile or carpet and Walk_Mode plays it per footfall.
- Tests: unit (Shift 1.6x) and walk.spec (Shift faster, stands still under pause) pass; whole walk.spec 14 passed in chromium-3d. tsc clean.

## Game feel round, step 4: gamepad
- src/sim/gamepad.ts (pure mapping: left stick or d-pad walk, triggers run, A search, B close, right stick or shoulders nudge, dead zone 0.4, edges fire once; tests/unit/sim/gamepad.test.ts, 7 tests). src/ui/three/player/gamepad-input.ts polls (33 ms) only while Walk_Mode lives and a pad is connected; toast "Controller connected" once per session (en.json walk.pad.connected, also announced by the toast). B sends Escape to the focused element only while a dialog is open; with a dialog open the pad does not walk, search or nudge. Reduced motion: a direction press is one step (stepOnce).
- Test: walk.spec 'a controller walks, searches...' fakes navigator.getGamepads; passes in chromium-3d.

## Round 3, step 1: the bats fly (Dec 4)
- Cause: House_3D's `ambientDecor` option defaulted to off and no game screen set it, so `art.update` (bats, clouds, fog, candle flicker) never ran. It now defaults to on (the art gallery still passes its own choice).
- In the hero and exterior views the decor never pauses (`applyDecor` pauses only in the room view); room views keep the 8 s idle pause. Reduced motion keeps the still picture.
- New mirror attribute `data-bat-x` (sum of the bats' x and z) for tests. e2e: title-orbit has a bats-move spec and a reduced-motion bats-still spec; both pass. night-3d idle spec passes (loop idles).
- Tests: tsc clean; title-orbit (4), night-3d idle pass in chromium-3d.

## Round 3, step 2: smoother title and loading (Dec 4)
- Measured (temporary spec, removed) in chromium-3d with `--use-angle=d3d11` on the RTX 4060 (ANGLE D3D11), 1280x800, rAF intervals, other lanes' browsers running. Before: during the Loading_Screen one 1.4 s stall (first-frame shader compile) and a 200 ms hitch as it closed; 5 s after: p50 16.7 ms, 1 frame over 34 ms. After: a 0.9 to 1.3 s compile stall still occurs behind the Loading_Screen (the headless build has no KHR_parallel_shader_compile, so `compileAsync` blocks), and after it closes 0 frames over 34 ms in the cleanest run; two noisy runs showed 2 to 5 frames of 50 to 83 ms and one quality step (high to medium or low), the machine was loaded by other lanes. Not measured: the Radeon 780M (no system changes allowed).
- Changes: the first draw waits for `renderer.compileAsync` (3 s cap) so the stall happens behind the loading screen and not in the quality sampler; the sway clock starts at the first drawn frame and eases in from zero speed over 1.5 s (`heroClock`, unit test added); on the hero and exterior views the moon's shadow map is redrawn every 6th frame while the loop runs (`shadowMap.autoUpdate` off); while the camera is claimed (Walk_Mode, Creator_Stage) the ground fog stays still, because the bats and fog now run there and a drifting fog plane pushed the creator stage to 155 draw calls (budget 150).
- Not done: `matrixAutoUpdate = false` on static parts. The cost on a slow GPU is draw calls and fill rate, not matrix updates (a few hundred nodes), and the cutaway walls and figures move, so a freeze risks stale parts. The post pass and pixel ratio already follow the quality level. The quality controller only steps down, once per warm-up window (no up and down), so it cannot yo-yo.
- Tests: tsc, Vitest (1339), build; chromium-3d title-orbit (4), night-3d (14), hunt-answer, creator-stage (7) pass.
- Blocker: walk.spec `Shift walks about 1.6 times faster` fails (slow speed measures 0: the player stays at x 6.5 in the kitchen). It also fails on the merge commit from main before this round's changes, so it is not caused by them; not fixed. The other 14 walk specs pass.

### r3 fix: Shift walk spec
Cause: a test assumption, not a game bug. Walking works; in headless software GL the Player moved only about 0.5 units in 900 ms from the kitchen start (slow frames), so the x-only measure read 0 or hit a wall. The spec now goes to the Garage (open floor) and compares floor distance (x and z) per ms, ratio check 1.25 kept. No UI change, so no Review_Pass; no safety text touched.

### last: walking feel
- Only the Player's figure moves and turns now (its own center, in the scene, not in the family group). Other members and pets leave the family group and live in the house: src/sim/companions.ts picks a point every 4 to 8 s (seeded) in the room or a neighbouring room through findPath, walks at 1.1 units/s, hops and turns to the Player within 1.2 units (once per 10 s). Still under reduced motion. Everything is put back on dispose. The family's shared floor shadows are hidden during the walk; the Player and up to 5 companions get their own disc.
- Doorways: WallLifter.keepVisible keeps the partition of a doorway within 1.5 units shown; markers.ts draws a glowing floor ring at each exit of the current room (steady under reduced motion). roomExits and nearbyExitWalls in src/sim/walk-camera.ts.
- Tests: Vitest (companions, walk-camera exits), tsc, build pass. Walk e2e after 16:15. No safety text touched; no screenshots taken (video recording).
- walk.spec (chromium-3d, 1 worker): 15 of 15 pass.
