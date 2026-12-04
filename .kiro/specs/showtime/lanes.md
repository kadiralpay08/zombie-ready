# Showtime lanes

> 2026-12-03: tasks 3.29 to 3.33 and 3.39 moved to Lane C, 3.34 to 3.38 to Lane B; Lanes B and C pick this up by merging main (git merge main) before their next task.
>
> 2026-12-03, owner decision (deadline Fri Dec 4, 2 pm PT), to shorten Lane A's critical path: task 3.9 and 3.14 moved to Lane B, 3.8 to Lane C, and 3.12, 3.13 and 3.16 to Lane E. Lane A runs 3.17 on the trial branch `merge-3.22`. Lane B's group-end 4.18 now also covers 3.9 and 3.14; Lane C gets a new group-end `3.8-end`. At 3.41 and 3.22, `webkit-3d` runs only its `@webkit-smoke` subset (rule 9). Lanes B, C and E pick this up by merging main before their next task.

This file is the authority on which Lane runs which task of `tasks.md` and owns which file (Requirement 58). The mechanics are in the design section "Lanes and worktrees". Group 1a (tasks 1.1 to 1.16) is complete.

## The five Lanes

| Lane | Folder | Branch | E2E_PORT | Spec | Role |
|---|---|---|---|---|---|
| A | `C:\Users\Kadir Alpay\zombie-ready` | `main` | 5173 | showtime | E2E_PORT, lane setup, Checkpoint_Fixes 3.25 to 3.28 and 3.40, the rest of Group 2 (3.1, 3.4, 3.5, 3.7, 3.11, 3.17, 3.20) and Group 6. Makes every merge into `main` (of all four other Lanes), every Netlify deploy and every `git push origin main`. Runs `npm run test:perf` once, at the final gate. |
| B | `C:\Users\Kadir Alpay\zombie-ready-lane-b` | `lane-b` | 5174 | showtime | Group 1b, the Checkpoint_Fixes 3.34 to 3.38 (adaptive quality), the Night_Stage card fixes 3.9 and the Graphics_Setting 3.14 of Group 2, Group 3, the Finale of Group 5. Never deploys. |
| C | `C:\Users\Kadir Alpay\zombie-ready-lane-c` | `lane-c` | 5175 | showtime | Pure Group 4 modules and timeline positions, the Checkpoint_Fixes 3.29 to 3.33 and 3.39 (particles, lightning, storm sky, `webkit-3d`), the Simple_Stage 3.8 of Group 2, then (after the Group 2 merge) the Timeline_Track and the Supplies_Hunt screens of Group 4. Never deploys. |
| D | `C:\Users\Kadir Alpay\zombie-ready-lane-d` | `lane-d` | 5176 | `.kiro/specs/art-pass/` | Art pass of House_3D: denser props, floors, wallpaper, exterior, sky, Halloween dressing, post-processing (bloom, grade and vignette, FXAA), Hero_View and the dev-only Art_Gallery. Never deploys. |
| E | `C:\Users\Kadir Alpay\zombie-ready-lane-e` | `lane-e` | 5177 | `.kiro/specs/third-person/` | Character models and animation (Survivors, mobility aids, pets, Wick, the Character_Rig and the Pose_Function), the Nav_Grid and the third-person Walk_Mode with its dev-only playground. Also showtime tasks 3.12 (figures in House3D), 3.13 (Camera_Rig and DOM room and spot lists) and 3.16 (3D accessibility, stacking and print). Never deploys. |

Lane A created the `lane-b` and `lane-c` worktrees in task 3.24. The `lane-d` and `lane-e` worktrees existed before; they now run the art-pass and third-person specs. All five Lanes run through Kiro CLI. Lanes B and C are already running; nobody opens a window or starts an agent for B, C, D or E from this spec.

Lanes D and E keep their task lists, statuses and gates in their own spec folders. Their own task ids are not in showtime's `tasks.md` or its dependency graph. The one exception is Lane E's showtime tasks 3.12, 3.13 and 3.16, which are showtime ids; task 3.22 waits for Lane E's `showtime task 3.16:` commit. No other showtime task waits for Lane D or Lane E.

## preview-local (reference only)

The local branch `preview-local` (worktree `../zombie-ready-preview`) merges `main` at `227bf41` with `lane-b`, `lane-c`, `lane-d`, `lane-e` and `lane-f`. A Kiro CLI integrator resolves the `house3d.ts`, `lights.ts`, `scene-graph.ts` and `three-scene.test.ts` conflicts there. At task 3.41 Lane A may read those merge commits (`git log preview-local --merges`, `git show <hash>`) as a guide to the same conflicts. Lane A never merges `preview-local` into any branch, and no Lane waits for it.

## Rules (Requirement 58)

1. **Own files only.** A Lane edits only the files listed for it below. If it needs a change in another Lane's file, it writes the request in its progress entry and in the "Requests between Lanes" section below (and in `docs/blockers.md` if it blocks), and leaves the change to the owner.
2. **Shared_Files take additions only**: new keys, new screen ids, new tokens, new rows, new guarded branches, new exports. Never rewrite or remove another Lane's content. The Shared_Files are:
   - `src/i18n/en.json`. Each Lane adds keys only under its own prefixes (below). Lane B may also change the values of the `decision.*` keys (task 2.4) and the Beam_Finder `badge.*` description (task 2.12).
   - `src/ui/app.ts` and `src/ui/context.ts` (router, screen ids, nav). Lane C also owns `lockReason` in `app.ts` (task 5.13). Lane D adds the dev-only `?gallery=art` branch and Lane E the dev-only playground branch, each guarded by `import.meta.env.DEV`.
   - `src/ui/styles/tokens.css`. Each Lane adds tokens in its own commented block: `/* Lane A: ... */`, `/* Lane B: ... */`, `/* Lane C: ... */`, `/* Lane D: ... */`, `/* Lane E: ... */`. The blocks Lane D and Lane E added before this rule (the art tokens and Art_Gallery control sizes; "Third-person characters (lane E)") count as their blocks.
   - `src/ui/styles/index.css` (imports of new style files) and `src/ui/styles/print.css`.
   - The credits of `README.md`.
   - `src/services/app-state.ts`: Lane B adds the `settings.graphics` check (task 3.14) and owns the version, look, migration and `hunt` parts (task 4.4).
   - `src/ui/store.ts`: Lane B for the graphics setting (task 3.14), Lane C for the Hunt_Answers (task 5.12).
   - `tests/e2e/helpers.ts`, `tests/unit/contrast.test.ts` (one row per new pair) and `docs/blockers.md` (append only).
   - The House_3D wiring files, owned by Lane A, which Lanes D and E change only by small additive wiring, as their specs and the Lane E showtime tasks state: `src/ui/three/house3d.ts` (Lanes D and E), `src/ui/three/scene-graph.ts` (Lanes D and E), `src/ui/three/materials.ts`, `src/ui/three/primitives.ts` and `src/ui/three/renderer.ts` (Lane D). Defaults and existing exports stay unchanged.
   - `src/ui/components/house-view.ts` (created by Lane A in task 3.7) takes additive wiring from Lane B (task 3.14), Lane C (task 3.8) and Lane E (tasks 3.13 and 3.16) until 3.22, as rule 4 states.
   - `playwright.config.ts` is Lane A's. Lanes D and E each added an inline `E2E_PORT` line before task 3.23 reached their branches; on every merge Lane A keeps its `readE2EPort` version.
