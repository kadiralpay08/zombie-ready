# Implementation Plan: Art-pass

## Overview

TypeScript (strict), Vite, Vitest, fast-check, Playwright and three.js `0.187.0`, no new dependency. Lane D works in `C:\Users\Kadir Alpay\zombie-ready-lane-d` on branch `lane-d` with `E2E_PORT=5176` and at most 2 Playwright workers.

Rules for every task:

- Commit after every task with a message that starts with `lane-d:`.
- Run the unit tests and the e2e specs that touch the changed files; at the end of each group run `npm run build`, `npm test` and `npm run test:e2e`, then `git merge main`.
- Keep the Props, the Scene_Mirror attributes and the exported APIs of `src/ui/three/` unchanged (additions only). Do not edit `lights.ts`, `weather3d.ts`, `camera-rig.ts`, `house-scene.ts`, `avatar3d.ts` or `wick3d.ts`.
- Every color from a Design_Token, every size a named constant; every string in `src/i18n/en.json`.
- Review_Pass for every visual task: screenshots at 1280 by 800 and 390 by 844 in `.playwright-mcp/lane-d/`, up to two refinement passes, results in `docs/progress-log/lane-d.md`.

## Tasks

- [ ] 1. Group 1: foundations
  - [ ] 1.1 Add the art Design_Tokens and their list
    - Add the new scene colors to `src/ui/styles/tokens.css` (additions only) and list them in `src/ui/three/art/art-tokens.ts`
    - Unit test: every art token exists in `tokens.css` and parses as a color
    - _Requirements: 4.7, 7.5_
  - [ ] 1.2 Extend the primitive kit and materials
    - `primitives.ts`: `shade` part option, `PartSet.setShade`, `decor` slot, vertex-colored `bulb` slot, `outlineInto` build option; defaults unchanged
    - `materials.ts`: kinds `bulb`, `ember`, `pool`, `soft`, `halo`, `cloud`; `setWarmLightsOn` dims bulbs and embers and hides pools
    - `soft.ts`: soft disc geometry with per-vertex alpha
    - Unit tests for the new options and the lights-out switches
    - _Requirements: 3.3, 6.5, 7.2, 7.3, 12.3, 14.1_
  - [ ] 1.3 Write the pure Baked_AO, footprint and art-math helpers
    - `ao.ts`, `footprints.ts`, `art-math.ts` (seeded scatter, sag curve, flicker, cloud drift, bat path), `art-constants.ts`
    - Unit tests and property tests (Baked_AO in [0.55, 1], flicker within 0.8 to 1 and smooth)
    - _Requirements: 3.1, 3.2, 3.3, 10.5, 14.3_
  - [ ] 1.4 Write the pure Adaptive_Quality controller
    - `quality.ts`: levels, `isSoftwareGpu`, `initialQuality`, `observeFrame`, `QUALITY_SETTINGS`
    - Unit tests and property tests (never raises, stays in range, fast frames never step down, slow frames reach low)
    - _Requirements: 9.1, 9.2, 9.3, 14.3_
  - [ ] 1.5 Write the pure Hero_Camera
    - `hero-camera.ts`: `heroCameraAt`, `heroDistance`, `PLOT_BOX`, constants
    - Unit tests and property tests (plot inside the view for aspects 0.4 to 3, still under reduced motion, above the neighbor rooftops, outside the plot)
    - _Requirements: 11.1, 11.2, 11.3, 14.3_
  - [ ] 1.6 Merge Prop outlines and add the budget test
    - Build Props with `outlineInto` their room structure; add `tests/unit/ui/art-scene.test.ts` with the worst-case budget (no Cutaway and every room focus), light limits and material checks
    - _Requirements: 1.3, 12.1, 12.3, 12.4_
  - [ ] 1.7 Build the dev-only Art_Gallery
    - `src/ui/gallery-entry.ts`, `src/ui/three/art/gallery.ts`, the guarded branch in `app.ts`, the strings in `en.json`, the gallery styles
    - Room close-ups, Exterior, Title shot (placeholder until task 5.2), Lights, Ambient, Quality buttons; Scene_Mirror attributes
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_
  - [ ] 1.8 Group 1 gate: build, unit tests, e2e, merge main, progress log
    - _Requirements: 14.4, 14.5_

