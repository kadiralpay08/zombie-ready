# Lane F progress log

- **Lane:** F (music and sound)
- **Branch:** `lane-f`
- **Folder:** `C:\Users\Kadir Alpay\zombie-ready-lane-f`
- **E2E_PORT:** 5178 (for example `$env:E2E_PORT=5178; npx playwright test ...`)
- **Spec:** `.kiro/specs/soundtrack/`
- Lane F is merged into `lane-d` by the coordinator and follows the `lanes.md` rules for Lanes D and E. Entries use the format of `docs/progress-log.md`; Lane A folds them on merge.

## Soundtrack spec written (2026-12-03, Lane F)
- **Changes:** new `.kiro/specs/soundtrack/` with `requirements.md` (12 requirements, EARS criteria), `design.md` and `tasks.md` (23 required tasks in 3 groups, no optional tasks), and this Lane_Log.
- **Choices made:**
  - The owner asked for music "on by default at a low volume", and also that the Sound_Toggle off silences everything. Game-feel Requirement 14.1 keeps Sound off by default, and Lane A's tests (`tests/e2e/sound.spec.ts`, `tests/property/export-import.test.ts`) pin that. So the Music_Toggle is on by default at 35 percent, and the music starts the moment the player turns Sound on (or at the First_Gesture after a reload with Sound saved on). Flipping the Sound default is filed as a request to Lane A instead of being done here.
  - The music settings are optional fields (`musicOn?`, `musicVolume?`) in `Settings`, the same pattern as Lane A's planned `graphics?`, so states without them round-trip unchanged and Lane A's export property test keeps passing.
  - New effects go into a separate `GAME_EFFECT_IDS` list, so Lane A's tests over `SOUND_EFFECT_IDS` (each effect longer than 0.2 s) stay valid for the short footsteps.
  - To avoid editing other lanes' screens, the Cue_Watcher reads the screen and the Night_Stage from the DOM and `session.run`, and other lanes can opt in with `data-sound` and `data-music-theme` attributes.
- **Verification:** documents only.

## Tasks 2.1, 3.1 to 3.5 and final gate (2026-12-03, Lane F)
- **What changed:** sound.ts gained context(), onContext, setOutput, playVoices, playFootstep and Game_Effects in play (additions only). Cue_Watcher, mountSoundtrack (one call in app.ts), music rows mounted in the settings panel, udio.* strings, Lane F tokens, udio.css, and the dev-only Sound_Board at /?board=sound (guarded by import.meta.env.DEV, dynamic import).
- **Choice:** the value of settings.sound.help changed from "never music" to a text covering music, as soundtrack Requirement 8.7 declares.
- **Tests:** build green; unit tests pass (one three-scene test timed out under load and passes alone); soundtrack.spec.ts, settings.spec.ts, sound.spec.ts pass.
- **Review_Pass:** 1 pass. Screenshots in .playwright-mcp/lane-f/ (settings panel and Sound_Board at 1280 and 390): palette, rounded shapes, no horizontal overflow, no differences left.
- **Requests to other lanes:** call playFootstep(surface) from src/ui/audio/index.ts in Walk_Mode (lane E); call onLightning() on each lightning flash (lane D/A). Lanes can also add data-sound / data-music-theme attributes.

## Blockers
None.

## Game mode: the Night with popups and the End_Screen (Dec 4)

**Step 1, Night as a full-screen scene.** `stage.ts`: the scene panel is a `.game-scene` filling the viewport; the card and the Next/skip buttons now live in one `.hud-popup` (bottom center, 44 rem, bottom sheet on phones, only the card scrolls). Slim top bar (title, room, settings, timeline, compact candle chip); timeline keeps the newest node in view. Wick sits top right and the family bottom left on desktop (top on phones) so neither sits under the popup. Popup edge is fail-colored or pass-colored next to the PASS/FAIL stamp text and icon. Hazard events (lights out, taps run dry, hiss in the kitchen, bad air, generator) show a "Hazard warning" badge with a "!" mark (new key `night.hazard`); sound cues and announcements unchanged. The popup itself has `animation: none` so Next/skip never move (night-stage spec); the card inside keeps its entrance. Added tokens `--night-popup-width`, `--hud-candle-*`, `--hud-warning-edge`.
**Step 2, End_Screen.** `result.ts`, `rewards.css`: full-screen layer (`.end-screen`, dawn gradient or dark, translucent so the 3D house shows once Lane B mounts a scene behind it). Big headline "Your family made it 72 hours" / "Your family lasted N hours" (`#end-headline`). `#result-headline` keeps the old text under it because many specs read it. Then buttons Fix and replay (applies every listed fix, same live re-run), Field Manual, Play again (new night from the current household), Back to title (clicks the shell's `#back-to-title`). Then the meter, stars, "What went wrong" autopsy cards with their checkboxes, a "What to buy and learn" block with Ready.gov kit and plan links and the pointer to the Field Manual (shopping list), hunt invite, badges, share card. Step bar stays reachable as a slim bar on top (specs click `#nav-*` from the result).
**Step 3, Simple renderer.** Same DOM and CSS; night-fallback.spec.ts passes.
**Tests.** `npm test` 1290 passed; `tsc` clean; `npm run build` OK. e2e: night-stage, decision-card, decisions-flow, flashlight, candle, night-fallback, result-rewards, live-rerun, share-card all pass on port 5178. No spec was edited.
**Review_Pass.** Screenshots in `.playwright-mcp/lane-f/` (night popup and End_Screen dawn and dark, 1280x800 and 390x844). One refinement pass: link color on paper cards, nav bar overlap, popup edge width.
**Preparedness check.** Real-life lines and sources unchanged inside the popup; End_Screen links the Ready.gov kit and plan pages; no new advice text.
**Not done / notes.** End_Screen shows the 3D house only when Lane B's app shell mounts a `.game-scene` behind it; until then the backdrop is the gradient. The "Hazard warning" badge uses no flashing.