3. **i18n key prefixes.**
   - Lane A: `quality.*`, `graphics.*`, `stage.*`, `card.*`, `ghost.*`, `night.*`, `weather.*`, `proof.*`, `settings.*`.
   - Lane B: `decision.*`, `badge.*`, `flashlight.*`, `title.*`, `creator.*`, `look.*`, `finale.*`, `household.*`, `survivor.*`, `pet.*`, `flag.*`, `share.*`, `result.*`. Until 3.22 also `card.*`, `ghost.*`, `night.*` (task 3.9) and `graphics.*` (task 3.14).
   - Lane C: `hunt.*`, `meeting.*`, `shopping.*`, `spot.*`, `wicksHouse.*`, `timeline.*`, `supplies.*`, `nav.hunt`, `gate.*`. Until 3.22 also `stage.*` (task 3.8), except `stage.list.*` and `stage.status.*`.
   - Lane D: `gallery.*` (used in its diff), `art.*`.
   - Lane E: `walk.*` (named in its spec), `player.*`, `character.*`. Until 3.22 also `stage.list.*` (task 3.13) and `stage.status.*` (task 3.16).
   - Keys Lane A added under these prefixes before the hand-over stay; the borrowing Lane adds new keys only.
4. **Named exceptions** (small edits in another Lane's file, allowed only as stated):
   - Lane A, task 3.11: change only the stage mount in `src/ui/screens/night.ts` so the Night_Stage uses HouseView. Lane B resolves any `night.ts` conflict in its own merges of `main`.
   - Lane B, task 3.14: additive wiring in `src/ui/components/house-view.ts` and `src/ui/three/house3d.ts` for the renderer switch, the chunk-failure fallback and Context_Loss. Keep Lane A's existing code.
   - Lane C, task 3.8: one additive change in `src/ui/components/house-view.ts` that registers `simple-stage.ts` as the Simple renderer. Until then HouseView uses today's `stage.ts` as the Simple renderer.
   - Lane E, tasks 3.13 and 3.16: additive wiring in `src/ui/components/house-view.ts` that mounts the room list and the stage status area in the Scene_Panel host, and sets the canvas attributes. `night.ts` is not edited.
   - Lane C, task 5.10: add the one `stageItemProps` call in `buildSceneState` in `src/sim/scene.ts`.
   - Lane C, task 5.13: change the one Next target `ctx.go("threat")` to `ctx.go("hunt")` in `src/ui/screens/household.ts`.
   - Lane C, task 5.15: add one mount line for `hunt-invite.ts` in `src/ui/screens/result.ts`.
   - Lane C, task 5.19: add one mount call each in `src/ui/three/house3d.ts` and `src/ui/components/simple-stage.ts`, and the Stage_Items_Status line in `src/ui/screens/night.ts`.
   - Lane B, task 4.9: add the turntable inputs to `src/sim/render-scheduler.ts`, keeping every existing transition.
   - Lanes D and E: the additive wiring in the House_3D files of rule 2.
5. **Progress.** Lane A writes `docs/progress-log.md`. Lane B writes `docs/progress-log/lane-b.md`, Lane C `docs/progress-log/lane-c.md`, Lane D `docs/progress-log/lane-d.md` and Lane E `docs/progress-log/lane-e.md`, in the entry format of `docs/progress-log.md` (Lanes D and E as their specs state). Lane A folds new Lane_Log entries of all four Lanes into `docs/progress-log.md` in date order, naming the Lane, at every merge, and never edits a Lane_Log.
6. **Commit after every task.** Lanes A, B and C use the message `showtime task <id>: <summary>`. Lanes D and E use their specs' prefixes `lane-d:` and `lane-e:`, except Lane E's showtime tasks 3.12, 3.13 and 3.16, which use `showtime task <id>: <summary>`.
7. **Lanes B and C** end each group with a group-end task: merge `main` into the branch, run `npm run build`, `npm test` and `npm run test:e2e` with the Lane's E2E_PORT (0 failed, 0 skipped), write the Lane_Log entry, commit. The group-ends are 2.14, 4.18, 4.15 and 6.9 on `lane-b`, and 5.26, `3.8-end` and 5.25 on `lane-c`. Lane A merges only these group-end commits of Lanes B and C. Exception for 4.18 and `3.8-end`: a failure in a spec that task 3.17 adapts (`flows`, `accessibility`, `night-stage`, `decision-card`, `decision-helpers`, `live-rerun`, `ghost-guide`, `avatars`, `proof-fallback`), caused only by a Requirement 26 change of task 3.8 or 3.9, does not block the group-end. The Lane lists each such failure (spec, test, cause) in its Lane_Log, and Lane A fixes it in task 3.17 on `merge-3.22`. Every other test stays at 0 failed and 0 skipped. A group-end commit's message starts with `showtime task <id>:` (for example `showtime task 5.26: ...`), never with a merge title such as `Merge branch ...`, because Lane A and the waits of rule 16 find it with `git log --grep "^showtime task <id>:"`.
8. **Lanes D and E** follow the group gates of their own specs (merge `main`, build, tests, Lane_Log entry, commit with "gate" in the message). They have no group-end commits in showtime's sense. At each of its merges Lane A merges the current tip of `lane-d` and `lane-e`. If the full gate then fails because of a Lane D or Lane E change, Lane A merges that lane only up to its newest commit that passed its own gate (`git log lane-d --format="%H %s" -i --grep "gate"`), or leaves it out if it has none, and records which commit it merged and why. At 3.22, `lane-e` must be merged at least up to its `showtime task 3.16:` commit; if Lane E's showtime tasks themselves fail the gate, Lane A records the failure in `docs/blockers.md`, files a request to Lane E and waits for the fix instead of leaving `lane-e` out.
9. **Lane A merges** in tasks 3.41, 3.22, 7.19 and 7.18, on a trial branch `merge-<task id>` made from `main`: `lane-b` and `lane-c` (group-end commits), `lane-d` and `lane-e` (rule 8). It keeps both sides' additions in Shared_Files, resolves conflicts, reconciles the quality system (rule 10), runs the full gate, fast-forwards `main` to the trial branch, deploys with `netlify deploy --prod --build`, checks HTTP 200 on the Live_Site URL, commits the progress entry, and runs `git push origin main`. The full gate is `npm run build`, `npm test` and the e2e run, 0 failed and 0 skipped:
   - At 3.41 and 3.22: `chromium` and `chromium-3d` in full, `webkit-3d` only the `@webkit-smoke` subset: `$env:E2E_PORT=5173; npx playwright test --project=chromium --project=chromium-3d`, then `$env:E2E_PORT=5173; npx playwright test --project=webkit-3d --grep "@webkit-smoke"`.
   - At 7.19 and 7.18: `$env:E2E_PORT=5173; npm run test:e2e` with every Playwright project in `playwright.config.ts` (today `chromium`, `chromium-3d` and `webkit-3d`) in full.
10. **One quality system.** Lane A's `src/sim/quality.ts` with `src/ui/three/quality-controller.ts` is the only code that measures frames and picks the Quality_Level. Lane D's post-processing level is a function of that Quality_Level (for example bloom on at `high` only, no post-processing at `low` or under Simple); Lane D's controller reads the level from `src/sim/quality.ts` and does not measure frames itself. When Lane A merges `lane-d` while Lane D's own sampling is still wired in, Lane A removes that wiring from `house3d.ts` (its own file), feeds Lane D's Post_Pipeline from the Lane A level, and files the matching change inside `src/ui/three/art/**` as a request to Lane D.
11. **Spec changes by Lanes D and E.** The art-pass spec replaces showtime Requirement 42.9 (no post-processing) and adjusts 47.1 (post-processing draws on top of the scene budget) and 44.13 (warm colors). The third-person spec changes 45.1, 45.3, 45.5 to 45.8 and 45.10 inside Walk_Mode only, and 53.4 (the character and walk constants modules). If a showtime test fails after a merge only because of one of these declared changes, Lane A records it in `docs/blockers.md` and asks the owner before changing the test or leaving the lane out.
12. **Lanes B, C, D and E never deploy**, draft or production, never push `main`, never commit to `main`, and never run `npm run test:perf`.
13. **`npm run test:perf`** runs only in task 7.18, on Lane A, alone on the machine: no test suite or dev server of Lane B, C, D or E may be running (no listener on ports 5174 to 5177). Otherwise Lane A stops and reports that it is waiting.
14. **Optional tasks** (marked `*`) are skipped in Lanes A, B and C, and by Lane E in its showtime tasks. Lanes D and E otherwise follow their own specs.
15. **Own install.** Each worktree has its own `node_modules`, `dist`, `test-results` and `.playwright-mcp`. Every e2e command sets the port in the same line, for example `$env:E2E_PORT=5174; npm run test:e2e` (5176 for Lane D, 5177 for Lane E).
16. **Waits.** A wait means: check for the commit `showtime task <id>:` with `git log main --oneline --grep "^showtime task <id>:"` (or on the lane branch). All worktrees share one repository, so every branch is visible. If it is not there, stop and report that the Lane is waiting. The only showtime wait on Lane E is task 3.22 waiting for `showtime task 3.16:` on `lane-e`. No showtime task waits for Lane D.
17. **Hand-over before 3.22.** A Lane that starts a task needing another Lane's commit on `main` (Lane B's 3.14 and Lane C's 3.8 need 3.7; Lane E's 3.12 needs 3.11) first merges `main` into its branch, as part of that task.

