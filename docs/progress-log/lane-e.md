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

## Blockers

None so far.
