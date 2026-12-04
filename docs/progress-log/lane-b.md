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