## Status tracking

Lanes A, B and C update task statuses only in their own worktree's `.kiro/specs/showtime/tasks.md` and `tasks.meta.json`. Lane E does the same for its showtime tasks 3.12, 3.13 and 3.16 in its worktree. When branches merge (Lane A merging a lane, or a lane merging `main`), conflicts in these two files are resolved by the union of completed statuses: a task completed in any Lane stays completed. In `tasks.meta.json`, keep every entry from both sides; for the same key keep both histories and the passed or completed status.

Lanes D and E track their own tasks only in their own spec folders (`.kiro/specs/art-pass/`, `.kiro/specs/third-person/`). On a merge, Lane A keeps their version of those folders.

## Lane A

**Tasks, in order** (required only):
3.23 (done), 3.24 (done), 3.25 (done), 3.26 (done), 3.27 (done), 3.28 (done), 3.1 (done), 3.4 (done), 3.5, 3.41, 3.7, 3.11, 3.22 (with 3.17 inside it, on `merge-3.22`), 3.20, 3.40, 7.1, 7.6, 7.8, 7.9, 7.10, 7.11, 7.19, 7.12, 7.13, 7.14, 7.18

**Waits:**
- 3.41 waits for Lane B's 2.14 and Lane C's 5.26, because they carry the Checkpoint_Fixes 3.34 to 3.38 and 3.29 to 3.33 and 3.39. It merges `lane-b`, `lane-c`, `lane-d` and `lane-e`, folds Lane C's lightning math from `src/sim/lightning.ts` into `lightingState` in `src/sim/lighting.ts`, runs the gate of rule 9, deploys and pushes. It may read the `preview-local` merge commits as a guide (see "preview-local (reference only)").
- 3.22 waits for Lane B's 4.18 (group-end for 4.1, 4.4, 3.9 and 3.14), Lane C's `3.8-end` (group-end for 5.10 and 3.8) and Lane E's `showtime task 3.16:` on `lane-e`. On `merge-3.22`, once `lane-b` and `lane-c` are merged, Lane A runs task 3.17 and commits it there, then runs the gate.
- 7.18 waits for Lane B's 6.9 and Lane C's 5.25, and for the machine to be free of other Lanes' suites and dev servers before `npm run test:perf` (rule 13).
- 7.19 does not wait; it merges whatever group-end commits exist.
- Apart from 3.22 waiting for Lane E's 3.16, no task waits for Lane D or Lane E; each merge takes what is on `lane-d` and `lane-e` (rule 8).

