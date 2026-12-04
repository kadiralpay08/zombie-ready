# Design Document

## Overview

The Art_Pass dresses the existing House_3D without changing what it means. Every new object is decoration: it has no game state, no `data-prop` and no Scene_Mirror entry. The work splits into three layers:

1. **Pure helpers** under `src/ui/three/art/` with no `three` and no DOM import (like the existing `kit-math.ts`): the Baked_AO factor, Prop footprints, seeded scatter, string-light sag, flicker, cloud and bat paths, the quality settings and the Hero_Camera. They are unit- and property-tested in Node.
2. **Builders** under `src/ui/three/art/` that add parts to the showtime `PartSet` kit: room decor, Halloween_Dressing, Exterior, Neighborhood, Sky_Set, Ground_Fog and soft shapes. They run inside `buildHouse()` so the Cutaway, the lights-out switches and the disposal of the showtime house cover them for free.
3. **Runtime** wiring in `house3d.ts`: the Post_Pipeline at the caller's Quality_Level, the Hero_View, Ambient_Decor and the Blob_Shadow. Plus the dev-only Art_Gallery.

Files that lane A owns (`lights.ts`, `weather3d.ts`, `camera-rig.ts`, `house-scene.ts`) and lane E owns (`avatar3d.ts`, `wick3d.ts`) are not edited. Lights are adjusted from `house3d.ts` through the `HouseLights` handles that `house-scene.ts` already exposes.

## Module layout

```
src/ui/three/art/
  art-tokens.ts     pure: names of the new Design_Tokens the art reads
  ao.ts             pure: aoFactor(point, room, footprints) -> 0.55..1
  footprints.ts     pure: floor rectangle of every Prop, family clear zones
  art-math.ts       pure: seeded scatter, sag curve, flicker, cloud drift, bat path
  quality.ts        pure: QualityLevel (the showtime levels), defaultQuality(), postSettings()
  hero-camera.ts    pure: heroCameraAt(timeMs, aspect, reduced), HERO_* constants, plot box
  art-constants.ts  pure: art sizes, counts, budgets (exempt from the token rule like constants.ts)
  soft.ts           three: soft disc geometry with per-vertex alpha (fog, halo, pools, blob shadows)
  rooms.ts          three: per-room Decor_Set (floors, wallpaper, frames, curtains, clutter, cobwebs)
  halloween.ts      three: pumpkins, string lights, wreath, bats
  exterior.ts       three: facade parts per room, porch, lawn, stoop, mailbox, fences, grass, trees
  neighborhood.ts   three: neighbor houses (replaces the far-house builder, same names), hills
  sky.ts            three: starfield, moon and halo, clouds, ground fog
  dress.ts          three: ArtDressing handle (ambient update, moon aim, blob shadow, dispose)
  post.ts           three: Post_Pipeline (EffectComposer, UnrealBloomPass, grade/vignette, FXAA)
  gallery.ts        three+DOM: the Art_Gallery screen (Three_Chunk, dev only)
src/ui/gallery-entry.ts   DOM only: /?gallery=art shell, WebGL probe, dynamic import of gallery.ts
```

`app.ts` gains one guarded branch: `if (import.meta.env.DEV && isGalleryQuery(location.search))`. Vite replaces `import.meta.env.DEV` with `false` in production, so the branch and the gallery chunk are removed from the build.

## Wiring changes in showtime files

| File | Change |
|---|---|
| `primitives.ts` | `PartOptions.shade` (a brightness factor 0..1.2 applied to the token color), `PartSet.setShade(fn)` (per-vertex Baked_AO for `body` and `decor` parts), a `decor` slot (vertex-colored, never casts a shadow), vertex colors for the `bulb` slot, and `BuildOptions.outlineInto` (send the outline parts to another `PartSet` instead of building an outline mesh). Defaults keep today's behavior. |
| `materials.ts` | New kinds `bulb`, `ember`, `pool`, `soft`, `halo`, `cloud`; `setWarmLightsOn` also dims bulbs and embers and hides the warm Light_Pools. |
| `scene-graph.ts` | `buildHouse` builds Props first with `outlineInto` the room structure, adds each room's Decor_Set and facade parts, adds roof shingles and string lights, calls the exterior, neighborhood and sky builders, and returns an optional `art` field in `HouseBuild`. Prop builders `trees` and `fence` get the new look and keep their names. |
| `house3d.ts` | Optional options `ambientDecor`, `quality`, `view`; new methods `setView`, `setAmbientDecor`, `setQuality`; counters gain `quality` and `view`. Draws through the Post_Pipeline when the level asks for it. |
| `renderer.ts` | `info.autoReset = false` so the frame's draw calls include every pass; the caller resets per frame. |

## Decor_Set and the draw-call plan

The measured baseline (Node upper bound, every visible mesh once plus every shadow caster again) is 104 draw calls with the kitchen in focus and 135 with no Cutaway. The art pass pays for itself:

- **Prop outlines merge into the room outline** (`outlineInto`): about 20 draw calls saved.
- **One Decor_Set per room** in the `decor` slot of the room's structure `PartSet`: one draw call per room, no shadow pass. Its outline parts join the structure outline mesh.
- **Exterior window panes** join each room's existing `windows` mesh.
- **Repeated items** are instanced: grass tufts, background trees, neighbor houses, stars, clouds, bats.
- **Soft shapes** share three meshes: Ground_Fog, sky halo, warm Light_Pools.

Target: at most 150 in the Node upper bound with no Cutaway, measured by a new unit test, plus about 17 post-processing draws at `high` (bloom 13, output 1, grade 1, FXAA 1, render pass) for a frame total below 250.

Triangles: Decor_Set parts use reduced segments (spheres 6 by 5, cylinders 8, capsules 6 radial); the Decor_Set does not cast shadows, so it is counted once.

## Baked_AO

```ts
// src/ui/three/art/ao.ts (pure)
export interface Rect { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number }
export function aoFactor(p: Vec3, room: RoomBox, footprints: readonly Rect[]): number; // 0.55..1
```

Occlusion terms, each an exponential falloff: near the floor (`y - min.y`), near the back wall, near the side walls, a corner boost (product of the wall terms), near the ceiling, and under or next to a footprint for points within 0.06 of the floor. A term is skipped for a point that lies on that surface itself (so a wall is not darkened as a whole). The sum is capped, so the factor stays in [0.55, 1]. `PartSet.setShade` multiplies each vertex color by the factor at the vertex's position. Big flat parts (floor planks, tiles, wallpaper strips) are split into bands so the gradient reads.

## Lighting and materials

- Moonlight: `dress.aimMoonlight(lights.moon)` places the directional light at the azimuth of the sky moon, 55 degrees up, at the same distance as today; the target and shadow camera stay. Interiors of the main floor are then lit by the hemisphere and the warm point lights (warm inside), while roofs, the yard and the street get the cool moonlight (cool outside).
- Light sources: windows (`window` kind, existing), lamp shades (`warm`), flames (`flame`), porch lamp (`warm`), pumpkin faces (`ember`), bulbs (`bulb`, vertex colors orange/purple, brightness factor 1.35 for bloom), Light_Pools (`pool`, additive). `setWarmLightsOn(false)` covers them all.
- No new point light: the jack-o'-lanterns and the porch lamp light the ground with Light_Pools, so the 8-point-light limit keeps its headroom for the other lanes.

## Post_Pipeline

```ts
// src/ui/three/art/post.ts
export interface PostPipeline {
  render(): void;                       // one frame through the passes of the current level
  setSize(width: number, height: number, pixelRatio: number): void;
  setLevel(level: QualityLevel): void;  // low disposes nothing but bypasses the composer
  readonly active: boolean;             // false at low
  dispose(): void;
}
export function createPostPipeline(renderer: WebGLRenderer, scene: Scene, camera: Camera, level: QualityLevel): PostPipeline;
```

Passes: `RenderPass` → `UnrealBloomPass` (threshold 0.72, radius 0.55, strength by level, resolution = drawing buffer × level scale) → `OutputPass` (sRGB, no tone mapping, so the token colors stay true) → grade-and-vignette `ShaderPass` (lift shadows toward the night token, contrast 1.06, vignette 0.3) → `FXAAPass`. The grade's colors come from tokens (`--scene-grade-shadow`).

Counting: `renderer.info.autoReset` is false; `house3d.ts` calls `info.reset()` before each frame, so `data-draw-calls` and `data-triangles` hold the whole frame.

## Quality levels (lanes.md rule 10)

```ts
// src/ui/three/art/quality.ts (pure)
export type QualityLevel = "high" | "medium" | "low" | "simple"; // the showtime Requirement 56 levels
export function isSoftwareGpu(renderer: string): boolean;
export function defaultQuality(renderer: string): QualityLevel;    // "low" on a Software_GPU, else "high"
export function postSettings(level: QualityLevel, viewportWidth: number): PostSettings; // { post, bloomScale, bloomStrength, fxaa }
```

Lane A's Quality_Controller (`src/sim/quality.ts` with `src/ui/three/quality-controller.ts`, showtime Requirement 56) is the only code that measures frames and picks the level. The art pass reads the level: `House3D.setQuality(level)` (and the `quality` option) applies `postSettings(level, width)` within one frame. Until a controller calls it, House_3D assumes `defaultQuality(rendererString)`, which reads only the GPU renderer string, so the `chromium-3d` SwiftShader tests run with no post-processing, as before. The type is the same string union as Lane A's, so Lane A can pass its level straight through.

Earlier drafts of this design had a frame-sampling controller of its own; it was removed when lanes.md rule 10 arrived with the first `git merge main`.

## Hero_Camera (for lane B)

```ts
// src/ui/three/art/hero-camera.ts (pure, no three)
export const HERO_SWAY_MS = 70_000;      // one sway cycle; HERO_SWAY_DEG = 26 degrees to each side
export const HERO_STILL_YAW_DEG = 148;    // the reduced-motion still: street-side three-quarter, moon in view
export const PLOT_BOX: RoomBox;           // house, yard, porch and lawn
export function heroCameraAt(timeMs: number, aspect: number, reduced: boolean): CameraTarget; // { target, position }
export function heroDistance(aspect: number): number; // fits PLOT_BOX at every yaw of the sway
```

