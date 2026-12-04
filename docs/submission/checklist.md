# Submission checklist: Kiroween 2026

Deadline: **Fri Dec 4, 2026, 2:00 pm PT.** Category: **Costume Contest** ("a haunting user interface that's polished and unforgettable").

Status as of the game-mode merge (Dec 4, about 13:30 EST). **Done** means the file in the repo is final. **OPEN** means the owner or the coordinator still has to act.

## 1. Blocking decisions for the owner

| # | Decision | Why it matters | Options |
|---|---|---|---|
| D1 | Screenshots in the repo | `art-direction.md` says Review_Pass screenshots never go into version control. The README needs images for judges. The README has no screenshot section until this is decided. | (a) Keep judge screenshots in `docs/submission/screenshots/` as an explicit exception. (b) Link the images from the live site instead. Choose (a) only if you accept the exception. **OPEN** |
| D2 | Hackathon start date | The repo's first commit is 2026-12-02 00:47 (local). Pre-existing work must be disclosed. | Read the Kiroween rules. If the start date is later than the first commit, say in the Devpost text which parts were planned before the start. **OPEN** |
| D3 | The "shared lock" | Lane E's log mentions an e2e lock. The repo does not define it. | Ask what it is before describing it in the video or the Kiro account. **OPEN** |
| D4 | Vibe mode | The logs do not say whether some work ran in vibe mode. | Confirm before writing that any part was vibe-coded. **OPEN** |

## 2. Devpost fields

| Field | Value | Where | Status |
|---|---|---|---|
| Project name | Zombie-Ready | `devpost.md`, title | Done |
| Tagline | Would your family survive 72 hours? | `devpost.md`, top line | Done |
| Category | Costume Contest | Devpost form. The category is the owner's entry. | OPEN (owner, on the form) |
| Built with | Kiro, TypeScript, Vite, three.js, Vitest, fast-check, Playwright, axe-core, Netlify | Devpost "built with" tags. Versions are in the README credits table. | OPEN (owner, on the form) |
| Description, sections | Inspiration, What it does, How we built it, Challenges we ran into, Accomplishments that we're proud of, What we learned, What's next | `devpost.md` | Done |
| Demo video | 2:40, at most the limit on the Kiroween rules page | `video-script.md`. Upload it, then paste the link into `devpost.md` at `<!-- VIDEO_URL -->`. | OPEN (recording) |
| Live URL | https://zombie-ready-72h.netlify.app | `devpost.md`, `README.md` | Filled in. The site must be redeployed from the merged build before judging (section 4). |
| Public repository | https://github.com/kadiralpay08/zombie-ready (the `origin` remote) | `devpost.md`, `README.md` | Filled in. Make sure the repository is public on GitHub. |
| Open-source license | MIT, in `LICENSE` at the repo root | `LICENSE` | Done |
| `.kiro` folder in the repo | Present on `main`: `.kiro/specs/`, `.kiro/steering/`, `.kiro/hooks/`, `.kiro/agents/`, `.kiro/settings/mcp.json` | Check with `git ls-files .kiro` after the merge. | Done (files on `main`) |
| Write-up for judges | `how-we-used-kiro.md` | Section 11 covers the game-mode lanes. Link it from the Devpost text or the README. | Done |

## 3. Repository and README

| Item | Status | Where |
|---|---|---|
| README replaced by the draft | Done. `README.md` now has the game-mode text, the live and repo URLs and the How to play keys. | `README.md` |
| Placeholders resolved | Done, except the screenshots (D1). No `IN PROGRESS` or `PLANNED` markers and no HTML comments remain. | `README.md` |
| Every credit kept | Done. Vite, TypeScript, Vitest, fast-check, Playwright, axe-core, @types/node, three.js (with its full MIT notice), @types/three, Griffy, Atkinson Hyperlegible, Ready.gov. | `README.md` credits table, `docs/assets.md` |
| New credits | Background music is composed in code and played with Web Audio. No audio file is shipped. Credited in `README.md`. | `README.md` "Sound and music", `docs/assets.md` |
| FEMA and NWS data | Not in the build. Credited as Phase 2 only. | `README.md` |
| Unofficial notice | In the README and in the app header | `README.md`, `src/ui/app.ts` |
| Safety advice from the guidance file only | Checked by the guidance-auditor agent and by the tests | `.kiro/agents/guidance-auditor.json`, `docs/official-guidance.md` |
| No secrets or local files in git | `.playwright-mcp/`, `test-results/`, `.netlify/`, `.env` are ignored. | `.gitignore`, `git ls-files` |
| The `docs/` folder | Present: `official-guidance.md`, `scenario-brief.md`, `progress-log.md`, `progress-log/lane-*.md`, `blockers.md`, `assets.md`, `submission/` | `docs/` |

## 4. Live site and the merge

| Item | Status | Where |
|---|---|---|
| Lane branches merged to `main` | Done for the game-mode lanes B, C, D, E and F (Dec 4). | `git log main --oneline` |
| Full gate green | OPEN (coordinator). `npm run build`, `npm test` and the full `npm run test:e2e` with every Playwright project. | `tech.md` |
| Performance check on the integrated AMD Radeon 780M | OPEN. Run alone, after the other lanes stop. | `docs/progress-log.md` |
| Netlify deploy and HTTP 200 check | OPEN (coordinator). `netlify deploy --prod --build`, then check https://zombie-ready-72h.netlify.app and the 3D proof at `/?proof=3d`. | `netlify.toml` |
| Live site shows the merged build | OPEN until the deploy above. | `docs/progress-log.md` |

## 5. Video

| Item | Status | Where |
|---|---|---|
| Script, shot list and tips | Done. Copied from the Video plan in `SUBMIT-NOW.md`. | `video-script.md` |
| Recordings at 1280 by 800 and one insert at 390 by 844 | OPEN (owner). Record after the deploy. | `video-script.md`, "Before recording" |
| No third-party logos in frame | OPEN (owner). Check every frame, including browser chrome and the terminal. | `video-script.md` |
| No third-party music | Done. The game's music and sounds are made in code. Do not add outside music. | `README.md` |
| Upload and link | OPEN (owner). | `devpost.md`, `<!-- VIDEO_URL -->` |

## 6. Screenshots

| Screen | Status |
|---|---|
| Title, household, night, result, Field Manual | OPEN. Blocked by D1. Take each at 1280 by 800, and the household and night at 390 by 844 as well. |

## 7. Game-mode features on `main`

| Feature | Lane | Status |
|---|---|---|
| Loading screen with Ready.gov tips, title screen, HUD bar, toasts, HUD panels | B | Merged |
| Character select in the 3D world, with the look and traits panel and add members | C | Merged |
| Supplies hunt with walk, search prompt, popup and "Rooms & spots" panel | D | Merged |
| Camera that follows the player, and walls that fade | E | Merged |
| Night as popup cards, top HUD, end screen | F | Merged |
| Background music (composed in code) | F (soundtrack spec) | Merged |
| FEMA National Risk Index and NWS alerts | none | Not started. Phase 2. |

## 8. Last checks before submitting

- The Devpost text has no hype words, and every number matches a file in the repo.
- The video is under the limit on a stopwatch.
- The README renders on GitHub, with no `<!-- ... -->` placeholders left that the judges would see.
- The repo is public, and the `.kiro` folder is visible on GitHub.
- The live URL returns HTTP 200 and the first screen shows the unofficial notice.
- The submission is sent before **Fri Dec 4, 2026, 2:00 pm PT**.