**Owns:**
- Root and tooling: `e2e-port.ts`, `playwright.config.ts`, `playwright.perf.config.ts`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `netlify.toml`, `index.html`, `scripts/**`, `.kiro/steering/tech.md`, `.kiro/specs/showtime/lanes.md`, `docs/progress-log.md`, `docs/assets.md`, the non-credit parts of `README.md`.
- `src/sim/`: `verdict.ts`, `label.ts`, `scene.ts`, `scene-mirror.ts`, `lighting.ts`, `lightning.ts`, `quality.ts`, `weather.ts`, `camera.ts`, `render-scheduler.ts`, `renderer-choice.ts`, `house-layout.ts`, `room-props.ts`.
- Until the merge of task 3.41, Lanes B and C hold some of these files temporarily for the moved Checkpoint_Fixes (see "Temporary ownership" under Lanes B and C). Lane A does not edit them before 3.41; ownership returns to Lane A with that merge.
- `src/model/look.ts` until the merge of task 3.41 (task 3.4 only); Lane B owns it after that.
- `src/ui/three/**` except `creator-preview.ts` (Lane B), `items3d.ts` (Lane C), `art/**` (Lane D), and `avatar3d.ts`, `wick3d.ts`, `characters/**` and `player/**` (Lane E). `house3d.ts`, `scene-graph.ts`, `materials.ts`, `primitives.ts` and `renderer.ts` stay Lane A's but take the additive wiring of Lanes D and E (rule 2).
- `src/ui/components/`: `house-view.ts`, `simple-stage.ts`, `stage.ts`, `room-list.ts`, `graphics-setting.ts`, `weather-layer.ts`, `settings-panel.ts`, `ghost-guide.ts`, `candle.ts`, `clock.ts`, `decision-card.ts`, `go-bag.ts`, `sound.ts`, `sound-plan.ts`, `sources.ts`, `storage-controls.ts`; `avatars.ts` until the Group 2 merge (task 3.22).
- `src/ui/screens/night.ts`, `src/ui/svg/art.ts`, `src/ui/svg/rooms.ts`, `src/ui/format.ts`, `src/ui/dom.ts`, `src/ui/focus.ts`, `src/ui/live-region.ts`, `src/ui/proof-entry.ts` (removed in 3.11).
- Styles: `stage.css`, `house3d.css`, `proof.css`, `layout.css`, `haunted.css`, `candle.css`, `ghost.css`, `decision.css`, `gobag.css`, `settings.css`, `base.css`, `fonts.css`.
- Tests: `tests/e2e/3d/**` except Lane D's `art-gallery.spec.ts` and Lane E's `walk.spec.ts`, `tests/perf/**`, `tests/unit/e2e-port.test.ts`, `tests/unit/storm-sky.test.ts`, `tests/unit/perf-gpu.test.ts`, `tests/unit/layers.test.ts`, `tests/unit/check-three-chunk.test.ts`, the unit and property tests of the Lane A modules above, and the existing specs that task 3.17 adapts (`flows`, `accessibility`, `night-stage`, `decision-card`, `decision-helpers`, `live-rerun`, `ghost-guide`, `avatars`, `proof-fallback`).
- **Held by other Lanes until the Group 2 merge (task 3.22).** From the start of each task until 3.22, these Lane A files belong to the Lane that runs it, and Lane A does not edit them (except the named exception of rule 4 for task 3.11 and the conflict resolution on `merge-3.22`):
  - Lane B (tasks 3.9 and 3.14): `src/ui/screens/night.ts`, `src/ui/components/stage.ts` (only the pill-row extraction), `src/ui/components/timeline-track.ts` (new in 3.9), `src/ui/components/ghost-guide.ts`, `src/ui/components/decision-card.ts`, `src/ui/components/graphics-setting.ts` (new in 3.14), `src/ui/components/settings-panel.ts`, the styles `stage.css`, `decision.css`, `ghost.css`, `layout.css` and `settings.css`, and the unit tests of these modules.
  - Lane C (task 3.8): `src/ui/components/simple-stage.ts` (new), `src/ui/svg/rooms.ts` (new), `src/ui/components/avatars.ts` (the Cast_Strip avatars), `src/ui/styles/avatars.css`, a new `src/ui/styles/simple-stage.css`, and the unit tests of these modules. `stage.ts` and `svg/art.ts` are read and copied, not edited.
  - Lane E (tasks 3.12, 3.13 and 3.16): `src/ui/three/camera-rig.ts`, `src/ui/components/room-list.ts` (new), a new `src/ui/components/stage-status.ts` (the stage status area), `src/ui/styles/house3d.css`, the figure wiring in `house3d.ts` and `scene-graph.ts`, and the unit tests of these modules.
  - Ownership of all of them returns to Lane A with the merge in task 3.22. After that, `timeline-track.ts` passes to Lane C (task 5.28) and `avatars.ts` to Lane B (task 4.17).
- After task 7.18 starts (every Delivery_Group of Lanes B and C merged), Lane A may edit any file of Lanes B and C. The files of Lanes D and E stay theirs; changes there remain requests.

## Lane B

**Tasks, in order** (required only):
2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.12, 3.34, 3.35, 3.36, 3.37, 3.38, 2.14, 3.9, 4.16, 4.1, 4.4, 3.14, 4.18, 4.17, 4.7, 4.8, 4.9, 4.11, 4.15, 6.6, 6.9

Group-end 2.14 covers Group 1b and the Checkpoint_Fixes 3.34 to 3.38. Lane A merges it in task 3.41. Task 3.9 starts right after 2.14: it does not need 3.7, and 2.14's `git merge main` brings in `capitalizeLabel` of task 3.1. Group-end 4.18 covers 3.9, 4.1, 4.4 and 3.14. Lane A merges it in task 3.22.

