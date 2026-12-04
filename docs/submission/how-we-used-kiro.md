# How we used Kiro

This is the account for the judges. Every path below is in the repository, and every task id appears in a spec file or a progress log.

## At a glance

| Kiro feature | What it is in this repo | Where to look |
|---|---|---|
| Specs | Six specs, EARS-style requirements, design, task lists | `.kiro/specs/` |
| Steering | Four files: product, tech, structure, art direction | `.kiro/steering/` |
| Hooks | `run-related-tests-on-save` (PostFileSave), `audit-comparison` (PostFileCreate) | `.kiro/hooks/` |
| Custom agent | `guidance-auditor`, write access only to `docs/audits/**` | `.kiro/agents/guidance-auditor.json` |
| MCP | Playwright MCP (`@playwright/mcp@latest`) for screenshots | `.kiro/settings/mcp.json` |
| Power | Netlify power, used for the CLI deploy steps | `docs/progress-log.md`, "Netlify deploy" |
| Parallel agents | Five lanes in git worktrees, plus a soundtrack lane | `.kiro/specs/showtime/lanes.md` |

## 1. Spec-driven development

The project started as one spec and grew to six. Each spec holds three files: `requirements.md`, `design.md` and `tasks.md`. The requirements use EARS-style wording. Acceptance criteria use `WHEN ... THE ... SHALL` and plain `SHALL` statements. The counts, taken from the files in the repository:

| Spec | Requirements | Tasks | Status |
|---|---|---|---|
| `zombie-ready` | 23 | 107 task items, 59 checked | Phase 1 done. The later phases are open. |
| `game-feel` | 22 | 79 task items, all checked | Complete. Covers the Night_Stage, decisions, badges, the candle, share image and sound effects. |
| `showtime` | 58 | 152 task items | In progress. The 3D house, the hunt, the characters' quality system and the lanes. |
| `art-pass` (lane D) | 14 | 30 tasks | In progress on branch `lane-d`. |
| `third-person` (lane E) | 22, including round 2 | 30 tasks, plus round 2 | In progress on branch `lane-e`. Round 2 adds the costume catalog and the Night_Choreography. |
| `soundtrack` (lane F) | 12 | 23 tasks | In progress on branch `lane-f`. |

The three main specs hold about 1,900 SHALL statements together.

### The checkpoint

`showtime` has a real decision point. Task 1.13 built a 3D proof at `/?proof=3d`. Task 1.15 deployed it as a Netlify draft and recorded the renderer numbers from the browser. Task 1.16 stopped the work for the owner to decide. The owner kept the 3D track and wrote eight review notes. Those notes became the Checkpoint_Fixes in tasks 3.25 to 3.41. The spec states the stop in Requirement 51, and the progress log entry for task 1.16 records the decision.

### Specs changed while the work ran

- The `showtime` requirements were reworded in place in task 2.2 (the Art_Addendum) and task 2.3.
- Lane D changed showtime Requirement 42.9 (no post-processing) and 44.13 (warm colors). The art-pass spec names each change. `lanes.md` rule 11 allows these changes and says a test failure caused only by one of them is taken to the owner.
- Lane E's round 2 added requirements 15 to 22 to its own spec, after round 1 was done.

## 2. Steering files

| File | What it sets |
|---|---|
| `product.md` | The one question, the simulation rules, the safety rule "never invent quantities", the unofficial notice and the privacy rules. It includes `docs/official-guidance.md` and `docs/scenario-brief.md` with `#[[file:...]]` references, so the source files are read with it. |
| `tech.md` | Stack, the npm scripts, the test rules, the dependency allowlist (three.js 0.187.0 pinned exactly), and the rule that network calls live only in `src/services`. |
| `structure.md` | The folders, which layer may import which, the i18n rule (no hard-coded copy in `src/ui`) and the rule that safety text traces to the guidance file. |
| `art-direction.md` | The palette, shape language, motion limits (600 ms reactions, no screen shake, no more than 3 flashes a second), font choices, and the Review_Pass process: screenshots at 1280 and 390 px, two refinement passes at most. |

The steering rules applied to every lane, and the lane logs cite them. The kitchen cutaway in task 1.13 came from the Review_Pass step in `art-direction.md`: screenshots at both widths, then a concrete fix.

## 3. Hooks

### `run-related-tests-on-save` (PostFileSave)

Defined in `.kiro/hooks/run-related-tests-on-save.json`. When a file in `src/model`, `src/sim`, `src/data` or `src/services` is saved, the hook runs the related Vitest unit and property tests with one non-watch run, and asks the agent to fix the source if a test fails. The progress log shows it working. In task 1.5, it re-ran the related tests after each new pure file. In task 1.13, it re-ran eight test files as soon as `src/sim/house-layout.ts` changed, before the cutaway was wired in.

### `audit-comparison` (PostFileCreate)

Defined in `.kiro/hooks/audit-comparison.json`. It watches `docs/audits/` and compares an IDE audit report and a CLI audit report from the same day. It is paired with the `guidance-auditor` agent below. **Not verified:** the repository has no `docs/audits/` folder on `main`, and no progress entry records a run of this hook. Confirm before quoting it as used.

