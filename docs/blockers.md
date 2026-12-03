# Blockers

Open problems that stopped a task, or questions that need a decision. Each entry names the task, what went wrong and what was done instead.

## Open

- **Offline precache not yet set up (game-feel 17.3):** the repo has no service worker or `vite-plugin-pwa`; that is main-spec Phase 2 task 23.1. Until then, offline use is not available. The build does copy `griffy-latin-400.woff2`, the Atkinson fonts and the licenses into `dist/fonts/`, and a unit test checks that every file in `public/` is in `docs/assets.md` and every WOFF2 is used by `fonts.css`. When task 23.1 lands it must precache `/fonts/*.woff2` (all globbed from `public/`) and add an offline e2e test.
- **Netlify Node 26** (see Resolved) has still not been confirmed by a real Netlify deploy.

## Resolved

- **Candle reduced-motion e2e timed out once under parallel load (game-feel 17.3):** the test now has a 120 s timeout and a 15 s click timeout. The full e2e run passed afterwards.

- **Task 1.1, Netlify and Node 26:** `netlify.toml` sets `NODE_VERSION = "26"`. Netlify's build docs say the build image can install any Node version that nvm can install (default 24), so Node 26 is supported. Not yet confirmed by a real Netlify deploy.
- Game-feel 4.1: at 390 px the card area is squeezed on the final zombified card (Wick plus the ending panel). The card still scrolls and nothing overflows horizontally. The smaller ending text did not apply (the heading style wins); fix in the restyle task 6.1. **RESOLVED in task 6.1:** at 390 px the family row and Wick's art step aside on the last card, the ending line and button sit in one compact row with a smaller line (haunted.css), and the card area keeps a 12rem basis. The card still scrolls inside its area when its text is long, which is accepted.