**Temporary ownership (tasks 3.34 to 3.38, until Lane A merges them in task 3.41; then it returns to Lane A):**
- `src/sim/quality.ts`, `src/sim/renderer-choice.ts` and their unit and property tests (`tests/unit/sim/quality.test.ts`, `tests/unit/sim/renderer-choice.test.ts`, `tests/property/renderer-choice.test.ts`, the property tests of Properties 33, 38 and 39).
- `src/ui/three/quality-controller.ts`, the quality message and "Try 3D again" UI, `tests/e2e/3d/adaptive-quality.spec.ts` and the Quality_Hold fixture under `tests/e2e/3d/`. i18n keys under `quality.*`.
- Additive wiring only in `src/ui/three/house3d.ts`, `proof.ts` and the proof Scene_Mirror (`data-quality`), where these tasks need it: keep Lane A's existing code. Lane A keeps its version on conflict and re-applies the wiring in task 3.41 if needed.
- Lane D's and Lane E's files stay off limits.

**Temporary ownership (tasks 3.9 and 3.14, until Lane A merges group-end 4.18 in task 3.22; then it returns to Lane A):**
- Task 3.9: `src/ui/screens/night.ts`, `src/ui/components/stage.ts` (move the pill row out, nothing else), the new `src/ui/components/timeline-track.ts`, `src/ui/components/ghost-guide.ts` (the per-card Wick line), `src/ui/components/decision-card.ts`, the styles `stage.css`, `decision.css`, `ghost.css` and `layout.css`, and the `capitalizeLabel` calls in `src/ui/screens/result.ts` (Autopsy and Result). i18n keys under `card.*`, `ghost.*`, `night.*`. The avatar labels of the Cast_Strip are Lane C's (task 3.8).
- Task 3.14: the new `src/ui/components/graphics-setting.ts`, `src/ui/components/settings-panel.ts`, `src/ui/styles/settings.css`, the `settings.graphics` check in `src/services/app-state.ts` (rule 2), the graphics setting in `src/ui/store.ts`, the additive wiring in `house-view.ts` and `house3d.ts` (rule 4), and i18n keys under `graphics.*`.
- The unit tests of these modules. The e2e specs that task 3.17 adapts stay Lane A's (rule 7 exception).

**Waits:**
- 4.16 waits for Lane A's 3.41 on `main`.
- 3.14 waits for Lane A's 3.7 on `main` (`git log main --oneline --grep "^showtime task 3.7:"`) and starts with `git merge main`.
- 4.17 waits for Lane A's 3.22 on `main`. Tasks 4.7 to 6.9 need the House_View, House_3D and card fixes of Group 2, so they come after 4.17.

**Owns:**
- `.kiro/steering/art-direction.md`, `.kiro/specs/zombie-ready/requirements.md`, `.kiro/specs/game-feel/requirements.md`, `docs/progress-log/lane-b.md`.
- Decisions: `src/data/decisions.json`, `src/data/decision-schedule.json`, `src/data/loaders/decisions.loader.ts`, `src/sim/selection.ts`, `src/sim/decisions.ts`, `tests/fixtures/pinned-decisions.json`, `tests/unit/decision-content.test.ts`, `tests/unit/data/decisions-*.test.ts`, the property tests of Properties 10 to 13.
- Flashlight and badges: `src/ui/components/flashlight.ts`, `src/ui/components/still-kit-choice.ts`, `src/sim/flashlight.ts`, `src/sim/badges.ts`, `src/ui/styles/flashlight.css`, `tests/unit/badges.test.ts`.
- From task 4.16: `src/model/look.ts`, `src/model/household.ts`, `src/services/export-import.ts`, the Lane B parts of `src/services/app-state.ts`, `tests/fixtures/` state builders and the version 1 fixture, `tests/unit/model/look.test.ts`, `tests/unit/model/household.test.ts`, `tests/unit/services/**`.
- From task 4.17: `src/ui/components/title-screen.ts`, `creator-card.ts`, `look-controls.ts`, `finale.ts`, `avatars.ts`, `share-card.ts`, `share-layout.ts`, `src/ui/three/creator-preview.ts`, `src/ui/screens/household.ts`, `src/ui/screens/result.ts`, and the styles `title.css`, `creator.css`, `finale.css` (new), `avatars.css`, `share.css`, `rewards.css`, `identity.css`.

## Lane C

**Tasks, in order** (required only):
5.1, 5.3, 5.7, 6.1, 3.29, 3.30, 3.31, 3.32, 3.33, 3.39, 5.26, 5.27, 5.10, 3.8, 3.8-end, 5.28, 6.5, 5.12, 5.13, 5.14, 5.15, 5.16, 5.17, 5.18, 5.19, 5.25

Group-end 5.26 covers the pure Group 4 modules, the timeline positions and the Checkpoint_Fixes 3.29 to 3.33 and 3.39. Lane A merges it in task 3.41.

Group-end `3.8-end` covers 5.10 and 3.8. It has no line of its own in `tasks.md`: it follows the group-end procedure of rule 7. In `../zombie-ready-lane-c`, merge `main` into `lane-c` (resolving conflicts as task 2.14 states), run `npm run build`, `npm test` and `$env:E2E_PORT=5175; npm run test:e2e` (every project on the branch, 0 failed and 0 skipped, with the rule 7 exception for the specs of task 3.17), write a `docs/progress-log/lane-c.md` entry ("Simple_Stage and stage items complete", the test results, the 3.17 failures for Lane A, every request) and commit as `showtime task 3.8-end: Lane C group-end for 5.10 and 3.8`. No deploy and no `npm run test:perf`. Lane A merges exactly this commit in task 3.22.