The camera sways around the plot center, centered on the street side (yaw 180 is straight over the street) at a gentle crane pitch (13 to 19 degrees, a slow sine), at the distance that fits the plot box for the aspect at every yaw, so the house never leaves the frame and the camera never enters it. The house is seen closed: facade with siding, the porch with its lamp and jack-o'-lanterns, the wreath, lit windows, string lights, and warm Light_Pools on the lawn. Under reduced motion it returns the still frame for every time.

House_3D use: `house.setView("hero")` lifts no room (Cutaway of nothing), hides the neighbor row across the street (`far-houses`, which would stand in front of the lawn; the `art:neighbors` group behind the plot shows instead), pushes the distance fog out to the hero distance, and runs the sway as an Ambient_Loop (a still frame under reduced motion). `house.setView("room")` restores the fog, the neighbor row, the Cutaway of the focused room and the room camera. Lane B may also call `heroCameraAt` directly with its own camera (then hide `far-houses` itself, or use `setView`).

## Ambient_Decor

`ArtDressing.update(timeMs, reduced)` sets: pumpkin pool and ember brightness from `flicker(t, seed)` (smooth sum of two sines and seeded noise, 0.8 to 1), cloud instance x offsets, fog mesh drift, bat instance matrices from `batPose(i, t)`. Under reduced motion it writes the fixed pose for t = 0. `house3d.ts` feeds the Render_Scheduler `ambientOn` while any of rain, Ambient_Decor or the Hero_View wants frames, and `ambientOff` when none does. An 8 second idle timer (reset by `pointerdown`, `pointermove`, `keydown`, `wheel`) pauses Ambient_Decor alone; rain and the Hero_View keep running.

## Art_Gallery

`/?gallery=art` (dev only). Shell built in the main chunk by `gallery-entry.ts` (heading, Unofficial_Notice, the Scene_Panel, a controls panel, the hidden Scene_Mirror), then `import("./three/art/gallery.ts")`. Controls: one button per room ("Living room close-up" etc.), "Exterior" (street-side porch view, a fixed camera from `galleryCamera("exterior")`), "Title shot" (Hero_View), "Lights out"/"Lights on", "Ambient motion: on/off", "Quality: high / medium / low". Status text names the view, the quality and the lights. The mirror holds `data-renderer`, `data-room`, `data-view`, `data-quality`, `data-lights`, `data-frames`, `data-draw-calls`, `data-triangles` and the room and Prop children.

## Testing

- Unit: `ao.test.ts` (range, monotonic toward corners, footprint darkening), `art-math.test.ts`, `art-quality.test.ts`, `hero-camera.test.ts`, `art-tokens.test.ts` (every art token exists in `tokens.css` with a valid color), `art-scene.test.ts` (Node scene build: Props unchanged, Decor_Set per room hides with the Cutaway, budgets with no Cutaway and for every room focus, light limits, lights out darkens every warm decor material, no texture, materials Lambert or Basic).
- Property (fast-check, 100+ runs): Baked_AO stays in [0.55, 1]; lower Quality_Levels never cost more post-processing, and low and simple run none; the Hero_Camera keeps every plot corner inside the view for aspects 0.4 to 3 and any time, and its reduced output does not depend on time.
- E2E (`tests/e2e/3d/art-gallery.spec.ts`, chromium-3d): the gallery lists the rooms and Props, one aria-hidden canvas, each button changes `data-room`/`data-view`, quality buttons change `data-quality`, lights toggle, draw calls within 250 at every level. Default project: the fallback text without WebGL.
- Review_Pass: gallery screenshots of every room, the exterior and the title shot at 1280 by 800 and 390 by 844, at `high` and `low`, plus the proof page.

## Resolved decisions

1. **Threshold bloom, not layer bloom.** Real selective bloom renders the scene twice. A luminance threshold above every lit surface and below the emissive colors gives the same "only lights glow" result at no extra scene pass.
2. **No new point lights.** Light_Pools fake the warm light of the porch and the pumpkins; the point-light limit of 8 is already near full (6 house lights and Wick's lantern).
3. **Decor in the room structure PartSet.** It inherits the Cutaway and the disposal, needs no new group, and its outlines share one mesh.
4. **Pure helpers beside the builders.** Like `kit-math.ts`, the pure art helpers live in `src/ui/three/art/` but import no `three` and no DOM, so lane D owns every new file and the helpers stay testable.
5. **Pumpkin orange.** The owner's brief asks for jack-o'-lanterns and orange string lights; these are decorative scene colors with their own tokens and never carry status (Requirement 4.7).
6. **Perf measurement.** Only Lane A runs `npm run test:perf` (lanes.md rules 12 and 13). The Art_Pass measures with a temporary headed frame-time check of the Art_Gallery on each GPU, records the numbers in its Lane_Log, and deletes the script.
