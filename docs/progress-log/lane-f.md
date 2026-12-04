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

## Game mode round 2: merge main and the End_Screen over the 3D house (Dec 4, 12:45)

**Step 1, merge main.** `git merge main` gave one conflict, at the end of `src/i18n/en.json`. Kept main's `title.back`, `loading.status` and `loading.tipLabel` and every `end.*` key, with commas. JSON parses, `tsc --noEmit` is clean, and `npm run build` passes. Unit tests pass. One run had a single timeout in `tests/unit/check-three-chunk.test.ts` under load; it passes alone and on the next full run. Commit: `lane-f: game merge main (loading screen, hunt HUD) and resolve en.json`.

**Step 2, the 3D house behind the End_Screen.** Before this change the house did not show there. `app.ts` only mounts its backdrop for threat, supplies and manual, and it removes the backdrop on any other screen. The End_Screen now mounts the shared HouseView itself, the way the Night does: `src/ui/components/end-scene.ts` (new file, lane F's component area) moves `view.scenePanel` into a `.game-scene.end-scene` with `aria-hidden="true"`, sets the hero view, and sets the scene from the run's outcome (dawn sun, or the house at the Fall_Hour). `update()` runs on every render, so a live re-run after a fix keeps the picture in step.
- The tint moved onto the scene (`.end-scene::after`), because an end-screen background paints under its own children. Dawn: sky tint at 30 percent over the night, so the house shows. Zombified: night-950 at 62 percent (it was 94 percent, which hid the house).
- Text layers (`.end-screen > :not(.end-scene)`) paint above the scene. Headline, subline, note and panels all sit on solid plates, so the text contrast does not depend on the house behind it.
- Choice: the scene's own status box (Room, Lights, Windows, Weather) is hidden on the End_Screen. On a 390 px phone it sat on the headline. The End_Screen states the outcome in text, but the "Weather:" line of the House_View is no longer shown on this screen. This departs from the showtime rule that the weather is always stated in text. Owner or coordinator may want it back in another place.

**Step 3, fewer repeated headlines.** `#result-headline` keeps its text and id, and is now a small subline (`end-subline`, solid plate, small font) under the big `#end-headline`. The old `.result-box` card and its `tape()` decoration are gone. The "The autopsy" kicker stays as a small eyebrow; no spec reads it.

**Fixed while testing: the HUD bar was hidden on the End_Screen.** My rule `.app:has(.end-screen) > .masthead { display: none }` now also hid lane B's HUD bar (lane B gave the bar the `masthead` class), so `#nav-supplies` was not visible and seven specs failed. The rule now keeps the bar fixed above the End_Screen (`z-index: 50`) and hides only the footer. Content starts below the bar (`padding-top: var(--hud-bar-space)`). The bar is 161 px tall at 1280 px wide, so the End_Screen content starts lower than before. Dead `.steps` rules from the old bar were removed.

**Tests.** `tsc --noEmit` clean; `npm run build` OK; `npx vitest run` exit 0. E2E, `E2E_PORT=5178`, `--workers=2`: night-stage, decision-card, result-rewards, live-rerun, share-card, night-fallback and game-shell, 49 passed. Four workers reported "did not exit within 300000 ms" during teardown after the tests passed; that is a worker shutdown hang, not a test failure. No spec was edited.

**Review_Pass.** Screenshots in `.playwright-mcp/lane-f/` (git-ignored): `end-zombified-1280x800.png`, `end-zombified-390x844.png`, `end-dawn-390x844.png`, and the `-v2` shot at 1280x800 after the HUD bar fix. Pass 1: status box hidden. Pass 2: HUD bar visibility fixed, checked at 1280x800. Two passes used. Palette, rounded plates, no horizontal overflow and text contrast look right in every shot. Preparedness check: no advice text changed; the fix and fact lines are the same Ready.gov wording.

**Temporary files.** Two temporary Playwright specs (`tests/e2e/zz-lane-f-endshots.spec.ts`, `zz-lane-f-probe.spec.ts`) were used for screenshots and a DOM probe, then deleted.

**Blockers.** None open. Teardown hang above is recorded here: if the coordinator's full run shows the same four "did not exit" messages, that is the cause.

## Round 3: night and end-screen layout (Dec 4, 13:15 EST)

- **Night layer under the app bar and above the footer.** .night-stage now spans 	op: var(--hud-bar-h) to ottom: var(--hud-footer-h). The popup and its buttons sit above the footer, and the family chips too.
- **The app bar stays visible.** The night's rule .app:has(.night-stage) > .masthead { display: none } hid the whole bar during the night. I removed .masthead from that rule, so the logo, nav and Back to title stay on screen and clickable.
- **Finished night: the ending moved into the popup.** "Your family was zombified at hour N." and "See the autopsy" now sit under the last card in the popup. They no longer form a strip over the app bar.
- **Pre-night screen is a game ready popup over the 3D house.** It shows tonight's hazard (the threat label), one line from docs/scenario-brief.md ("Each event checks the household's real supplies and plan."), a chip for each survivor and pet, and a large "Start the night" button. The #start-night id and its name are unchanged. New keys: eady.hazard, eady.noThreat, eady.line, eady.household. mountReadyScene in night-scene.ts provides the house picture, and the shared scene panel moves between the ready screen and the stage.
- **Tests.** night-stage.spec.ts asserted the old full-viewport position (y = 0, height = viewport). It now asserts the night sits between the app bar and the footer.

**Verification.** 	sc --noEmit and 
pm run build pass. 
px vitest run passes 1314 of 1314. E2E on E2E_PORT 5178 with 2 workers: night-stage, decision-card, decisions-flow, result-rewards, live-rerun, night-fallback and game-shell gave 50 passed and 1 failed. The failure was a teardown timeout in live-rerun, not an assertion. Run alone, live-rerun passed 8 of 8.

**Review_Pass.** Screenshots in .playwright-mcp/lane-f/: efore-* (baseline), fter-* (pass 1), fter2-* (pass 2), at 1280x800 and 390x844. Two refinement passes used. Pass 1 fixed the stage's ending placement and the ready screen. Pass 2 fixed the app bar being hidden. Preparedness check: the ready line is a rule from the scenario brief, not safety advice, and no advice text changed.

**Blockers (open).**
- At 390x844 the night card is taller than its popup. The last lines of "In real life" clip inside the popup's own scroll area. This was already true before round 3 and is not fixed.
- At 390x844 the ready popup covers most of the house. The house is visible only above and around the popup.

## Round 4: axe fixes (Dec 4, 13:15 to 13:40 EST)
- **Result screen share card contrast.** The End_Screen's night rules (.end-panel h3, .end-panel .hint) set light text on the paper share card (1.21:1). share.css now sets ink text on .share, its heading, paragraphs and hints, with selectors that beat the end-panel rules. The card keeps its paper background.
- **Go_Bag_Game scrollable region.** The Timeline's hour list (.timeline__nodes) scrolls sideways with no focusable content, so axe flagged it. The list is now a keyboard stop (	abindex="0", new label 	imeline.scroll in en.json), so the hidden hours can be reached with the arrow keys. It has a visible focus ring.
- Tests: 	ests/e2e/axe.spec.ts 6/6 pass; 
ight-stage.spec.ts and esult-rewards.spec.ts 21/21 pass; 	sc --noEmit and 
pm run build pass. Unit tests: one 	hree-scene.test.ts case timed out at 5 s under load from five parallel lanes; it passes alone (14/14). Not a code change.
- Review_Pass: screenshots of the result screen with share preview and the Go_Bag_Game are in .playwright-mcp/lane-f/. The "390x844" shots came out 1280x800 wide, so the mobile viewport did not apply in that script. The change is color only, but the 390 layout of the share card is not verified in this round. Pass count: 0 refinements needed.
- Blockers: none new. Open: the 390 px check of the share card (see above).

## Round 5: game feel, night and end (Dec 4)
- **Storm intro, hour banner, achievement toast, End_Screen reveal.** New components/night-banners.ts. The intro (3 s, any key or click skips, banner only under reduced motion) shows over the night; the first card stays in the page at opacity 0 so no control is blocked. The hour banner (1 s) shows for each new hour. Badge toasts (.hud-toast variant, aria-hidden because result.ts already announces new badges) queue one at a time. Stars fill in at 300 ms steps with a small synthesized sound, and #end-headline counts up in 1 s (screen readers get the final text; reduced motion shows it at once). Stars keep the filled class from the start, so tests are unchanged.
- Tests: tsc, build, Vitest 1330/1330; night-stage, decision-card, decisions-flow, result-rewards, live-rerun, axe e2e 54/54.
- Review_Pass: 1280x800 shots of intro, hour banner and End_Screen in .playwright-mcp/lane-f/. One refinement: Wick's bubble hidden during the intro. 390x844 not shot.
- Preparedness check: no advice text changed.
- Blocker: the intro asks for the exterior camera (hero view). In the Simple renderer the view stays the room tile, so the exterior view is only seen with House_3D.

## Round 3: night feel (damage, tension, dawn)
- Damage: red edge pulse (`damage-fx`, 400 ms, static tint under reduced motion), candle shake, meter number ticks down, heartbeat on each hour under 25. Files: feel.ts, candle.ts/css, night.ts.
- Tension: last 3 s of the Decision_Card timer turn red with one soft tick per second. A right answer flies a "+N" badge from the "Courage restored" line to the candle. Choice: the per-card value is courage (meter points), not hours, so the badge goes to the candle; the text line stays the only static number.
- Dawn: warm glow and light motes (about 3 s) behind the End_Screen headline plus a rising chime; still glow under reduced motion.
- Tests: feel.test.ts, feel2.spec.ts, candle, decision-card, result-rewards, chromium-3d night-3d all pass; tsc and build green.
- Review_Pass: 1280 and 390 shots of the dawn End_Screen taken (in .playwright-mcp/lane-f/), but the page was scrolled to the autopsy, so the glow itself was not seen. Not verified visually. No refinement pass.
- Not measured: bottom-right corner clearance (no new fixed controls were added there; the flying badge is pointer-events none).