**Temporary ownership (tasks 3.29 to 3.33 and 3.39, until Lane A merges them in task 3.41; then it returns to Lane A):**
- 3.29 to 3.32: `src/sim/weather.ts`, `src/sim/lightning.ts`, `src/ui/three/weather3d.ts` and their tests (`tests/unit/sim/weather.test.ts`, `tests/property/lightning.test.ts`, the property tests of Properties 34 and 37). Lane A creates `src/sim/lighting.ts` in task 3.27 in parallel, so Lane C does not edit it: the whole-scene lightning math (lightning level to sky mix, ambient gain ≤ 3, flash light intensity, identity at 0) goes as pure exported functions and constants in `src/sim/lightning.ts`, and Lane A folds them into `lightingState` at task 3.41.
- 3.33: the `--scene-sky-storm` and `--scene-fog-storm` tokens (and `--scene-sky-flash` of 3.31) in `tokens.css`, and `tests/unit/storm-sky.test.ts`.
- 3.39: the `webkit-3d` project in `playwright.config.ts` and the `@webkit-smoke` tagging of the `tests/e2e/3d` specs. On merge Lane A keeps its `readE2EPort` version of `playwright.config.ts` and adds the `webkit-3d` project from `lane-c`.
- Additive wiring only in `src/ui/three/house3d.ts`, `proof.ts` and the proof Scene_Mirror, where these tasks need it: keep Lane A's existing code. Lane A keeps its version on conflict and re-applies the wiring in task 3.41 if needed.
- Lane D's and Lane E's files stay off limits.

**Temporary ownership (task 3.8, until Lane A merges `3.8-end` in task 3.22; then it returns to Lane A):**
- The new `src/ui/components/simple-stage.ts` and `src/ui/svg/rooms.ts`, the Cast_Strip (in `simple-stage.ts` or a new `src/ui/components/cast-strip.ts`), `src/ui/components/avatars.ts` (the 2D SVG avatars with `data-reaction`, `data-look-*` and capitalized labels), `src/ui/styles/avatars.css`, a new `src/ui/styles/simple-stage.css` (imported in `index.css`), and their unit tests. i18n keys under `stage.*` (except `stage.list.*` and `stage.status.*`).
- The one registration line in `house-view.ts` (rule 4). `stage.ts`, `svg/art.ts` and `night.ts` are read, not edited.

**Waits:**
- 5.27 waits for Lane A's 3.41 on `main` (5.10 needs `src/sim/scene.ts`).
- 3.8 waits for Lane A's 3.7 on `main` (`git log main --oneline --grep "^showtime task 3.7:"`) and starts with `git merge main`.
- 5.28 waits for Lane A's 3.22 on `main`. The Timeline_Track and every Supplies_Hunt screen (6.5, 5.12 to 5.19) come after it (Requirement 28.16). Task 5.12 also needs Lane B's 4.4, which arrives with the same merge.

**Owns:**
- `docs/progress-log/lane-c.md`.
- `src/data/search-spots.json`, `src/data/loaders/search-spots.loader.ts`, `src/data/catalogs.ts`.
- `src/sim/hunt.ts`, `src/sim/wicks-house.ts`, `src/sim/stage-items.ts`, `src/sim/timeline.ts`.
- From task 5.28: `src/ui/components/timeline-track.ts`, `src/ui/components/hunt.ts`, `src/ui/components/hunt-invite.ts`, `src/ui/screens/hunt.ts`, `src/ui/screens/supplies.ts`, `src/ui/screens/threat.ts`, `src/ui/svg/item-props.ts`, `src/ui/three/items3d.ts`, and the styles `hunt.css` and `timeline.css` (new).
- Tests: the unit and property tests of the Lane C modules above, and the e2e specs it adapts in task 5.13 (listed in its Lane_Log).

## Lane D (art pass)

**Spec and tasks:** `.kiro/specs/art-pass/` (`requirements.md`, `design.md`, `tasks.md`). Its tasks, statuses and group gates live there, not in showtime's `tasks.md`. Commits start with `lane-d:`. Lane_Log: `docs/progress-log/lane-d.md`. Review_Pass screenshots: `.playwright-mcp/lane-d/` in its own worktree.

**Owns:**
- `.kiro/specs/art-pass/**`, `docs/progress-log/lane-d.md`.
- `src/ui/three/art/**`: today `ao.ts`, `art-constants.ts`, `art-math.ts`, `art-tokens.ts`, `footprints.ts`, `gallery.ts`, `hero-camera.ts`, `quality.ts`, `soft.ts`, and the planned `post.ts` (Post_Pipeline) and denser props.
- `src/ui/gallery-entry.ts`, `src/ui/styles/gallery.css`.
- Tests: `tests/unit/ui/art-*.test.ts` (today `art-hero-camera`, `art-kit`, `art-math`, `art-quality`, `art-scene`, `art-tokens`), `tests/property/art-*.test.ts` (today `art-ao`, `art-hero-camera`, `art-quality`), `tests/e2e/3d/art-gallery.spec.ts`.

**Additions only** (rule 2): `house3d.ts`, `scene-graph.ts`, `materials.ts`, `primitives.ts`, `renderer.ts`; `en.json` under `gallery.*` and `art.*`; its `tokens.css` block; the DEV branch in `app.ts`. Per its spec it does not edit `lights.ts`, `weather3d.ts`, `camera-rig.ts`, `house-scene.ts`, `avatar3d.ts` or `wick3d.ts`.

**Quality:** rule 10. Lane D's post-processing follows the Quality_Level of `src/sim/quality.ts`.

**Never:** deploys, pushes or commits to `main`, runs `npm run test:perf`, or touches another Lane's folder.

## Lane E (third person)

**Spec and tasks:** `.kiro/specs/third-person/` (`requirements.md`, `design.md`, `tasks.md`). Its own tasks, statuses and group gates live there, not in showtime's `tasks.md`. Commits start with `lane-e:`. Lane_Log: `docs/progress-log/lane-e.md`. Review_Pass screenshots: `.playwright-mcp/lane-e/` in its own worktree.

**Showtime tasks, in order** (after the third-person work in progress, required only): 3.12, 3.13, 3.16.
- They run from showtime's `tasks.md` in `C:\Users\Kadir Alpay\zombie-ready-lane-e`, with statuses in that worktree's `.kiro/specs/showtime/tasks.md` and `tasks.meta.json`. Optional `*` tasks (3.15, 3.18, 3.19) are skipped.
- **Wait:** 3.12 waits for Lane A's 3.11 on `main` (`git log main --oneline --grep "^showtime task 3.11:"`) and starts with `git merge main`. 3.13 and 3.16 follow on the same branch.
- Each commits as `showtime task <id>: <summary>` on `lane-e`. Task 3.22 waits for `showtime task 3.16:` on `lane-e`. Before that commit, Lane E runs `npm run build`, `npm test` and `$env:E2E_PORT=5177; npm run test:e2e` (every project on the branch) with 0 failed and 0 skipped, with the rule 7 exception for the specs of task 3.17, and writes the results to its Lane_Log.
- Each runs the Review_Pass its task body names, at 1280 by 800 and 390 by 844 (and 1440 by 900 for a Night_Stage layout change), on both renderers.

