# Submission checklist: Kiroween 2026

Deadline: **Fri Dec 4, 2026, 2:00 pm PT.** Category: **Costume Contest** ("a haunting user interface that's polished and unforgettable").

Work through this in order. The "Where" column names the file or the place that holds the answer. Items marked **OPEN** are not done yet.

## 1. Blocking decisions for the owner

| # | Decision | Why it matters | Options |
|---|---|---|---|
| D1 | Screenshots in the repo | `art-direction.md` says Review_Pass screenshots never go into version control. The README needs images for judges. | (a) Keep judge screenshots in `docs/submission/screenshots/` as an explicit exception. (b) Link the images from the live site instead. Choose (a) only if you accept the exception. |
| D2 | Hackathon start date | The repo's first commit is 2026-12-02 00:47 (local). Pre-existing work must be disclosed. | Read the Kiroween rules. If the start date is later than the first commit, say in the Devpost text which parts were planned before the start. |
| D3 | The "shared lock" | Lane E's log mentions an e2e lock. The repo does not define it. | Ask what it is before describing it in the video or the Kiro account. |
| D4 | Vibe mode | The logs do not say whether some work ran in vibe mode. | Confirm before writing that any part was vibe-coded. |

## 2. Devpost fields

| Field | Value | Where |
|---|---|---|
| Project name | Zombie-Ready | `README-draft.md`, title |
| Tagline | Would your family survive 72 hours? | `devpost.md`, top line |
| Category | Costume Contest | Devpost form. The category is the owner's entry. |
| Built with | Kiro, TypeScript, Vite, three.js, Vitest, fast-check, Playwright, axe-core, Netlify | Devpost "built with" tags. Versions are in the README credits table. |
| Description, sections | Inspiration, What it does, How we built it, Challenges we ran into, Accomplishments that we're proud of, What we learned, What's next | `devpost.md` |
| Demo video | 2:42, at most 2:45, and at most 3 minutes for the judges | `video-script.md`. Upload it, then paste the link into `devpost.md` at `<!-- VIDEO_URL -->`. |
| Live URL | https://zombie-ready-72h.netlify.app | Stale until lane A deploys the merged build (see section 4). Replace `<!-- LIVE_URL -->` after the deploy. |
| Public repository | https://github.com/kadiralpay08/zombie-ready (the `origin` remote) | Make sure the repository is public on GitHub. Replace `<!-- REPO_URL -->`. |
| Open-source license | MIT, in `LICENSE` at the repo root | `LICENSE` |
| `.kiro` folder in the repo | Present on `main`: `.kiro/specs/`, `.kiro/steering/`, `.kiro/hooks/`, `.kiro/agents/`, `.kiro/settings/mcp.json` | Check with `git ls-files .kiro` after the merge. The lane branches carry the soundtrack and art-pass specs. |
| Write-up for judges | `how-we-used-kiro.md` | Link it from the Devpost text or the README. |

## 3. Repository and README

| Item | Status | Where |
|---|---|---|
| README replaced by the draft | **OPEN.** Copy `docs/submission/README-draft.md` to `README.md` after the lane merges, then fix the placeholders. | `README.md` |
| Placeholders resolved | **OPEN.** `<!-- LIVE_URL -->`, the screenshot lines, and the `IN PROGRESS` and `PLANNED` comments. Delete a comment only when its item is on `main`. | `README-draft.md` |
| Every credit kept | Vite, TypeScript, Vitest, fast-check, Playwright, axe-core, @types/node, three.js (with its full MIT notice), @types/three, Griffy, Atkinson Hyperlegible, Ready.gov. The full three.js MIT text is in the current `README.md`. Copy it across. | Current `README.md` credits table, `docs/assets.md` |
| New credits when they merge | Background music (lane-f), any new library, the FEMA and NWS data sources, if they ship | `README.md` credits table, `docs/assets.md` |
| Unofficial notice | In the README and in the app header | `README-draft.md`, `src/ui/app.ts` |
| Safety advice from the guidance file only | Checked by the guidance-auditor agent and by the tests | `.kiro/agents/guidance-auditor.json`, `docs/official-guidance.md` |
| No secrets or local files in git | `.playwright-mcp/`, `test-results/`, `.netlify/`, `.env` are ignored. No PNG is tracked today. | `.gitignore`, `git ls-files` |
| The `docs/` folder | Present: `official-guidance.md`, `scenario-brief.md`, `progress-log.md`, `progress-log/lane-*.md`, `blockers.md`, `assets.md`, `submission/` | `docs/` |