- [ ] 2. Group 2: rooms
  - [ ] 2.1 Floor patterns with Baked_AO
    - Planks, checker tiles, small tiles, concrete slabs and stone flags per room in the Decor_Set, shaded by `aoFactor` with the Prop footprints
    - _Requirements: 2.1, 2.5, 3.1, 3.2_
  - [ ] 2.2 Wallpaper, window frames, curtains and picture frames
    - Banded wallpaper strips per back wall, curtains or valances for every window, frames on three back walls; Baked_AO on the Props
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 3.1_
  - [ ] 2.3 Clutter for the living room, kitchen and front door hall
    - _Requirements: 1.1, 1.2, 1.4, 1.5_
  - [ ] 2.4 Clutter for the garage, bedroom, bathroom, basement and yard
    - _Requirements: 1.1, 1.2, 1.4, 1.5_
  - [ ] 2.5 Blob_Shadow under the family
    - _Requirements: 3.4, 3.5_
  - [ ] 2.6 Group 2 gate and Review_Pass of every room close-up
    - _Requirements: 12.1, 14.4, 14.5_

- [ ] 3. Group 3: exterior, neighborhood and sky
  - [ ] 3.1 Facade: siding, exterior windows with shutters and flower boxes, exterior door, garage door
    - _Requirements: 5.1_
  - [ ] 3.2 Porch, rear lawn, retaining wall, stoop, path stones, mailbox and fences
    - _Requirements: 5.2, 5.3_
  - [ ] 3.3 Yard trees, background trees and grass tufts (instanced)
    - _Requirements: 5.3, 5.4, 5.5_
  - [ ] 3.4 Neighbor houses and distant hills
    - _Requirements: 6.1, 6.2_
  - [ ] 3.5 Starfield, moon with halo, clouds and Ground_Fog
    - _Requirements: 6.3, 6.4, 6.5_
  - [ ] 3.6 Group 3 gate and Review_Pass of the exterior
    - _Requirements: 12.1, 14.4, 14.5_

- [ ] 4. Group 4: Halloween dressing and lighting
  - [ ] 4.1 Jack-o'-lanterns with Light_Pools
    - _Requirements: 4.1, 4.6, 4.7, 7.2_
  - [ ] 4.2 String lights, wreath, cobwebs and paper bats
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6_
  - [ ] 4.3 Moonlight aim, emissive tuning and lights-out coverage
    - _Requirements: 7.1, 7.2, 7.3, 7.4_
  - [ ] 4.4 Ambient_Decor in House_3D with the idle pause and reduced motion
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_
  - [ ] 4.5 Group 4 gate and Review_Pass with lights on and out
    - _Requirements: 14.4, 14.5_

- [ ] 5. Group 5: post-processing, quality, hero view and performance
  - [ ] 5.1 Post_Pipeline and Adaptive_Quality in House_3D
    - `post.ts`; `house3d.ts` draws through it, counts every pass, samples continuous frames, applies level changes; `renderer.ts` info reset
    - _Requirements: 8.1 to 8.7, 9.4, 9.5, 12.2_
  - [ ] 5.2 Hero_View in House_3D and the gallery Title shot
    - _Requirements: 11.4, 11.5_
  - [ ] 5.3 Art_Gallery end-to-end tests
    - `tests/e2e/3d/art-gallery.spec.ts` (chromium-3d) and the default-project fallback check
    - _Requirements: 13.3, 13.5, 14.4_
  - [ ] 5.4 Measure performance on the Radeon 780M and the RTX 4060 and tune
    - _Requirements: 12.5, 12.6_
  - [ ] 5.5 Final gate: build, unit tests, e2e, merge main, final Review_Pass and progress log
    - _Requirements: 12.1, 12.2, 14.1, 14.2, 14.4, 14.5_