**Owns:**
- `.kiro/specs/third-person/**`, `docs/progress-log/lane-e.md`.
- `src/ui/three/avatar3d.ts`, `src/ui/three/wick3d.ts`, `src/ui/three/characters/**`, `src/ui/three/player/**`, `src/sim/navigation.ts`, `src/sim/animation.ts`.
- `src/ui/playground-entry.ts`, `src/ui/styles/walk.css`.
- Tests: `tests/unit/sim/animation.test.ts`, `tests/unit/sim/navigation.test.ts`, `tests/property/animation.test.ts`, `tests/property/navigation.test.ts`, `tests/unit/ui/three-characters.test.ts`, `tests/e2e/3d/walk.spec.ts`.
- `buildSurvivor`, `SurvivorFigure`, `buildWick` and `WickFigure` keep their signatures (its spec). House3D (task 3.12) and Lane B's Creator_Preview use them only through these exports.

**Temporary ownership (tasks 3.12, 3.13 and 3.16, until Lane A merges `lane-e` in task 3.22; then it returns to Lane A):**
- 3.12: the figure wiring in `src/ui/three/house3d.ts` and `src/ui/three/scene-graph.ts` (additive; keep Lane A's and Lane D's code).
- 3.13: `src/ui/three/camera-rig.ts`, the picking code it adds, the new `src/ui/components/room-list.ts` (DOM room and spot lists) and its mount in `house-view.ts` (rule 4). i18n keys under `stage.list.*`.
- 3.16: the canvas attributes and stacking (`house3d.ts`, `house-view.ts`, `src/ui/styles/house3d.css`), the print rules (`print.css`, additions only), and the new `src/ui/components/stage-status.ts` (the stage status area) mounted from `house-view.ts`. i18n keys under `stage.status.*`.
- The unit tests of these modules. Lane D's `src/ui/three/art/**` (including `hero-camera.ts`) stays off limits.

**Additions only** (rule 2): `house3d.ts` (`walkHost()` and its guarded branches), `scene-graph.ts` (the bathroom doorway); `en.json` under `walk.*`, `player.*` and `character.*`; its `tokens.css` block; the `walk.css` import in `index.css`; the DEV branch in `app.ts`.

**Never:** deploys, pushes or commits to `main`, runs `npm run test:perf`, or touches another Lane's folder.

## Requests between Lanes

Each request names the date, the requesting Lane, the owning Lane, the file and the change. The owner marks it done in its Lane_Log; Lane A moves done requests here to "done" at its next merge.

| Date | From | To | File | Request | Status |
|---|---|---|---|---|---|
| 2026-12-03 | A | D | `src/ui/three/art/quality.ts`, art-pass task 5.1 | Do not measure frames at runtime. Read the Quality_Level from `src/sim/quality.ts` (showtime task 3.34) and map it to the Post_Pipeline level, for example bloom on at `high` only and no post-processing at `low` or under Simple (rule 10). `observeFrame` and `initialQuality` may stay as pure helpers but are not wired into the render loop. | done at 3.41: Lane D's `quality.ts` already reads the level from `src/sim/quality.ts`; House_3D feeds its Post_Pipeline from the Lane A Quality_Level |
| 2026-12-03 | A | D | `src/i18n/en.json` | `proof.reducedLightning` sits under Lane A's `proof.*` prefix. Put new keys under `gallery.*` or `art.*`. Lane A keeps this key on merge and moves it when the proof is removed (task 3.11). | open |
| 2026-12-03 | A | D, E | `playwright.config.ts` | `main` reads the port through `readE2EPort` (task 3.23). At your next `git merge main`, take `main`'s version and drop the inline `E2E_PORT` line. | done at 3.41: `main` keeps the `readE2EPort` version |
| 2026-12-03 | A | D, E | `src/ui/styles/tokens.css` | Mark new token blocks `/* Lane D: ... */` or `/* Lane E: ... */`. | open |

| 2026-12-04 | A | D | `tests/unit/ui/art-scene.test.ts` | "keeps the light limits and adds no light" now expects 2 DirectionalLights: the moonlight and the Lightning_Flash light of Lane C's lightning (showtime task 3.31). Lane A changed that one number at merge 3.41. Keep it on your next `git merge main`. | open |
| 2026-12-04 | A | D, E | `src/ui/three/art/**`, `src/ui/three/characters/**` | With Lane D's dressed house and Lane E's figures the house sits at 143 to 156 draw calls and about 150,000 triangles, so merge 3.41 turned off the moonlight shadow of the figures (the Blob_Shadow stays), of the roof pieces and of the trees, car and sofa Props (`house-scene.ts`, `scene-graph.ts`). Please keep new art and character parts inside the budget: a shadow caster is drawn twice. A Survivor with a wheelchair draws 16 meshes and about 14,600 triangles, Wick 10 meshes and 3,500. | open |
| 2026-12-04 | A | F | `src/ui/audio/index.ts` | `House3DOptions.onLightning` (src/ui/three/house3d.ts) is called once per Lightning_Flash. Lane A wires it to `onLightning()` where the HouseView mounts House_3D (task 3.7). Nothing to do. | done at 3.7 (`house-view.ts` passes `onLightning`) |
| 2026-12-04 | A | D, E | `src/ui/three/art/footprints.ts`, `src/sim/navigation.ts` | Lane D's polish 2 car (x 12.85 to 14.25) left 0.59 between the car and the generator, so the Nav_Grid closed the pocket in front of the tool wall (`navigation.test.ts`, `navigation-collision.test.ts` failed). Merge 3.22 moved the car 0.55 left in `scene-graph.ts` (`CX = 13.0`) and set `PROP_BOXES.car` to x 12.25 to 13.75. Lane D: set the car's `footprints.ts` rect to 12.25 to 13.75 on your next merge of `main`. | open |

Lane A adds here every change it needs inside a Lane D or Lane E file (tasks 3.11, 3.38, 7.10, 7.12, 7.13 and the merge tasks), instead of editing the file.

## Lane prompts