## 4. Live site and the merge

| Item | Status | Where |
|---|---|---|
| Lane branches merged to `main` | **OPEN.** Lane B, C, D and E gates must be green. Lane A merges them in tasks 3.41, 3.22 and 7.19. | `.kiro/specs/showtime/lanes.md` |
| Full gate green | **OPEN.** `npm run build`, `npm test` and `$env:E2E_PORT=5173; npm run test:e2e` with every Playwright project. | `tech.md`, `lanes.md` rule 9 |
| Performance check on the integrated AMD Radeon 780M | **OPEN.** Task 7.18, run alone, after the other lanes stop. | `lanes.md` rule 13 |
| Netlify deploy and HTTP 200 check | **OPEN.** `netlify deploy --prod --build`, then check the live URL and the 3D proof at `/?proof=3d`. | `netlify.toml` |
| Live site still shows the pre-3D build | Yes, today. The 3D house, the characters and the hunt are not on the live site. | `docs/blockers.md`, `docs/progress-log.md` task 1.15 |
| Draft URL for the video | The 3D proof draft is at a Netlify draft URL from task 1.15. Make a fresh draft after the merge. | `docs/progress-log.md` task 1.15 |

## 5. Video

| Item | Status | Where |
|---|---|---|
| Script and timings | Done. Target 2:42. | `video-script.md` |
| Recordings at 1280 by 800 and one insert at 390 by 844 | **OPEN.** Record after the merge. | `video-script.md`, "Before you record" |
| No third-party logos in frame | **OPEN.** Check every frame, including browser chrome and the terminal. | `video-script.md` |
| No third-party music | Sound effects are synthesized in the app. Do not add outside music. | `README-draft.md` credits |
| Upload and link | **OPEN.** | `devpost.md`, `<!-- VIDEO_URL -->` |

## 6. Screenshots for the README

| Screen | File name in `docs/submission/screenshots/` | Status |
|---|---|---|
| Title | `title.png` | IN PROGRESS. Lane B task 4.17 |
| Household | `household.png` | On main |
| The night, with a card | `night.png` | On main |
| The 3D house | `house-3d.png` | On `main` only at `/?proof=3d`. In the game flow IN PROGRESS. |
| Result and share image | `result.png` | On main |
| Field manual, printed | `manual.png` | On main. Print preview in black and white. |

Take each one at 1280 by 800, and the household and night at 390 by 844 as well. Decision D1 decides where they live.

## 7. Work that is not on `main` yet

Check each item tomorrow morning. The branch and the task id are in the comment in `README-draft.md`.

| Feature | Branch | Task ids |
|---|---|---|
| Title screen, finale screen | `lane-b` | 4.17 |
| Character creator with costumes | `lane-b`, `lane-e` (round 2) | 4.17, lane E tasks 5 and 6 |
| 3D house in the game flow, lights out, storm lightning, the 2D fallback | `lane-c` (3.29 to 3.30 done on the branch), `lane-b` (3.34 to 3.37 done), merge in `main` task 3.41 | 3.29 to 3.33, 3.39, 3.34 to 3.38 |
| Supplies hunt and Wick's house | `lane-c` (5.1, 5.3, 5.7 and 6.1 done on the branch) | 5.12 to 5.19, 5.25 to 5.28, 6.5 open |
| Walk mode with the character and search spots | `lane-e` (third-person 3.1 to 3.7 and 4.1 to 4.7 done on the branch) | round 2 tasks open |
| Art pass for the 3D house | `lane-d` (art-pass 1.1 to 3.5 done on the branch) | later art-pass groups open |
| Background music | `lane-f` | soundtrack tasks 2.2 to 2.7 and later |
| FEMA National Risk Index and NWS alerts | not started | Phase 2 |

## 8. Last checks before submitting

- The Devpost text has no hype words, and every number matches a file in the repo.
- The video is under 2:45 on a stopwatch.
- The README renders on GitHub, with no `<!-- ... -->` placeholders left that the judges would see.
- The repo is public, and the `.kiro` folder is visible on GitHub.
- The live URL returns HTTP 200 and the first screen shows the unofficial notice.
- The submission is sent before **Fri Dec 4, 2026, 2:00 pm PT**.
