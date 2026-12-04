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

## Blockers

None so far.
