# Blockers

Open problems that stopped a task, or questions that need a decision. Each entry names the task, what went wrong and what was done instead.

## Open

None.

## Resolved

- **Task 1.1, Netlify and Node 26:** `netlify.toml` sets `NODE_VERSION = "26"`. Netlify's build docs say the build image can install any Node version that nvm can install (default 24), so Node 26 is supported. Not yet confirmed by a real Netlify deploy.
- Game-feel 4.1: at 390 px the card area is squeezed on the final zombified card (Wick plus the ending panel). The card still scrolls and nothing overflows horizontally. The smaller ending text did not apply (the heading style wins); fix in the restyle task 6.1. **RESOLVED in task 6.1:** at 390 px the family row and Wick's art step aside on the last card, the ending line and button sit in one compact row with a smaller line (haunted.css), and the card area keeps a 12rem basis. The card still scrolls inside its area when its text is long, which is accepted.
