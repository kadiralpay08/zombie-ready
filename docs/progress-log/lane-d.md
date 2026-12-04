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