## 4. The custom agent: guidance-auditor

Defined in `.kiro/agents/guidance-auditor.json`. It audits user-facing safety text in `src/data` and `src/i18n` against `docs/official-guidance.md`. It classifies each problem as MISMATCH, UNSUPPORTED or MISSING-REFERRAL, and it can write only to `docs/audits/**`. Its shell is limited to clock reads (`date`, `Get-Date`). Its purpose is to check the app's safety text against the guidance file, so the check does not depend on someone reading every line by hand. **Not verified:** no audit report exists in the repository. Say that it is configured and ready, not that it has run.

## 5. MCP: Playwright

`.kiro/settings/mcp.json` starts `@playwright/mcp@latest` through `npx`. The progress log records a Playwright MCP run of four households in the zombie-ready phase, with a count-field fix found through it. Most visual review, though, ran through the project's own Playwright scripts. Each Review_Pass saved screenshots at 1280 by 800 and 390 by 844 to `.playwright-mcp/`, which is ignored by git. Examples:

- Lane D's kitchen, exterior and hero-view shots, in `.playwright-mcp/lane-d/`.
- Lane E's character lineup and walk shots, in `.playwright-mcp/lane-e/`.
- The owner-facing draft check for task 1.15, in `.playwright-mcp/draft-1-15-*.png`.

## 6. The Netlify power

The Netlify power gave the order of the CLI steps for the game-feel deploy: status, create the site, then `netlify deploy --prod --build`. The first deploy returned HTTP 401 behind a team login wall. The owner approved turning that wall off for this one site, and the live check then passed with no console errors. The live URL is in the README placeholder and the checklist.

## 7. Vibe work and spec work

The project began in spec mode, and most of the work followed task lists. Some changes did not come from a task. The progress log marks them "request outside the task list". They include the event cards drawn as torn field-manual pages, a playtest round, and disaster-specific guidance sections. **Not verified:** whether these were run in Kiro's vibe mode or from chat, because the logs do not say. Confirm with the owner before writing that they were vibe-coded.

## 8. The parallel build: lanes and worktrees

### Why lanes

The 3D work had more tasks than one agent could run in order. Several tasks could run at once if their files did not overlap. `.kiro/specs/showtime/lanes.md` splits the work that way.

| Lane | Folder | Branch | Port | Spec or role |
|---|---|---|---|---|
| A | `zombie-ready` | `main` | 5173 | Merges everything, runs the full gate, deploys, pushes |
| B | `zombie-ready-lane-b` | `lane-b` | 5174 | Decisions, flashlight and badges, adaptive quality, title and creator screens |
| C | `zombie-ready-lane-c` | `lane-c` | 5175 | Search spots, the hunt, Wick's house, the timeline, the rain budget |
| D | `zombie-ready-lane-d` | `lane-d` | 5176 | Art pass for the 3D house, the dev-only art gallery |
| E | `zombie-ready-lane-e` | `lane-e` | 5177 | Characters, animation, navigation and walk mode, costumes in round 2 |
| F | `zombie-ready-lane-f` | `lane-f` | 5178 | Background music, the soundtrack spec |

Each lane has its own folder and branch, its own `node_modules`, and its own port. Each lane writes only to its own progress log, `docs/progress-log/lane-<x>.md`. Lane A folds those logs into `docs/progress-log.md` at each merge.

### The rules that made it work

- **Own files only.** Rule 1 says a lane edits only the files listed for it. If it needs a change in another lane's file, it writes a request. The request table in `lanes.md` holds those requests with a date, a from-lane, a to-lane and a status.
- **Shared files take additions only.** `en.json`, `tokens.css` and `app.ts` can gain keys, tokens and branches, but no existing line changes. Each lane has its own i18n key prefix, and its own token block with a comment.
- **Waits are git checks.** A task that depends on another lane waits for a commit message. For example, `lanes.md` says task 4.16 waits for `showtime task 3.41:` on `main`. The check is `git log main --grep "^showtime task 3.41:"`. If the commit is not there, the lane stops and reports the wait.
- **One quality system.** `lanes.md` rule 10 says only `src/sim/quality.ts` with `src/ui/three/quality-controller.ts` may measure frames. The art lane's own sampler was removed, and a request in the table asked lane D to read the quality level instead. The request is marked open in the table.
- **Lanes never deploy.** Only lane A deploys, pushes or merges into `main`. Lanes B to F never run `npm run test:perf`, so the frame test runs once, alone, at the final gate.

### An example of a request working

Lane D found that the garage's outside wall, the bathroom partition and the hall hid parts of the art-pass Clutter. Lane A fixed the garage wall in task 3.25. Lane D did not change `house-layout.ts`, which lane A owns. It wrote the request into its log and into `lanes.md`, with the file, the change and the view that failed. That request is one of the open items the owner will see at the next merge.

### The e2e port and the load lessons

