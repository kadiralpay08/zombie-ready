# Showtime lanes

This file is the authority on which Lane runs which task of `tasks.md` and owns which file (Requirement 58). The mechanics are in the design section "Lanes and worktrees". Group 1a (tasks 1.1 to 1.16) is complete.

## The three Lanes

| Lane | Folder | Branch | E2E_PORT | Role |
|---|---|---|---|---|
| A | `C:\Users\Kadir Alpay\zombie-ready` | `main` | 5173 | E2E_PORT, lane setup, Checkpoint_Fixes, Group 2, Group 6. Makes every merge into `main` and every Netlify deploy. Runs `npm run test:perf` once, at the final gate. |
| B | `C:\Users\Kadir Alpay\zombie-ready-lane-b` | `lane-b` | 5174 | Group 1b, Group 3, the Finale of Group 5. Never deploys. |
| C | `C:\Users\Kadir Alpay\zombie-ready-lane-c` | `lane-c` | 5175 | Pure Group 4 modules and timeline positions, then (after the Group 2 merge) the Timeline_Track and the Supplies_Hunt screens of Group 4. Never deploys. |

Lane A creates both worktrees in task 3.24, after task 3.23 and after this file and the spec changes are committed on `main`. The older worktrees `zombie-ready-lane-d` and `zombie-ready-lane-e` (branches `lane-d`, `lane-e`) are not part of this spec. No Lane touches them.

## Rules (Requirement 58)

1. **Own files only.** A Lane edits only the files listed for it below. If it needs a change in another Lane's file, it writes the request in its progress entry (and in `docs/blockers.md` if it blocks), and leaves the change to the owner.
2. **Shared_Files take additions only**: new keys, new screen ids, new tokens, new rows. Never rewrite or remove another Lane's content. The Shared_Files are:
   - `src/i18n/en.json`. Each Lane adds keys only under its own prefixes (below). Lane B may also change the values of the `decision.*` keys (task 2.4) and the Beam_Finder `badge.*` description (task 2.12).
   - `src/ui/app.ts` and `src/ui/context.ts` (router, screen ids, nav). Lane C also owns `lockReason` in `app.ts` (task 5.13).
   - `src/ui/styles/tokens.css`. Each Lane adds tokens in its own commented block: `/* Lane A: ... */`, `/* Lane B: ... */`, `/* Lane C: ... */`.
   - `src/ui/styles/index.css` (imports of new style files) and `src/ui/styles/print.css`.
   - The credits of `README.md`.
   - `src/services/app-state.ts`: Lane A adds only the `settings.graphics` check (task 3.14); Lane B owns the version, look, migration and `hunt` parts (task 4.4).
   - `src/ui/store.ts`: Lane A for the graphics setting, Lane C for the Hunt_Answers (task 5.12).
   - `tests/e2e/helpers.ts`, `tests/unit/contrast.test.ts` (one row per new pair) and `docs/blockers.md` (append only).
3. **i18n key prefixes.**
   - Lane A: `quality.*`, `graphics.*`, `stage.*`, `card.*`, `ghost.*`, `night.*`, `weather.*`, `proof.*`, `settings.*`.
   - Lane B: `decision.*`, `badge.*`, `flashlight.*`, `title.*`, `creator.*`, `look.*`, `finale.*`, `household.*`, `survivor.*`, `pet.*`, `flag.*`, `share.*`, `result.*`.
   - Lane C: `hunt.*`, `meeting.*`, `shopping.*`, `spot.*`, `wicksHouse.*`, `timeline.*`, `supplies.*`, `nav.hunt`, `gate.*`.