All Lanes run through Kiro CLI. Lanes B and C are already running with the prompts below; they are kept here as the record of their rules and pick up changes by re-reading this file after `git merge main`. Lanes D and E run from their own specs; Lane E runs its showtime tasks as its section above states. Nobody starts a new window or agent for a Lane from this file.

### Lane B prompt

Folder: `C:\Users\Kadir Alpay\zombie-ready-lane-b`

```text
You are the orchestrator for Lane B of the showtime spec, and only Lane B. This window is the git worktree C:\Users\Kadir Alpay\zombie-ready-lane-b on the branch lane-b.

1. Read .kiro/specs/showtime/lanes.md, requirements.md, design.md and tasks.md in this worktree. lanes.md is the authority on your tasks, files and waits.
2. Run only the Lane B task ids from lanes.md, in that order: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.12, 3.34, 3.35, 3.36, 3.37, 3.38, 2.14, 3.9, 4.16, 4.1, 4.4, 3.14, 4.18, 4.17, 4.7, 4.8, 4.9, 4.11, 4.15, 6.6, 6.9. Skip every task marked with * (optional). Skip any task that is already marked completed.
3. Run each task through the spec task tools, one at a time, with tasksFilePath set to C:\Users\Kadir Alpay\zombie-ready-lane-b\.kiro\specs\showtime\tasks.md, and update statuses only in this worktree's tasks.md and tasks.meta.json.
4. Every end-to-end run sets the port in the same command: $env:E2E_PORT=5174; npm run test:e2e (or npx playwright test ... with the same prefix). Never use port 5173 or 5175.
5. Edit only Lane B files (including the files lanes.md gives Lane B temporarily for 3.34 to 3.38, 3.9 and 3.14) and add only Lane B additions to Shared_Files, under the Lane B i18n prefixes and the Lane B token block, plus the named exceptions for Lane B in lanes.md. Write progress only to docs/progress-log/lane-b.md, never to docs/progress-log.md. Record any change you need in another Lane's file as a request in the Lane_Log.
6. Commit after every task with the message "showtime task <id>: <summary>".
7. At each wait in lanes.md (4.16 waits for "showtime task 3.41:" on main, 3.14 waits for "showtime task 3.7:" on main, 4.17 waits for "showtime task 3.22:" on main), check with git log main --oneline --grep "^showtime task 3.41:" (or 3.7, 3.22). If the commit is not there, stop and report that Lane B is waiting and for which commit. Do not work around a wait. Task 3.14 starts with git merge main.
8. Never deploy (no netlify command of any kind), never run npm run test:perf, never commit to main, and never touch the folders zombie-ready, zombie-ready-lane-c, zombie-ready-lane-d or zombie-ready-lane-e.
9. Stop if a group-end check (2.14, 4.18, 4.15, 6.9) cannot reach 0 failed and 0 skipped tests after fixes in Lane B files, and report the failures. At 4.18 only, failures in the specs task 3.17 adapts that come only from a Requirement 26 change of task 3.8 or 3.9 do not block: list them in the Lane_Log for Lane A (lanes.md rule 7).
10. At the end, or when you stop at a wait, report: the task ids completed, the commit hash of each group-end task, the test results, and every open request to another Lane.
```

### Lane C prompt

Folder: `C:\Users\Kadir Alpay\zombie-ready-lane-c`

```text
You are the orchestrator for Lane C of the showtime spec, and only Lane C. This window is the git worktree C:\Users\Kadir Alpay\zombie-ready-lane-c on the branch lane-c.

1. Read .kiro/specs/showtime/lanes.md, requirements.md, design.md and tasks.md in this worktree. lanes.md is the authority on your tasks, files and waits.
2. Run only the Lane C task ids from lanes.md, in that order: 5.1, 5.3, 5.7, 6.1, 3.29, 3.30, 3.31, 3.32, 3.33, 3.39, 5.26, 5.27, 5.10, 3.8, 3.8-end, 5.28, 6.5, 5.12, 5.13, 5.14, 5.15, 5.16, 5.17, 5.18, 5.19, 5.25. Skip every task marked with * (optional). Skip any task that is already marked completed. 3.8-end is the group-end described in the Lane C section of lanes.md; it has no line in tasks.md.
3. Run each task through the spec task tools, one at a time, with tasksFilePath set to C:\Users\Kadir Alpay\zombie-ready-lane-c\.kiro\specs\showtime\tasks.md, and update statuses only in this worktree's tasks.md and tasks.meta.json.
4. Every end-to-end run sets the port in the same command: $env:E2E_PORT=5175; npm run test:e2e (or npx playwright test ... with the same prefix). Never use port 5173 or 5174.
5. Edit only Lane C files (including the files lanes.md gives Lane C temporarily for 3.29 to 3.33, 3.39 and 3.8) and add only Lane C additions to Shared_Files, under the Lane C i18n prefixes and the Lane C token block, plus the named exceptions for Lane C in lanes.md. Write progress only to docs/progress-log/lane-c.md, never to docs/progress-log.md. Record any other change you need in another Lane's file as a request in the Lane_Log.
6. Commit after every task with the message "showtime task <id>: <summary>" (for the group-end: "showtime task 3.8-end: Lane C group-end for 5.10 and 3.8").
7. At each wait in lanes.md (5.27 waits for "showtime task 3.41:" on main, 3.8 waits for "showtime task 3.7:" on main, 5.28 waits for "showtime task 3.22:" on main), check with git log main --oneline --grep "^showtime task 3.41:" (or 3.7, 3.22). If the commit is not there, stop and report that Lane C is waiting and for which commit. Task 3.8 starts with git merge main. Do not start the Timeline_Track or any Supplies_Hunt screen (6.5, 5.12 to 5.19) before 5.28 is done.
8. Never deploy (no netlify command of any kind), never run npm run test:perf, never commit to main, and never touch the folders zombie-ready, zombie-ready-lane-b, zombie-ready-lane-d or zombie-ready-lane-e.
9. Stop if a group-end check (5.26, 3.8-end, 5.25) cannot reach 0 failed and 0 skipped tests after fixes in Lane C files, and report the failures. At 3.8-end only, failures in the specs task 3.17 adapts that come only from a Requirement 26 change of task 3.8 or 3.9 do not block: list them in the Lane_Log for Lane A (lanes.md rule 7).
10. At the end, or when you stop at a wait, report: the task ids completed, the commit hash of each group-end task, the test results, and every open request to another Lane.
```