- **The port.** Task 3.23 made the port configurable. `E2E_PORT` picks the port, Vite runs with `--strictPort`, and a busy port fails the run instead of moving. The lane brief rule 4 requires each lane to set its own port in the same command.
- **The load.** Five lanes on one laptop slowed the end-to-end suite. Task 1.15 measured the cause: 8 default workers next to the SwiftShader worker and the Vite server on 16 logical CPUs. The default project is now capped at 4 workers, and the full suite went from 8.1 to 5.9 minutes. Three timeouts were raised in the specific tests that needed them. No assertion was weakened.
- **The shared lock.** Lane E's log says it ran its e2e suite "through the shared lock, `--workers=2`", and that one worker did not exit within 300 seconds because of CPU load. **Not verified:** the repository does not define the lock. Ask the owner what the lock is before describing it in the video.

## 9. What worked

- **The Checkpoint.** A real stop with a real decision (keep the 3D track) made the next phase of work smaller and specific.
- **Tests that catch visual mistakes.** The lights-out bug in task 1.12 was a material cache key that left the windows lit. A scene test caught it before any screenshot did.
- **Review_Pass with numbers.** The kitchen occlusion in task 1.13 was found by screenshots and then confirmed by the renderer counters, which fell from 104 draw calls to 87.
- **Resuming interrupted work.** Task 1.12's first run was cut off by a network error and left uncommitted work. The resumed run read `git status` and `git diff`, kept the good files, and committed the result. Lane D's tasks 3.1 to 3.5 were also finished by a resumed agent after a coordinator stop.

## 10. What did not work

- **Parallel load.** Timeouts in tests that had nothing to do with the code, in the default project, under load. See section 8.
- **A worker that did not exit.** Lane E's Playwright run reported one worker that did not exit within 300 seconds. Re-running the one spec alone passed with a clean exit.
- **Renderer limits.** The rain on the integrated GPU is limited by the particle budget. The first 3D proof had 60 raindrops at 1280 pixels, and the owner asked for 600 drops above 480 pixels. That change is in the Checkpoint_Fixes.
- **Shared files.** Some changes that belonged to one lane had to wait for the owner's merge, such as the one-line change in `night.ts` that lane B needs. Those waits are visible in the requests table.

## 11. Game mode, Dec 4

On Dec 4, the owner playtested the showtime build and asked for a full game in place of a checklist with 3D added to it: one full-screen 3D world, with every control drawn as a game HUD over it, and no page scrolling. The game-mode work ran as five Kiro CLI lanes, each in its own git worktree, branch and dev-server port. Each lane owned a set of files, and the shared shell was built to one CSS contract.

| Lane | Branch | What it built |
|---|---|---|
| B | `lane-b` | The Game_Shell: the full-screen scene, the HUD bar, toasts, the Loading_Screen with Ready.gov tips, the title screen, and the Threat, Supplies & Plan and Field Manual panels |
| C | `lane-c` | The Character_Creator in the 3D world: select a family member on the porch, change the look and traits, add members |
| D | `lane-d` | The Supplies_Hunt as a game: walk the house, search spots with a prompt, a popup per item, and the "Rooms & spots" panel for keyboard and screen-reader players |
| E | `lane-e` | The camera and walls: the camera follows the player, and walls between the camera and the player fade away |
| F | `lane-f` | The night as popup cards over the 3D scene, the top HUD bar, and the end screen |

The shell contract came first. Lane B committed the shared classes (`.game-scene`, `.hud-bar`, `.hud-panel`, `.hud-popup`, `.hud-toast` and `.hud-prompt`) and the no-scroll rule in one small commit. The other lanes merged it before their layout work, so they all built to the same names.

Coordination facts:

- **Who did what.** Kiro agents wrote the code, specs, tests and docs. The owner's Kiro IDE agent was the lead lane on Dec 2 and 3. From the night of Dec 3, the Kiro CLI lanes were launched and coordinated from a Claude Code session. That session wrote each lane's brief, merged the lane branches into `main`, ran the full test gate and deployed to Netlify. The owner playtested the builds and set the direction.
- **The models.** The Kiro CLI lanes ran on Claude Sonnet 5.5 and Claude Haiku 5.5.
- **The rules.** Each lane got a brief with its own files, its own port, a commit message format and a hard stop time. Lanes edited only their own files. Shared files, such as the i18n file and the design tokens, took additions only. Only the coordinator merged into `main` and deployed.
- **The records.** Each lane wrote its own progress log under `docs/progress-log/`. The lane briefs themselves were written in a scratch folder outside the repository, so they are not in the repo.
- **The test gate.** At 13:10 on Dec 4, the merged lane C tree had 1,327 Vitest tests in 137 files, all passing. The Playwright suite had 177 tests across the default and 3D projects, before the last additions made that day.

## Commands the judges can run

```sh
npm install
npm test                          # Vitest unit and property tests
npm run test:e2e                  # Playwright end-to-end tests
npm run build                     # type-check, build and the Three_Chunk size check
```

The 3D proof is at `/?proof=3d` on the Netlify draft linked in the checklist.
