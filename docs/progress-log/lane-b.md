# Lane B progress log

- **Lane:** B
- **Branch:** `lane-b`
- **Folder:** `C:\Users\Kadir Alpay\zombie-ready-lane-b`
- **E2E_PORT:** 5174 (for example `$env:E2E_PORT=5174; npm run test:e2e`)
- Entries use the format of `docs/progress-log.md`; Lane A folds them on merge.

## Showtime task 2.1: Checkpoint decision applied, 3D_Track kept (2026-12-03, Lane B)
- **Decision:** 3D_Track kept. The owner chose it at the Checkpoint on 2026-12-03 (task 1.16 entry in `docs/progress-log.md`). three.js `0.187.0`, `@types/three` `0.187.0`, the Three_Chunk size check, the `chromium-3d` project and the 3D_Proof all stay. Lane A removes the proof in task 3.11.
- **Not taken:** the Isometric_Track branch of this task. Requirement 31 and the Isometric_Track properties stay unused.
- **Changes:** this entry and the task status only. No code or test changed, so there was no test run and no Review_Pass.

## Showtime task 2.2: the Art_Addendum (2026-12-03, Lane B)
- **What changed:** `.kiro/steering/art-direction.md` has a new "Art_Addendum: the 3D_Track" section: the 3D house rules (low-poly diorama with the front wall removed, primitives only, flat shading, token colors, no models or textures, the sightline Cutaway, the Simple_Stage fallback, the Graphics_Setting, adaptive Quality_Levels), the camera and parallax order, the scene layer order of Requirement 24.6 for both renderers, the lighting rules (Light_Pools, the Vignette, lights out with ambient at most 35 percent, warm lights at 0, dark windows and the Flashlight_Beam, the darker and greyer Stormy_Sky, Lightning_Events of 1 or 2 flashes), where the sunrise and wildfire colors live in the tokens, the weather and the Particle budgets (3D 600 and 250, Simple 60 and 30), what may animate (DOM and SVG `transform` and `opacity`; House_3D transforms, material opacity, light intensity and light and sky colors), the budgets of Requirements 15 and 47, the character rules, the Title_Screen and Finale composition, and the Item_Prop and Missing_Outline rules.
- **Reworded in the older sections:** "No screen shake" is now the earthquake-only Screen_Shake rule, keeping the limit of 3 flashes per second. Ambient loops are allowed while reduced motion is off (the old "one exception is a gentle idle bob"). "Room slides" became the Camera_Pan. Fog is SVG on the Simple_Stage and distance fog in the 3D_Canvas. Wick and the Family_Avatars are no longer "only inline SVG": they are also House_3D models, and SVG stays on the Simple_Stage and the Share_Card. The warm color family also covers the decorative sunrise and wildfire colors. The Review_Pass viewports are 1280 by 800 and 390 by 844, plus 1440 by 900 and both renderers where Requirement 25 asks.
- **Choices made:** the wildfire sky tokens do not exist yet (Lane A adds them with the weather in Group 6), so the addendum names their place (the `--scene-*` block) and not a token name.
- **Tests:** no test reads this file. No UI change, so no Review_Pass.

## Showtime task 2.3: earlier spec criteria reworded in place (2026-12-03, Lane B)
- **What changed (no criterion added or removed, no number shifted; each file keeps its line count):**
  - `.kiro/specs/game-feel/requirements.md`:
    - Glossary Night_Stage: "cartoon cross-section" became the House_View (House_3D, or the Simple_Stage cross-section as its fallback). Glossary Ghost_Guide: inline SVG, or a House_3D model while the Active_Renderer is 3D.
    - 1.1: the Night_Stage shows the House_View instead of a cross-section (showtime 42 and 48).
    - 1.5: earlier cards stay visible only as list items of the Timeline_Track, which replaces the row of pills (showtime 26.3).
    - 1.10: the slide became the Camera_Pan of showtime Requirement 3, same 600 ms limit (showtime 26.4).
    - 2.1 and 2.8: the Timeline is the Timeline_Track, proportional 0 to 72, with Track_Markers for every Event and Decision_Slot, list items only for presented cards, markers at least 12 by 12 px on separate lanes (showtime 26.3).
    - 3.2 and 4.1: Family_Avatars and Wick may be House_3D models in three-quarter view (showtime 26.21).
    - 6.8 and 7.3: wrong options are Mistake_Options with a Length_Ratio of 1.2 or less, shown in the seeded order (showtime 26.7).
    - 9.5 and 12.5: Beam_Finder is also earned by the Still_Kit_Choice (showtime 26.5).
    - 11.1: the Finale comes before the Result screen (showtime 26.8).
    - 15.13: Scene_Elements may be decorative House_3D objects inside the hidden 3D_Canvas (showtime 26.21).
    - 17.6: the earthquake-only Screen_Shake is the one exception, and the limit of 3 flashes per second stays (showtime 26.2).
  - `.kiro/specs/zombie-ready/requirements.md`:
    - 1.1: the add-Survivor form is part of the Character_Creator, which keeps its controls (showtime 26.6 and 26.20).
    - 2.1: the supplies screen is the Quick_List; the Supplies_Hunt is the main way to record supplies, and the Quick_List keeps the controls, ids and validation (showtime 26.20).
    - 2.10: a restored state with no Threat opens on the Title_Screen and then the Character_Creator (showtime 26.6).
    - 3.6: the screen order now starts with the Title_Screen and the Character_Creator, adds the Supplies_Hunt, and puts the Finale before Result + Autopsy, as showtime Requirement 40 states (showtime 26.6, 26.8, 26.20).
    - 4.8: the skip goes to the Finale, then the Result screen and the Autopsy (showtime 26.8).
    - 10.6: the first screen is the Title_Screen (showtime 26.6).
    - 12.4: the 3D_Canvas and 3D Scene_Elements are decorative too (showtime 26.21).
- **Choices made:** the `validate_spec_format` tool is not available in this session, so I checked the format by hand: every reworded criterion keeps its number, its EARS keywords (WHEN, WHILE, THE ... SHALL) and its place, and `git diff --stat` shows 16 and 7 changed lines with no added or removed line. The main spec's Requirement 4.6 ("show that the family is Zombified") already fits the Finale, so it was left as is.
- **Tests:** no test reads these files. No UI change, so no Review_Pass.
