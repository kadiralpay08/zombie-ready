# Blockers

Open problems that stopped a task, or questions that need a decision. Each entry names the task, what went wrong and what was done instead.

## Open

- **Offline precache not yet set up (game-feel 17.3):** the repo has no service worker or `vite-plugin-pwa`; that is main-spec Phase 2 task 23.1. Until then, offline use is not available. The build does copy `griffy-latin-400.woff2`, the Atkinson fonts and the licenses into `dist/fonts/`, and a unit test checks that every file in `public/` is in `docs/assets.md` and every WOFF2 is used by `fonts.css`. When task 23.1 lands it must precache `/fonts/*.woff2` (all globbed from `public/`) and add an offline e2e test.
- **Axe Night_Stage e2e tests time out under parallel load (showtime 1.2):** on the first full `npm run test:e2e` run, "Night_Stage: event card, decision card…" and "Night_Stage: Go_Bag_Game and its report" in `tests/e2e/axe.spec.ts` hit the 90 s test timeout. The Go_Bag test passed alone in 15 s, and the next full run passed 118 of 118. Task 1.2 changed no `src/` or e2e file, so this is load-related flakiness. The fix is the one used for the candle test: a longer per-test timeout for these slow axe scans. Not changed here because it is outside task 1.2.
- **Candle 1280 px e2e failed once under parallel load (showtime 1.5):** on the first full `npm run test:e2e` run, `tests/e2e/candle.spec.ts` "the candle matches each card's meter and shows Low and Out at 1280 px" failed. It passed alone (4 of 4), and the next full run passed 118 of 118. Tasks 1.5 to 1.11 changed no `src/ui` or e2e file, so this is the same load-related flakiness as above. A longer per-test timeout would likely fix it. Not changed here because it is outside these tasks.

## Resolved

- **Candle reduced-motion e2e timed out once under parallel load (game-feel 17.3):** the test now has a 120 s timeout and a 15 s click timeout. The full e2e run passed afterwards.

- **Task 1.1, Netlify and Node 26:** `netlify.toml` sets `NODE_VERSION = "26"`. **RESOLVED (deploy):** the site is live at https://zombie-ready-72h.netlify.app, deployed with `netlify deploy --prod --build` (build ran with Node 26.13.1 on this machine) and a live check passed with no console errors. Netlify's own remote build image was not exercised, because this site is deployed from the CLI and not from a git-connected build. If the site is later connected to GitHub, confirm that build once. The login wall on new sites was removed for this site only (see progress-log).
- Game-feel 4.1: at 390 px the card area is squeezed on the final zombified card (Wick plus the ending panel). The card still scrolls and nothing overflows horizontally. The smaller ending text did not apply (the heading style wins); fix in the restyle task 6.1. **RESOLVED in task 6.1:** at 390 px the family row and Wick's art step aside on the last card, the ending line and button sit in one compact row with a smaller line (haunted.css), and the card area keeps a 12rem basis. The card still scrolls inside its area when its text is long, which is accepted.