4. **Named exceptions** (small edits in another Lane's file, allowed only as stated):
   - Lane C, task 5.10: add the one `stageItemProps` call in `buildSceneState` in `src/sim/scene.ts`.
   - Lane C, task 5.13: change the one Next target `ctx.go("threat")` to `ctx.go("hunt")` in `src/ui/screens/household.ts`.
   - Lane C, task 5.15: add one mount line for `hunt-invite.ts` in `src/ui/screens/result.ts`.
   - Lane C, task 5.19: add one mount call each in `src/ui/three/house3d.ts` and `src/ui/components/simple-stage.ts`, and the Stage_Items_Status line in `src/ui/screens/night.ts`.
   - Lane B, task 4.9: add the turntable inputs to `src/sim/render-scheduler.ts`, keeping every existing transition.
5. **Progress.** Lane A writes `docs/progress-log.md`. Lane B writes `docs/progress-log/lane-b.md`, Lane C `docs/progress-log/lane-c.md`, in the entry format of `docs/progress-log.md`. Lane A folds new Lane_Log entries into `docs/progress-log.md` in date order, naming the Lane, at every merge, and never edits a Lane_Log.
6. **Commit after every task**, message `showtime task <id>: <summary>`.
7. **Lanes B and C** end each group with a group-end task: merge `main` into the branch, run `npm run build`, `npm test` and `npm run test:e2e` with the Lane's E2E_PORT (0 failed, 0 skipped), write the Lane_Log entry, commit. Lane A merges only these group-end commits.
8. **Lane A** merges `lane-b` and `lane-c` into `main` after each of its groups (tasks 3.41, 3.22, 7.19, 7.18), keeps both sides' additions in Shared_Files, runs the full gate (`npm run build`, `npm test`, `npm run test:e2e` with `chromium`, `chromium-3d` and `webkit-3d`), and only then deploys with `netlify deploy --prod --build`.
9. **Lanes B and C never deploy**, draft or production, and never run `npm run test:perf`.
10. **`npm run test:perf`** runs only in task 7.18, on Lane A, with no other Lane's test suite or dev server running.
11. **Optional tasks** (marked `*`) are skipped in every Lane.
12. **Own install.** Each worktree has its own `node_modules`, `dist`, `test-results` and `.playwright-mcp`. Every e2e command sets the port in the same line, for example `$env:E2E_PORT=5174; npm run test:e2e`.
13. **Waits.** A wait means: check for the commit `showtime task <id>:` with `git log main --oneline --grep "^showtime task <id>:"` (or on the lane branch). All worktrees share one repository, so every branch is visible. If it is not there, stop and report that the Lane is waiting.

## Status tracking

Each Lane updates task statuses only in its own worktree's `.kiro/specs/showtime/tasks.md` and `tasks.meta.json`. When branches merge (Lane A merging a lane, or a lane merging `main`), conflicts in these two files are resolved by the union of completed statuses: a task completed in any Lane stays completed. In `tasks.meta.json`, keep every entry from both sides; for the same key keep both histories and the passed or completed status.

## Lane A

**Tasks, in order** (required only):
3.23, 3.24, 3.25, 3.26, 3.27, 3.28, 3.29, 3.30, 3.31, 3.32, 3.33, 3.34, 3.35, 3.36, 3.37, 3.38, 3.39, 3.1, 3.4, 3.5, 3.41, 3.7, 3.8, 3.9, 3.11, 3.12, 3.13, 3.14, 3.16, 3.17, 3.20, 3.40, 3.22, 7.1, 7.6, 7.8, 7.9, 7.10, 7.11, 7.19, 7.12, 7.13, 7.14, 7.18

**Waits:**
- 3.22 waits for Lane B's 4.18 and Lane C's 5.26.
- 7.18 waits for Lane B's 6.9 and Lane C's 5.25.
- 3.41 and 7.19 do not wait; they merge whatever group-end commits exist.

**Owns:**
- Root and tooling: `e2e-port.ts`, `playwright.config.ts`, `playwright.perf.config.ts`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `netlify.toml`, `index.html`, `scripts/**`, `.kiro/steering/tech.md`, `.kiro/specs/showtime/lanes.md`, `docs/progress-log.md`, `docs/assets.md`, the non-credit parts of `README.md`.
- `src/sim/`: `verdict.ts`, `label.ts`, `scene.ts`, `scene-mirror.ts`, `lighting.ts`, `lightning.ts`, `quality.ts`, `weather.ts`, `camera.ts`, `render-scheduler.ts`, `renderer-choice.ts`, `house-layout.ts`, `room-props.ts`.
- `src/model/look.ts` until the merge of task 3.41 (task 3.4 only); Lane B owns it after that.
- `src/ui/three/**` except `creator-preview.ts` (Lane B) and `items3d.ts` (Lane C).
- `src/ui/components/`: `house-view.ts`, `simple-stage.ts`, `stage.ts`, `room-list.ts`, `graphics-setting.ts`, `weather-layer.ts`, `settings-panel.ts`, `ghost-guide.ts`, `candle.ts`, `clock.ts`, `decision-card.ts`, `go-bag.ts`, `sound.ts`, `sound-plan.ts`, `sources.ts`, `storage-controls.ts`; `avatars.ts` until the Group 2 merge (task 3.22); `timeline-track.ts` from its creation in task 3.9 until the Group 2 merge.
- `src/ui/screens/night.ts`, `src/ui/svg/art.ts`, `src/ui/svg/rooms.ts`, `src/ui/format.ts`, `src/ui/dom.ts`, `src/ui/focus.ts`, `src/ui/live-region.ts`, `src/ui/proof-entry.ts` (removed in 3.11).
- Styles: `stage.css`, `house3d.css`, `proof.css`, `layout.css`, `haunted.css`, `candle.css`, `ghost.css`, `decision.css`, `gobag.css`, `settings.css`, `base.css`, `fonts.css`.
- Tests: `tests/e2e/3d/**`, `tests/perf/**`, `tests/unit/e2e-port.test.ts`, `tests/unit/storm-sky.test.ts`, `tests/unit/perf-gpu.test.ts`, `tests/unit/layers.test.ts`, `tests/unit/check-three-chunk.test.ts`, the unit and property tests of the Lane A modules above, and the existing specs that task 3.17 adapts (`flows`, `accessibility`, `night-stage`, `decision-card`, `decision-helpers`, `live-rerun`, `ghost-guide`, `avatars`, `proof-fallback`).
- After task 7.18 starts (every Lane finished and merged), Lane A may edit any file.

## Lane B

**Tasks, in order** (required only):
2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.12, 2.14, 4.16, 4.1, 4.4, 4.18, 4.17, 4.7, 4.8, 4.9, 4.11, 4.15, 6.6, 6.9

**Waits:**
- 4.16 waits for Lane A's 3.41 on `main`.
- 4.17 waits for Lane A's 3.22 on `main`. Tasks 4.7 to 6.9 need the House_View, House_3D and card fixes of Group 2, so they come after 4.17.

**Owns:**
- `.kiro/steering/art-direction.md`, `.kiro/specs/zombie-ready/requirements.md`, `.kiro/specs/game-feel/requirements.md`, `docs/progress-log/lane-b.md`.
- Decisions: `src/data/decisions.json`, `src/data/decision-schedule.json`, `src/data/loaders/decisions.loader.ts`, `src/sim/selection.ts`, `src/sim/decisions.ts`, `tests/fixtures/pinned-decisions.json`, `tests/unit/decision-content.test.ts`, `tests/unit/data/decisions-*.test.ts`, the property tests of Properties 10 to 13.
- Flashlight and badges: `src/ui/components/flashlight.ts`, `src/ui/components/still-kit-choice.ts`, `src/sim/flashlight.ts`, `src/sim/badges.ts`, `src/ui/styles/flashlight.css`, `tests/unit/badges.test.ts`.
- From task 4.16: `src/model/look.ts`, `src/model/household.ts`, `src/services/export-import.ts`, the Lane B parts of `src/services/app-state.ts`, `tests/fixtures/` state builders and the version 1 fixture, `tests/unit/model/look.test.ts`, `tests/unit/model/household.test.ts`, `tests/unit/services/**`.
- From task 4.17: `src/ui/components/title-screen.ts`, `creator-card.ts`, `look-controls.ts`, `finale.ts`, `avatars.ts`, `share-card.ts`, `share-layout.ts`, `src/ui/three/creator-preview.ts`, `src/ui/screens/household.ts`, `src/ui/screens/result.ts`, and the styles `title.css`, `creator.css`, `finale.css` (new), `avatars.css`, `share.css`, `rewards.css`, `identity.css`.

## Lane C

**Tasks, in order** (required only):
5.1, 5.3, 5.7, 6.1, 5.26, 5.27, 5.10, 5.28, 6.5, 5.12, 5.13, 5.14, 5.15, 5.16, 5.17, 5.18, 5.19, 5.25

**Waits:**
- 5.27 waits for Lane A's 3.41 on `main` (5.10 needs `src/sim/scene.ts`).
- 5.28 waits for Lane A's 3.22 on `main`. The Timeline_Track and every Supplies_Hunt screen (6.5, 5.12 to 5.19) come after it (Requirement 28.16). Task 5.12 also needs Lane B's 4.4, which arrives with the same merge.

**Owns:**
- `docs/progress-log/lane-c.md`.
- `src/data/search-spots.json`, `src/data/loaders/search-spots.loader.ts`, `src/data/catalogs.ts`.
- `src/sim/hunt.ts`, `src/sim/wicks-house.ts`, `src/sim/stage-items.ts`, `src/sim/timeline.ts`.
- From task 5.28: `src/ui/components/timeline-track.ts`, `src/ui/components/hunt.ts`, `src/ui/components/hunt-invite.ts`, `src/ui/screens/hunt.ts`, `src/ui/screens/supplies.ts`, `src/ui/screens/threat.ts`, `src/ui/svg/item-props.ts`, `src/ui/three/items3d.ts`, and the styles `hunt.css` and `timeline.css` (new).
- Tests: the unit and property tests of the Lane C modules above, and the e2e specs it adapts in task 5.13 (listed in its Lane_Log).

## How to start Lane B / Lane C

Lane A runs in the original Kiro window on `C:\Users\Kadir Alpay\zombie-ready`. After Lane A has finished task 3.24, open a new Kiro window for each other Lane: **File > Open Folder** on the worktree folder, then give the agent the prompt below.

### Lane B prompt

Open folder: `C:\Users\Kadir Alpay\zombie-ready-lane-b`

```text
You are the orchestrator for Lane B of the showtime spec, and only Lane B. This window is the git worktree C:\Users\Kadir Alpay\zombie-ready-lane-b on the branch lane-b.

1. Read .kiro/specs/showtime/lanes.md, requirements.md, design.md and tasks.md in this worktree. lanes.md is the authority on your tasks, files and waits.
2. Run only the Lane B task ids from lanes.md, in that order: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.12, 2.14, 4.16, 4.1, 4.4, 4.18, 4.17, 4.7, 4.8, 4.9, 4.11, 4.15, 6.6, 6.9. Skip every task marked with * (optional). Skip any task that is already marked completed.
3. Run each task through the spec task tools, one at a time, with tasksFilePath set to C:\Users\Kadir Alpay\zombie-ready-lane-b\.kiro\specs\showtime\tasks.md, and update statuses only in this worktree's tasks.md and tasks.meta.json.
4. Every end-to-end run sets the port in the same command: $env:E2E_PORT=5174; npm run test:e2e (or npx playwright test ... with the same prefix). Never use port 5173 or 5175.
5. Edit only Lane B files and add only Lane B additions to Shared_Files, under the Lane B i18n prefixes and the Lane B token block, as lanes.md says. Write progress only to docs/progress-log/lane-b.md, never to docs/progress-log.md. Record any change you need in another Lane's file as a request in the Lane_Log.
6. Commit after every task with the message "showtime task <id>: <summary>".
7. At each wait in lanes.md (4.16 waits for "showtime task 3.41:" on main, 4.17 waits for "showtime task 3.22:" on main), check with git log main --oneline --grep "^showtime task 3.41:" (or 3.22). If the commit is not there, stop and report that Lane B is waiting and for which commit. Do not work around a wait.
8. Never deploy (no netlify command of any kind), never run npm run test:perf, never commit to main, and never touch the folders zombie-ready, zombie-ready-lane-c, zombie-ready-lane-d or zombie-ready-lane-e.
9. Stop if a group-end check (2.14, 4.18, 4.15, 6.9) cannot reach 0 failed and 0 skipped tests after fixes in Lane B files, and report the failures.
10. At the end, or when you stop at a wait, report: the task ids completed, the commit hash of each group-end task, the test results, and every open request to another Lane.
```

### Lane C prompt

Open folder: `C:\Users\Kadir Alpay\zombie-ready-lane-c`

```text
You are the orchestrator for Lane C of the showtime spec, and only Lane C. This window is the git worktree C:\Users\Kadir Alpay\zombie-ready-lane-c on the branch lane-c.

1. Read .kiro/specs/showtime/lanes.md, requirements.md, design.md and tasks.md in this worktree. lanes.md is the authority on your tasks, files and waits.
2. Run only the Lane C task ids from lanes.md, in that order: 5.1, 5.3, 5.7, 6.1, 5.26, 5.27, 5.10, 5.28, 6.5, 5.12, 5.13, 5.14, 5.15, 5.16, 5.17, 5.18, 5.19, 5.25. Skip every task marked with * (optional). Skip any task that is already marked completed.
3. Run each task through the spec task tools, one at a time, with tasksFilePath set to C:\Users\Kadir Alpay\zombie-ready-lane-c\.kiro\specs\showtime\tasks.md, and update statuses only in this worktree's tasks.md and tasks.meta.json.
4. Every end-to-end run sets the port in the same command: $env:E2E_PORT=5175; npm run test:e2e (or npx playwright test ... with the same prefix). Never use port 5173 or 5174.
5. Edit only Lane C files and add only Lane C additions to Shared_Files, under the Lane C i18n prefixes and the Lane C token block, plus the named exceptions for Lane C in lanes.md. Write progress only to docs/progress-log/lane-c.md, never to docs/progress-log.md. Record any other change you need in another Lane's file as a request in the Lane_Log.
6. Commit after every task with the message "showtime task <id>: <summary>".
7. At each wait in lanes.md (5.27 waits for "showtime task 3.41:" on main, 5.28 waits for "showtime task 3.22:" on main), check with git log main --oneline --grep "^showtime task 3.41:" (or 3.22). If the commit is not there, stop and report that Lane C is waiting and for which commit. Do not start the Timeline_Track or any Supplies_Hunt screen (6.5, 5.12 to 5.19) before 5.28 is done.
8. Never deploy (no netlify command of any kind), never run npm run test:perf, never commit to main, and never touch the folders zombie-ready, zombie-ready-lane-b, zombie-ready-lane-d or zombie-ready-lane-e.
9. Stop if a group-end check (5.26, 5.25) cannot reach 0 failed and 0 skipped tests after fixes in Lane C files, and report the failures.
10. At the end, or when you stop at a wait, report: the task ids completed, the commit hash of each group-end task, the test results, and every open request to another Lane.
```
