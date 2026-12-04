# Design Document

## Overview

Showtime is the visual and game-feel overhaul of Zombie-Ready. It keeps the Simulation_Engine, the damage numbers of `docs/scenario-brief.md`, every safety string, and the existing screen flow working, and layers a polished, cozy-spooky animated game on top: a real 3D dollhouse (`House_3D`) with a 2D SVG fallback (`Simple_Stage`), a Title_Screen, a Character_Creator with saved looks, a room-by-room Supplies_Hunt, a full-screen Finale, a proportional Timeline_Track, threat weather, cinematic lighting, and the decision-content fixes (plausible wrong options, balanced lengths, a seeded option order, a rewritten winter-storm question, shortened correct options).

The active track is the **3D_Track** (Requirements 42 to 55): `House_3D` built with three.js from primitives, with `Simple_Stage` as both the fallback (no WebGL, context loss, chunk-load failure, adaptive quality step-down) and a player choice (the Graphics_Setting). The **Isometric_Track** (Requirement 31) is the alternative, used only if the owner chooses it at the Checkpoint. Group 1a shipped a 3D proof as a Netlify draft and stopped for the owner's decision (Requirement 51).

**Checkpoint outcome (2026-12-03):** the owner kept the 3D_Track. The owner's review notes are the **Checkpoint_Fixes**, which Lane A delivers first in Group 2: a garage Cutaway that lifts the garage's outside right wall (Requirement 42.12 to 42.16), a dramatic lights out with a visible Flashlight_Beam (Requirement 44.14 to 44.19), the Particle_Budget_3D of 600 / 250 instances (Requirements 11, 15, 44, 47), Lightning_Events of 1 or 2 flashes that light the whole scene (Requirements 13.6, 13.7, 13.14, 13.15), a darker and greyer Stormy_Sky token (Requirement 44.20), adaptive quality (Requirement 56), the AMD Radeon 780M Baseline_GPU in the Perf_Test (Requirement 15.16 to 15.20), and the `webkit-3d` end-to-end project (Requirement 55.11 to 55.13). Requirement 57 adds E2E_PORT and Requirement 58 runs the rest in three Lanes. The Isometric_Track sections below stay for the record only.

The design preserves the established architecture: pure, deterministic, DOM-free logic in `src/model`, `src/sim`, `src/data` and `src/services`; all DOM, SVG, canvas, animation and three.js code in `src/ui`, with `three` imported only under `src/ui/three/`. The core new idea is a single pure **Scene_State** builder in `src/sim` that both renderers draw from and that the hidden **Scene_Mirror** serializes to the DOM, so the 3D house is fully testable without a GPU.

Every fact below comes from reading the current code: `src/ui/app.ts`, `context.ts`, `store.ts`, `dom.ts`, `format.ts`, `live-region.ts`, the screens and components, `src/sim/*`, `src/model/*`, `src/services/*`, `src/data/*` and its loaders, `src/i18n/en.json`, `src/ui/styles/tokens.css`, the tests under `tests/`, and the steering files — not assumed.

### What stays unchanged

- `src/sim/engine.ts`, `src/sim/scoring.ts` and the damage/applicability/modifier tables. Requirement 20 pins them with hash and literal tests.
- `src/data/events.json`, `src/data/threats.json`, `src/data/items.json`. Pinned by hash.
- The Decision_Catalog structure, every `correctOptionId`, explanation, `sourceUrls`, `threat`, `room` and the Decision_Schedule. Only wrong-option texts, the `winter-storm-heating` prompt, and Shortened_Correct_Options may change.
- Safety advice: still only from `docs/official-guidance.md`, every line links its source.
- Privacy, branding, unofficial-status, accessibility and token rules from the steering files.

## Architecture

### Layering and the one renderer

```mermaid
graph TD
  subgraph pure["Pure logic (no DOM, no three) "]
    SS["src/sim/scene.ts — buildSceneState()"]
    LIGHT["src/sim/lighting.ts — lightingState()"]
    WEATHER["src/sim/weather.ts — Weather_Plan, Water_Level, particle budget"]
    CAM["src/sim/camera.ts — camera target, drag clamp, DPR cap"]
    SCHED["src/sim/render-scheduler.ts — Render_Scheduler"]
    TL["src/sim/timeline.ts — hour position, lanes"]
    VERDICT["src/sim/verdict.ts — verdict()"]
    HUNT["src/sim/hunt.ts — Hunt_Answer reducer, progress, Shopping_List, Wicks_House_Layout"]
    PROPS["src/sim/stage-items.ts — Item_Props / Missing_Outlines"]
    LOOKM["src/model/look.ts — Default_Look, Look_Roll, validation, migration"]
    SPOTS["src/data/search-spots.* — Search_Spot_Map"]
  end
  subgraph ui["src/ui (DOM / SVG / canvas)"]
    HV["HouseView controller (renderer switch + Scene_Mirror)"]
    MIRROR["#scene-mirror serializer"]
    SIMPLE["SimpleStage renderer (SVG)"]
  end
  subgraph three["src/ui/three (only place importing three)"]
    H3D["House3D renderer"]
    KIT["primitive kit, materials, avatar/wick builders"]
  end
  SS --> HV
  LIGHT --> HV
  WEATHER --> HV
  CAM --> H3D
  SCHED --> H3D
  HV --> SIMPLE
  HV --> H3D
  HV --> MIRROR
  SS --> MIRROR
```

A single `HouseView` controller in `src/ui/components/house-view.ts` owns the Active_Renderer. It computes the Scene_State (pure), hands it to whichever renderer is active, and writes the Scene_Mirror from the same Scene_State value in the same update. Only one `HouseRenderer` is live at a time; switching renderers disposes the old one and mounts the new one, keeping all game state (Requirement 48.3).

```ts
// src/ui/components/house-view.ts
export interface HouseRenderer {
  readonly kind: "3d" | "simple";
  /** Attach to the Scene_Panel element of the current screen. */
  mount(panel: HTMLElement): void;
  /** Move the one canvas / SVG root to a new screen's Scene_Panel without recreating it. */
  moveTo(panel: HTMLElement): void;
  /** Draw this Scene_State. Pure input; the renderer holds no game rules. */
  setState(scene: SceneState): void;
  /** Counters for the Scene_Mirror after the last rendered frame. */
  counters(): RenderCounters; // { frames, drawCalls, triangles, particles, dpr }
  unmount(): void;
  dispose(): void;
}
```

`House_3D` keeps exactly **one** `WebGLRenderer` and **one** `<canvas>` for the whole page session (Requirement 42.7). The canvas is re-parented between screens with `moveTo`, never recreated, so a screen change makes no second WebGL context. The 3D Creator_Preview shares this one renderer by drawing a second viewport in the same frame (see Render_Scheduler), not a second canvas.

### Module layout (new files)

```
src/
  model/
    look.ts                 NEW: Survivor_Look/Pet_Look types, Default_Look, Look_Roll, describeLook, validation+migration helpers (pure)
  sim/
    verdict.ts              NEW: verdict(outcome) -> "pass"|"fail"|"zombified"
    timeline.ts             NEW: hourPosition(hour), lane assignment
    weather.ts              NEW: Weather_Plan, waterLevel(hour), particleCount(threat,width,reduced)
    lighting.ts             NEW: lightingState(...), dawnMix(hour)
    camera.ts               NEW: cameraTargetFor(room, aspect), clampDrag(drag), dprCap(dpr, width)
    render-scheduler.ts     NEW: pure Render_Scheduler state machine
    scene.ts                NEW: buildSceneState(input) -> SceneState (the shared description)
    scene-mirror.ts         NEW: serializeScene(scene) / parseScene(text) (round-trip pair)
    stage-items.ts          NEW: stageItemProps(household, inventory, spots) -> Item_Prop/Missing_Outline list
    hunt.ts                 NEW: Hunt_Answer reducer, hunt progress, Shopping_List, Need_Quantity
    wicks-house.ts          NEW: Wicks_House_Layout (seeded), Practice_Inventory reducer
    label.ts                NEW: capitalizeLabel() (pure, shared by every screen)
    renderer-choice.ts      NEW: activeRenderer(choice, webgl, contextLost, quality)
    quality.ts              NEW (Checkpoint_Fixes): Quality_Level, nextQualityLevel(), qualitySettings(), WarmUp sampler, parseQualityHold()
    lightning.ts            NEW (Checkpoint_Fixes): seeded Lightning_Event scheduler (flash counts, timings)
    house-layout.ts         EXTENDED (exists since task 1.13): Liftable_Wall list, cutawayFor(room, aspect) -> Lifted_Walls, segment/box helpers
  data/
    search-spots.json       NEW: Search_Spot_Map (16 spots)
    loaders/
      search-spots.loader.ts NEW: validates the Search_Spot_Map, fails loudly
  services/
    app-state.ts            EXTENDED: STATE_VERSION 2, look on every member, hunt answers, settings.graphics, v1 migration
  ui/
    components/
      house-view.ts         NEW: Active_Renderer owner, Scene_Mirror writer
      simple-stage.ts       NEW: SVG renderer (replaces stage.ts scene; keeps Timeline + card mount)
      title-screen.ts       NEW
      creator-card.ts       NEW: one Survivor/Pet Creator_Card with look controls + Trait_Cards
      hunt.ts               NEW: Supplies_Hunt screen states (mode choice, search, meeting, shopping, Wick's house)
      finale.ts             NEW: Dawn_Finale / Zombie_Finale
      timeline-track.ts     NEW: proportional Timeline_Track (replaces stage.ts timeline)
      weather-layer.ts      NEW: Simple_Stage still-weather SVG + text
      still-kit-choice.ts   NEW: Still_Kit_Choice button for reduced-motion Flashlight_Moment
      graphics-setting.ts   NEW: the "Graphics: 3D / Simple" radio, added to settings-panel
      look-controls.ts      NEW: radio groups + Roll the dice + describeLook text
    svg/
      rooms.ts              NEW: Simple_Stage room illustrations with Props (data-prop) and look-aware avatars
      item-props.ts         NEW: Item_Prop / Missing_Outline SVG by item
    screens/
      household.ts          EXTENDED: becomes the Character_Creator host (keeps every id)
      night.ts              EXTENDED: uses HouseView + timeline-track + one-verdict card + per-card Wick line
      result.ts             EXTENDED: Finale first, Autopsy below
    three/
      renderer.ts           NEW: the one WebGLRenderer, DPR cap, resize, context-loss hooks
      house3d.ts            NEW: House3D renderer implementing HouseRenderer
      scene-graph.ts        NEW: build the house, rooms, props, parallax layers from SceneState
      primitives.ts         NEW: box/cylinder/sphere/capsule helpers, rounded forms, outline shell
      materials.ts          NEW: flat-shaded material cache keyed by token color
      tokens.ts             NEW: read Design_Token colors from computed CSS custom properties
      avatar3d.ts           NEW: chibi Survivor/Pet builder from Survivor_Look/Pet_Look
      wick3d.ts             NEW: Wick model
      lights.ts             NEW: apply Lighting_State to three.js lights, incl. the Flashlight_Beam cone mesh + spotlight
      quality-controller.ts NEW (Checkpoint_Fixes): feeds rendered Frame_Samples to src/sim/quality.ts, applies qualitySettings()
      weather3d.ts          NEW: one InstancedMesh per Weather_Effect, lightning scheduler
      camera-rig.ts         NEW: Camera_Rig, tween, View_Drag, picking (raycast)
      creator-preview.ts    NEW: turntable viewport sharing the one renderer
      constants.ts          NEW: geometry sizes, camera angles, light intensities, shadow sizes (exempt from token rule)
      proof.ts              NEW: the /?proof=3d screen (removed in Group 2)
scripts/
  check-three-chunk.mjs     NEW: post-build size check (fails if three in main entry; logs/warn gzip size)
tests/
  unit/        verdict, timeline, weather, lighting, camera, render-scheduler, scene-mirror round trip,
               hunt, wicks-house, stage-items, look (default/roll/migration), search-spots loader,
               renderer-choice, decision content (length ratio, giveaway, shortened excerpts), pinning,
               layers (extended), size-check
  property/    see Correctness Properties
  e2e/         3d/** (chromium-3d; the @webkit-smoke subset also in webkit-3d), plus adapted existing specs
  perf/        frame-time Perf_Test (own config playwright.perf.config.ts, never in test:e2e)
e2e-port.ts    NEW (repo root, imported by both Playwright configs): readE2EPort(env) -> number
docs/progress-log/
  lane-b.md, lane-c.md   NEW: Lane_Logs, folded into docs/progress-log.md by Lane A on merge
```

### Renderer boundary enforced by the layers test

`tests/unit/layers.test.ts` already scans every `src` file for DOM identifiers and one-way imports. It is extended with two rules so the three.js boundary holds:

1. **`three` import scope**: any file that imports `"three"` (or a `three/...` subpath) must live under `src/ui/three/`. The test parses import specifiers (it already has `importsOf`) and fails if a `three` import appears elsewhere. This is Requirement 27.2 and 55.2.
2. **Main-chunk cleanliness** is enforced at build time by `scripts/check-three-chunk.mjs` (below), not by the layers test; the layers test covers the source side.

`src/ui/three/*` is still `ui`, so DOM access there is allowed; the pure modules it consumes (`camera.ts`, `lighting.ts`, `render-scheduler.ts`, `scene.ts`) stay DOM-free and three-free.

### Active_Renderer resolution

```ts
// src/sim/renderer-choice.ts  (pure)
export type RendererChoice = "3d" | "simple";
export type ActiveRenderer = "3d" | "simple";
/** Requirement 48.4, 48.7, 49.1, 56.8: Simple whenever WebGL is unavailable, a context was lost, or adaptive quality reached "simple". */
export function activeRenderer(
  choice: RendererChoice | undefined, webgl2: boolean, contextLost: boolean, quality: QualityLevel = "high",
): ActiveRenderer {
  if (!webgl2 || contextLost || quality === "simple") return "simple";
  if (choice === "simple") return "simple";
  if (choice === "3d") return "3d";
  return webgl2 ? "3d" : "simple"; // no saved choice: 3D when WebGL2 is present
}
```

`WebGL_Support` is probed once in `src/ui` by creating a throwaway canvas and asking for a `webgl2` context (Requirement 48.4 / the Glossary's `WebGL_Support`). `settings.graphics` is written only when the user picks an option (Requirement 48.2, 48.4): the default is derived, never persisted. A `webglcontextlost` event sets a session-only `contextLost` flag that is never saved (Requirement 49.3). The session-only Quality_Level (Requirement 56.12) is the fourth input; neither it nor `contextLost` ever changes `settings.graphics`.

### App flow and navigation

```mermaid
flowchart LR
  T[Title_Screen] --> C[Character_Creator #nav-household]
  C -->|Next| H[Supplies_Hunt #nav-hunt]
  H -->|mode| RH[Real_House_Mode]
  H -->|mode| WH[Wicks_House_Mode]
  RH --> FM[Family_Meeting]
  FM --> SL[Shopping_List]
  SL -->|Next| TH[Threat_Screen #nav-threat]
  TH -->|Next| QL[Quick_List #nav-supplies]
  QL -->|Start| N[Night_Stage #nav-night]
  N --> F[Finale] --> R[Result/Autopsy #nav-result]
  R --> M[Field Manual #nav-manual]
```

Screen ids stay `household`, `hunt` (new), `threat`, `supplies` (the Quick_List), `night`, `result`, `manual` (Requirement 40.2). Nav order: household, hunt, threat, supplies, night, result, manual (Requirement 40.3). Nav locks (Requirement 40.6): `hunt` and `supplies` locked while no Survivor; `night` and `result` locked while no Survivor or no Threat; `household`, `threat`, `manual` never locked. The Title_Screen stays outside the nav (Requirement 40.10).

`SCREEN_IDS` in `context.ts` gains `"hunt"`. The hunt sub-steps (mode choice, Real_House_Mode, Wicks_House_Mode, Family_Meeting, Hunt_Result, Shopping_List) are states of the `hunt` screen, not nav items (Requirement 40.2), held in session memory with the Hunt_Answers in Storage (Requirement 40.8).

`app.ts`'s `lockReason` changes from "threat required for supplies" to the new locks (Requirement 26.24). During Delivery_Group 2/3, before Group 4 ships the hunt, the Character_Creator's Next still goes to the Threat_Screen (Requirement 28.11); Group 4 flips it to the Supplies_Hunt.

### Delivery groups and gates

Group 1a is done: it ended with a **draft** deploy and the Checkpoint (Requirement 51). The rest runs in three Lanes (Requirement 58, see "Lanes and worktrees" below). Each Lane runs its groups in order (Requirement 28.1). When a Lane A group is complete, Lane A merges `lane-b` and `lane-c` into `main`, runs `npm run build`, `npm test`, `npm run test:e2e` all green (0 failed, 0 skipped, all three e2e projects — Perf_Test excluded, Requirement 29.17), records the Three_Chunk gzip size, redeploys with `netlify deploy --prod --build`, and writes a `docs/progress-log.md` entry with date, URL and a 200 check (Requirements 28.3, 28.7). Lanes B and C never deploy (Requirement 28.13). `npm run test:perf` runs only at the final gate on Lane A, alone on the machine (Requirements 15.14, 58.10, 58.11).

| Lane | Group | Content (3D_Track) |
|---|---|---|
| — | 1a (done) | Pinning tests (Req 20); 3D_Proof + Three_Chunk + size script; Draft_Deploy; Checkpoint: 3D_Track kept |
| A | — | E2E_PORT in both Playwright configs (Req 57), before Lanes B and C run e2e |
| A | 2 | **Checkpoint_Fixes first** (Cutaway 42.12–42.16, lights out 44.14–44.19, Stormy_Sky 44.20, Particle_Budget_3D, lightning 13.14/13.15, adaptive quality Req 56, Baseline_GPU Perf_Test 15.16–15.20, `webkit-3d` 55.11–55.13); then HouseView + House_3D + Simple_Stage + Scene_Mirror + Graphics_Setting + Context_Loss + 3D a11y + card/room/verdict/label/Wick fixes (Req 1–6, 32, 42, 43, 45–50, 53, 54); first Perf_Test (delivered, not run until the final gate) |
| B | 1b | Art_Addendum (Req 24); decision fixes (Req 17, 18, 19, 21) |
| B | 3 | Title_Screen, Character_Creator, saved looks, migration (Req 7, 8, 33, 34) |
| B | 5 (part) | Finale (Req 9) |
| C | 4 (pure) + 5 (part) | Search_Spot_Map + loader, hunt reducer, progress, Shopping_List, Wicks_House_Layout, Practice_Inventory, stage item props; Timeline_Track (Req 10) |
| C | 4 (screens) | after Lane A's House_View is merged into `lane-c`: Supplies_Hunt (both modes), Family_Meeting, Shopping_List, Quick_List, flow, found items (Req 35–41) |
| A | 6 | Weather, lighting, earthquake shake, motion polish, performance, reduced motion (Req 11–16, 44); weather Perf_Test cases |
| A | final gate | merge all, full gate, `npm run test:perf` alone (both GPUs), prod deploy |

### Lanes and worktrees (Requirement 58)

`.kiro/specs/showtime/lanes.md` is the authority on which files each Lane owns; this section fixes the mechanics.

```mermaid
flowchart LR
  A0["main (Lane A): E2E_PORT"] --> WT["git worktree add ../zombie-ready-lane-b -b lane-b<br/>git worktree add ../zombie-ready-lane-c -b lane-c"]
  WT --> A2["Lane A: Checkpoint_Fixes, Group 2"]
  WT --> B["Lane B (5174): 1b, 3, Finale"]
  WT --> C1["Lane C (5175): Group 4 pure, Timeline_Track"]
  A2 -->|merge lane-b, lane-c; full gate; prod deploy| M2["main after Group 2"]
  M2 -->|git merge main into lane-c| C2["Lane C: Supplies_Hunt screens"]
  M2 --> A6["Lane A: Group 6"]
  A6 -->|merge all; full gate; test:perf alone; prod deploy| F["final gate"]
```

- **Setup.** Lane A lands Requirement 57 on `main` first, then creates both worktrees from that commit. Each worktree runs its own `npm install` (no shared `node_modules`, `dist`, `test-results`, `.playwright-mcp`) (Requirement 58.14).
- **Ownership.** A Lane edits only its own files. Shared_Files (`src/i18n/en.json`, `src/ui/app.ts` / `src/ui/context.ts` router, `src/ui/styles/tokens.css`, the credits of `README.md`) take additions only: new keys, new screen ids, new tokens, new credit rows. To keep merges mechanical, each Lane adds its i18n keys under its own top-level prefixes (for example Lane B `title.*`, `creator.*`, `finale.*`; Lane C `hunt.*`, `meeting.*`, `shopping.*`, `timeline.*`; Lane A `quality.*`, `graphics.*`, `stage.*`) and its tokens in its own commented block of `tokens.css`. A needed change to another Lane's file goes into the Lane_Log as a request (Requirement 58.6).
- **Logs.** Lanes B and C write `docs/progress-log/lane-b.md` / `lane-c.md`, same entry format as `docs/progress-log.md`. Lane A folds new entries into `docs/progress-log.md` in date order, naming the Lane, as part of each merge commit (Requirement 58.8, 58.9). Additions to `docs/blockers.md` are append-only from every Lane.
- **Rhythm.** Every Lane commits after every task with the task number in the message. After each of its groups, Lane B or C merges `main` into its branch and runs `npm test` and `npm run test:e2e` with its own E2E_PORT (Requirement 28.14). After each of its own groups, Lane A merges `lane-b` and `lane-c`, resolves conflicts (keeping both sides' additions in Shared_Files), runs the full gate, and only then deploys to production (Requirement 28.3, 58.13).
- **Deploys and perf.** Only Lane A deploys. `npm run test:perf` runs only at the final gate on Lane A with no other Lane's suite running, because parallel suites would distort frame times (Requirement 58.10, 58.11).
- **Optional tasks.** Tasks marked `*` are skipped in every Lane (Requirement 28.15).

## Components and Interfaces

### Scene_State (`src/sim/scene.ts`)

The single pure description both renderers draw and the Scene_Mirror serializes (Requirement 50.1, 50.2).

```ts
export interface SceneState {
  readonly renderer: "3d" | "simple" | "iso";
  readonly room: StageRoomId;            // focused room (Requirement 3.8)
  readonly rooms: readonly SceneRoom[];  // all eight, each with its Props
  readonly items: readonly SceneItem[];  // Item_Props and Missing_Outlines at spots
  readonly avatars: readonly SceneAvatar[];
  readonly wick: { readonly expression: WickExpression };
  readonly weather: readonly WeatherEffectId[]; // sorted
  readonly windows: "lit" | "dark";
  readonly farWindows: "lit" | "dark";
  readonly lights: "on" | "off";
  readonly flashlight: "on" | "off";
  readonly flashlightBeam: "on" | "off";          // Requirement 44.16, 44.18 ("off" under Simple)
  readonly liftedWalls: readonly LiftableWallId[]; // sorted; Requirement 42.16 (empty under Simple)
  readonly quality: QualityLevel;                  // Requirement 56.10 ("simple" under Simple)
  readonly dawnMix: number;   // 0..1, two decimals in the mirror
  readonly waterLevel: number; // 0..1
  readonly camera: "moving" | "still";
  readonly motion: "full" | "reduced";
  readonly particles: number;
  readonly shakeCount: number;
  readonly preview: ScenePreview | null; // Creator_Preview, when a Creator_Card is open
  readonly contextLost: boolean;
}
export interface SceneRoom { readonly room: StageRoomId; readonly props: readonly string[]; }
export interface SceneItem { readonly itemId: string; readonly spot: string; readonly room: StageRoomId; readonly held: boolean; }
export interface SceneAvatar { readonly memberId: string; readonly reaction: AvatarReaction; readonly look: SurvivorLook | PetLook; }
export interface ScenePreview { readonly memberId: string; readonly renderer: "3d" | "simple"; readonly look: SurvivorLook | PetLook; readonly turntable: "turning" | "paused" | "still"; }
```

`buildSceneState` takes the Household (with looks), Inventory, Threat, current screen/card, hour, presented events, Fall_Hour, Reduced_Motion_Preference and viewport-width class (Requirement 50.1). It composes the pure sub-functions (`weather.ts`, `lighting.ts`, `stage-items.ts`, `label.ts`) so the whole scene is deterministic and GPU-free.

### Scene_Mirror (`src/sim/scene-mirror.ts` + `house-view.ts`)

`serializeScene(scene)` returns the attribute set; `parseScene(dataset)` rebuilds a `SceneState`; the two are a round-trip pair (Requirement 50.6, Property below). `house-view.ts` applies the attributes to the single `#scene-mirror` element (`hidden`, `aria-hidden="true"`, `data-testid="scene-mirror"`, out of the tab order, hidden in print — Requirement 50.3, 50.10). Root attributes: `data-renderer`, `data-room`, `data-weather`, `data-windows`, `data-far-windows`, `data-lights`, `data-flashlight`, `data-dawn-mix`, `data-water-level`, `data-camera`, `data-motion`, `data-particles`, `data-shake-count`, `data-frames`, `data-draw-calls`, `data-triangles`, `data-dpr`, `data-context-lost` (Requirement 50.4), plus `data-lifted-walls`, `data-flashlight-beam` and `data-quality` (Requirement 50.12), which the serializer and parser round-trip like the rest. One child per room (`data-room` + `data-prop` children), one per Item_Prop/Missing_Outline (`data-item`, `data-spot`, `data-held`), one per avatar (`data-member`, `data-reaction`, `data-look-*`), one for Wick (`data-expression`), and a `data-preview` element only while a Creator_Card is open (Requirement 50.5, 50.11). Under Simple, `data-frames`/`data-draw-calls`/`data-triangles` are `0` (Requirement 50.7). Counters update after each rendered frame; everything else updates in the same animation frame as the House_View (Requirement 50.8).

### HouseView controller (`src/ui/components/house-view.ts`)

Owns the Active_Renderer, the `#scene-mirror`, the WebGL2 probe, and the Context_Loss handler. Public surface used by screens:

```ts
export interface HouseView {
  readonly scenePanel: HTMLElement;          // the Scene_Panel element to place in each screen
  readonly mirror: HTMLElement;              // #scene-mirror
  setScene(scene: SceneState): void;         // draws + writes the mirror in one update
  focusRoom(room: StageRoomId): void;        // Camera_Pan (or instant under reduced motion)
  activeRenderer(): ActiveRenderer;
  setGraphics(choice: RendererChoice): void; // switch within 1 s, keep state (Req 48.2)
  dispose(): void;
}
```

Screens that show the house (Title, Creator, Hunt, Night, Finale) call `houseView.scenePanel` to place the Scene_Panel and `setScene` whenever state changes. The controller decides which renderer draws and keeps the Scene_Mirror equal to the drawn state.

### SimpleStage renderer (`src/ui/components/simple-stage.ts`, `svg/rooms.ts`, `svg/item-props.ts`)

The existing flat cross-section (today's `stage.ts` + `svg/art.ts` room art) becomes the `Simple` `HouseRenderer`. It carries the fixes of Requirements 1, 4, 5, 6, the Props of Requirement 2 (each SVG prop marked `data-prop`), the look-aware 2D SVG avatars (Cast_Strip), lit/dark windows, Item_Props and Missing_Outlines, and the still weather forms of Requirement 11.14 drawn as static SVG with no Particles (Requirement 48.10, 52.4). The Camera_Pan is the existing CSS `transform` slide of the room layer; no Particles.

### House3D renderer (`src/ui/three/*`)

- **`renderer.ts`**: creates the one `WebGLRenderer` (antialias on, `powerPreference: "high-performance"`), sets pixel ratio to `dprCap(devicePixelRatio, width)` (Requirement 46.7), no post-processing (Requirement 42.9), registers `webglcontextlost`/`webglcontextrestored`.
- **`primitives.ts`**: `box`, `cylinder`, `sphere`, `capsule`, plus rounded/bevelled variants built in code, and an outline approach: a slightly scaled back-face "shell" mesh in the Design_Token outline color (cheap, one extra mesh per prop group, counted against the draw budget). Flat shading via `MeshLambertMaterial`/`MeshToonMaterial` with `flatShading: true` where supported, else `MeshStandardMaterial({ flatShading: true })` (Requirement 42.3, 24.10). **Resolved decision 1** picks `MeshLambertMaterial` for the cozy flat look at the lowest cost.
- **`tokens.ts`**: reads every color from the computed CSS custom properties of `:root` (Requirement 42.4, 53.4), mirroring the existing `readColors()` in `share-card.ts`. A small cache maps token name → `THREE.Color`.
- **`materials.ts`**: a material cache keyed by `(tokenColor, kind)` so repeated props share one material and instancing is possible — part of meeting ≤150 draw calls / ≤150k triangles (Requirement 47.1, 47.2). Props that repeat (e.g. fence posts, far houses) use `InstancedMesh`; merged static geometry is used for walls/floors.
- **`scene-graph.ts`**: builds the dollhouse from `SceneState.rooms`: main floor (kitchen, living room, front door hall, garage), upper floor (bedroom, bathroom), basement below, yard beside, roof cut away (Requirement 42.2). Room coordinates are named constants in `constants.ts`.
- **`avatar3d.ts` / `wick3d.ts`**: chibi figures (≤16 meshes each; Wick ≤12 — Requirement 43.8) built from capsule body, sphere head, capsule limbs, with skin tone on head/hands, 8 hair shapes, outfit color, accessory shapes, cane/wheelchair shapes, and the harmless zombified pose (Requirement 43). A look change rebuilds only that member's figure within one frame/100 ms (Requirement 43.7).
- **`lights.ts`**: applies `Lighting_State` (below) — one directional moonlight (the only shadow caster, shadow map by Quality_Level and width — Requirement 44.6, 47.3, 56.4), one hemisphere/ambient, warm point lights for lamps/candles (≤8), one flashlight spotlight plus the Flashlight_Beam cone mesh (below), distance fog, and the whole-scene Lightning_Flash: sky color, hemisphere/ambient intensity and one flash directional light rise together (Requirement 13.7, 44.11).
- **Flashlight_Beam** (in `lights.ts`, Requirement 44.16, 44.17): one open-ended `ConeGeometry` (radial segments from `constants.ts`) with a `MeshBasicMaterial` in the flashlight token color, `transparent: true`, `opacity` = `BEAM_OPACITY` (0.25; must stay in (0, 0.5]), `depthWrite: false`, `castShadow: false`, built once and toggled by `visible`. Its apex sits at the Family_Avatars' hand height in the focused room and its axis points at a target on the room's floor (or the back wall where the floor point is hidden), the same target as the `SpotLight`, so the spotlight's lit circle lands where the cone ends. One mesh, one material: exactly one extra draw call, counted inside the 150 budget. The spotlight `angle` matches the cone half-angle and `penumbra` ≈ 0.5 for a soft edge.
- **`weather3d.ts`**: one `InstancedMesh` per Weather_Effect, instance count from `particleCount(threat, "3d", width, quality, reduced)` within the Particle_Budget_3D (Requirement 44.10, 11.11); Lightning_Events come from the pure seeded scheduler `src/sim/lightning.ts` (≤1 event per 8 s, 1 or 2 flashes per event, never >3 flashes/s — Requirement 13.6, 13.7, 13.14).
- **`quality-controller.ts`**: the UI side of adaptive quality (see "Adaptive quality" below).
- **`camera-rig.ts`**: the Camera_Rig and picking (below).
- **`creator-preview.ts`**: draws the Creator_Preview as a second viewport in the same frame (Resolved decision 2).
- **`proof.ts`**: the `/?proof=3d` screen (Group 1a; removed in Group 2).

### Camera_Rig (`src/sim/camera.ts` pure + `src/ui/three/camera-rig.ts`)

```ts
// src/sim/camera.ts (pure)
export interface CameraTarget { readonly target: Vec3; readonly position: Vec3; }
/** Fixed 45° yaw / 30° pitch; per-room target+distance framing the room's box for aspect 0.4..3 (Req 45.1, 45.2). */
export function cameraTargetFor(room: StageRoomId, aspect: number): CameraTarget;
export interface Drag { readonly yaw: number; readonly pitch: number; }
/** Clamp to ±15° yaw, ±8° pitch; idempotent; zero drag -> base (Req 45.5, 55.1b). */
export function clampDrag(drag: Drag): Drag;
/** min(dpr, 2) above 480 px, min(dpr, 1.5) at <=480 px (Req 46.7). */
export function dprCap(dpr: number, width: number): number;
```

`camera-rig.ts` tweens the Camera_Rig to the target in ≤600 ms ease-in-out (instant under reduced motion — Requirement 45.3, 45.4), applies the `View_Drag` within `clampDrag` (mouse/pen drag > 8 px; touch yaw-only with `touch-action: pan-y`; spring-back ≤600 ms — Requirement 45.5–45.8), adds the Screen_Shake offset to the camera position without moving the target (Requirement 45.12, 12.3), and does picking: a raycast on a tap that moves ≤8 px and lands on a room or Search_Spot runs the same action as the matching DOM button (Requirement 45.10, 53.6). All room/spot clicks also exist as real DOM buttons in a room list and a spot list outside the canvas (Requirement 53.2).

### Cutaway and lifted walls (`src/sim/house-layout.ts` pure, Checkpoint_Fixes)

Task 1.13 added `cutawayFor(focus)`, which lifts the rooms above the focused room, the inside partition on its right and the roof. It never lifted outside walls, so in the garage view the garage's outside right wall (with its window) hid the car's front-right corner (`docs/blockers.md`). The rule becomes geometric and testable:

```ts
export type LiftableWallId = string; // e.g. "partition:kitchen|hall", "outer:garage:right", "floor:bathroom", "roof"
export interface LiftableWall { readonly id: LiftableWallId; readonly box: Box3; readonly ownerRoom: StageRoomId | null; readonly kind: "partition" | "outer" | "floor" | "roof"; }
export const LIFTABLE_WALLS: readonly LiftableWall[]; // every wall, slab and roof piece House_3D builds as its own group
/** Requirement 42.12-42.15. Pure; sorted ids. */
export function cutawayFor(room: StageRoomId, aspect: number): readonly LiftableWallId[];
```

`cutawayFor` takes the camera position from `cameraTargetFor(room, aspect)`, and for every Prop of the room (boxes from `src/sim/room-props.ts`) casts segments from the camera to the eight corners of the Prop's box. A Liftable_Wall is lifted when any segment intersects its box (slab test), except the focused room's own floor slab and back walls, which are never in the list. The old structural lifts (rooms above, roof) stay as a union so the house reads the same as in the proof. For the garage this lists `outer:garage:right`; its window panes are children of that group, so they lift with it, and the window lit/dark state stays in the status text (Requirement 42.15, 13.4). Property 36 checks that (a) every intersecting Liftable_Wall is listed and (b) every Prop corner projects inside the camera frustum, for every room and aspect from 0.4 to 3. If (b) fails for a room, the fix is in `cameraTargetFor` (target or distance), not in the Cutaway. `house3d.ts` applies the union of both ends of a Camera_Pan during the pan, then the new room's set, as today. The Scene_Mirror writes the set as `data-lifted-walls`.

### Render_Scheduler (`src/sim/render-scheduler.ts` pure)

```ts
export type SchedulerState = "idle" | "once" | "running";
export type SchedulerInput =
  | "invalidate" | "animationStart" | "animationEnd" | "ambientOn" | "ambientOff"
  | "hidden" | "visible" | "reducedMotionOn" | "reducedMotionOff";
export interface SchedulerStep { readonly state: SchedulerState; readonly render: boolean; readonly requestNext: boolean; }
export function step(state: SchedulerState, input: SchedulerInput, ctx: { reduced: boolean; visible: boolean }): SchedulerStep;
```

- Idle_Scene: no frames, `data-frames` does not grow (Requirement 46.2).
- On `invalidate` (Scene_State change, resize, look change, context change) while visible: render ≥1 frame within 100 ms → `once` (Requirement 46.3).
- While an animation or an Ambient_Loop runs and visible: one frame per display frame from the single `requestAnimationFrame` loop (Requirement 15.5, 46.4).
- 8 s idle with no input: pause idle bob, sway, flicker and Turntable_Turn; weather Particles on the Night_Stage keep running (Requirement 46.5).
- Hidden document or hidden House_View screen: stop rendering, request no frame; resume one frame when both visible (Requirement 46.6).
- Reduced motion: never runs continuously from an Ambient_Loop; renders only on invalidate/resize/context change (Requirement 15.11, 46.1).

`house-view.ts` runs the one rAF loop driven by this scheduler; the `Frame_Counter` (`data-frames`), `data-draw-calls`, `data-triangles`, `data-particles`, `data-dpr` come from `renderer.counters()`.

The Turntable_Turn is an Ambient_Loop the scheduler runs only while a 3D Creator_Preview is visible, the document is visible and reduced motion is off, ≤1 full turn / 10 s, paused after 8 s idle, stopped when the card closes or the screen/document hides (Requirement 46.10). A look change renders the preview within one frame/100 ms even while paused or under reduced motion (Requirement 46.11, 43.7).

### Adaptive quality (`src/sim/quality.ts` pure + `src/ui/three/quality-controller.ts`, Requirement 56)

```ts
// src/sim/quality.ts (pure, no DOM, no three)
export type QualityLevel = "high" | "medium" | "low" | "simple";
export const QUALITY_ORDER: readonly QualityLevel[] = ["high", "medium", "low", "simple"];
export const STEP_P95_MS = 25;      // high->medium, medium->low
export const SIMPLE_P95_MS = 40;    // low->simple
export const WARM_UP_MS = 3000;     // summed sample time to close a window
export const MIN_SAMPLES = 20;

export function p95(samples: readonly number[]): number; // nearest-rank 95th percentile
/** Requirement 56.3. Never steps up; deterministic. */
export function nextQualityLevel(samples: readonly number[], level: QualityLevel): QualityLevel {
  if (level === "simple" || samples.length < MIN_SAMPLES) return level;
  const p = p95(samples);
  if (level === "low") return p > SIMPLE_P95_MS ? "simple" : "low";
  return p > STEP_P95_MS ? (level === "high" ? "medium" : "low") : level;
}

export interface QualitySettings {
  readonly dpr: number; readonly shadowMap: 0 | 1024 | 2048; readonly shadows: boolean;
  readonly particleBudget: number; readonly pointLightShadows: false;
}
/** Requirement 56.4. high = DPR_Cap + 47.3 map + full budget; medium = dpr<=1, 1024, half budget; low = medium + shadows off. */
export function qualitySettings(level: Exclude<QualityLevel, "simple">, width: number, devicePixelRatio: number): QualitySettings;

/** Warm-up sampler: a pure reducer over rendered-frame events (Requirement 56.6, 56.7, 56.16). */
export interface WarmUp { readonly samples: readonly number[]; readonly lastT: number | null; readonly totalMs: number; }
export type FrameEvent =
  | { kind: "rendered"; t: number; running: boolean; visible: boolean }
  | { kind: "gap" };  // idle, hidden, or a "once" render after idle: breaks the interval chain
export function addFrame(w: WarmUp, e: FrameEvent): WarmUp;  // only running+visible consecutive frames add an interval
export function windowReady(w: WarmUp): boolean;             // totalMs >= WARM_UP_MS && samples.length >= MIN_SAMPLES

/** Requirement 56.13: test-only switch from sessionStorage "zr-quality-test"; invalid -> null. */
export interface QualityHold { readonly hold?: Exclude<QualityLevel, "simple">; readonly frameMs?: number; }
export function parseQualityHold(raw: string | null): QualityHold | null;
```

**Controller (`src/ui/three/quality-controller.ts`).** It lives in the one rAF loop of `house-view.ts`. After every frame House_3D renders, it calls `addFrame` with `performance.now()`, the Render_Scheduler state (`running`) and `document.visibilityState`; scheduler transitions to `idle`/`once` and visibility changes push a `gap`, so no interval spans an idle gap. It never asks the scheduler for a frame, so under reduced motion (no Ambient_Loop) a window may never fill and the level stays `high` (Requirement 56.16). When `windowReady`, it calls `nextQualityLevel`:

- same level → stop measuring for the page session;
- `medium` / `low` → apply `qualitySettings` within the frame (`renderer.setPixelRatio`, `light.shadow.mapSize` + `shadow.map.dispose()`, `renderer.shadowMap.enabled`, weather `InstancedMesh.count`), invalidate once, and open a new window (re-measure);
- `simple` → `HouseView` switches the Active_Renderer to Simple through `activeRenderer(..., quality)` within 1 s, keeps every Requirement 48.3 value and focus, announces `quality.switchedSimple` once for this switch, and shows the "Try 3D again" button (`quality.tryAgain`) beside the Graphics_Setting and in the Scene_Panel status area, with the status line `quality.runningSimple` (Requirement 56.8, 56.9).

**Try 3D again / Graphics_Setting.** "Try 3D again" sets the level to `high`, re-creates House_3D if it was disposed (a fresh mount on the one canvas, or a new canvas after a Context_Loss as Requirement 49.5 says), opens a new window, hides the button and moves focus to the current screen's heading. Picking "3D" in the Graphics_Setting while the Active_Renderer is Simple does the same. While the controller is the reason for Simple, the radio keeps showing the saved choice (usually "3D"), so re-selecting it is not a change event; the button is the path back, and the status text says why Simple is running. `settings.graphics` is never written by the controller (Requirement 56.11).

**Quality_Hold.** If `parseQualityHold(sessionStorage["zr-quality-test"])` gives `hold`, the controller applies that level and never closes a window; `frameMs` replaces each sample's value before `addFrame`. The `chromium-3d` and `webkit-3d` projects set `{"hold":"high"}` by `addInitScript` in every test except the adaptive-quality spec, which sets `{"frameMs":30}` / `{"frameMs":45}` / `{"frameMs":10}` (Requirement 55.14, 55.15). The Perf_Test sets `{"hold":"high"}` so it measures the full scene (Requirement 15.6). No UI control exists for it.

Context_Loss sets `data-quality="simple"` and opens no window until the user acts (Requirement 56.14). Every level keeps the Requirement 47.1–47.5 budgets; lower levels only reduce cost.

### Lighting_State (`src/sim/lighting.ts` pure)

```ts
export interface LightingState {
  readonly moonlight: { color: TokenName; intensity: number };
  readonly ambient: { color: TokenName; intensity: number };
  readonly warmLightsOn: boolean;   // lamps + candles + lit windows
  readonly flashlightOn: boolean;
  readonly windows: "lit" | "dark";
  readonly farWindows: "lit" | "dark";
  readonly skyColor: TokenName | Mix; // night..sunrise by dawnMix
  readonly fogColor: TokenName | Mix;
  readonly lightningLevel: number;  // 0 normally
}
export function dawnMix(hour: number): number; // 0 up to hour 40, 1 at 72, nondecreasing (Req 13.9)
export function lightingState(ctx: {
  hour: number; lightsOutPresented: boolean; flashlights: number; threat: ThreatId;
  fallHour: number | null; reduced: boolean; lightning: number; // 0..1, forced to 0 when reduced
}): LightingState;
```

Lights-out numbers (Requirement 44.14–44.17, Checkpoint_Fixes). `lightingState` returns intensities as plain numbers (light intensities are exempt from tokens, Requirement 53.4), from named constants in `src/sim/lighting.ts` that `src/ui/three/constants.ts` re-exports:

| Field | Lights on | Lights out |
|---|---|---|
| `ambient.intensity` (hemisphere) | `AMBIENT_ON` (by Dawn_Mix) | `AMBIENT_ON × LIGHTS_OUT_AMBIENT_FACTOR`, factor `0.3` (must be ≤ 0.35) |
| each warm point light (`warmLights[i].intensity`) | `WARM_ON` | `0` |
| `windows` | `lit` | `dark` (pane material switched to `--scene-window-dark`) |
| `moonlight.intensity` | by Dawn_Mix | unchanged, so the yard and silhouettes still read |
| `flashlightBeam` / `flashlightOn` | `off` | `on` iff `flashlights >= 1` |

The interface gains `readonly warmLights: readonly number[]` and `readonly flashlightBeam: boolean`; `warmLightsOn` stays as the derived boolean. Text contrast is unaffected because every text sits on a DOM panel (Requirement 44.19).

Whole-scene lightning (Requirement 13.7, 13.15): `lightingState` takes `lightning: number` in [0, 1] from the Lightning_Event scheduler. At level `l` the sky color mixes toward `--scene-sky-flash` by `l`, `ambient.intensity` is multiplied by `1 + (LIGHTNING_AMBIENT_GAIN − 1) × l` with `LIGHTNING_AMBIENT_GAIN = 2.5` (must be ≤ 3), and the flash directional light gets `LIGHTNING_FLASH_INTENSITY × l`. At `l = 0` the result equals the state without lightning, so an ended event returns exactly to the current Lighting_State. Under reduced motion `lightning` is forced to 0. The sky-luminance cap of Requirement 13.7 is checked on `--scene-sky-flash` by the contrast/flash unit test.

Rules (Requirement 44.1–44.13, 13): warm lights on iff "Lights out" not presented; flashlight on iff "Lights out" presented **and** `flashlights >= 1`; windows lit before "Lights out", dark after, for every threat; far windows dark from hour 0 under a power outage; sky/fog/moonlight interpolate by `dawnMix`; the state is held at the Fall_Hour value when zombified; no Lightning_Flash and no flicker under reduced motion. Warm colors appear only for lamps, candles, lit windows, flashlight, Wick's lantern and the sunrise/wildfire scene colors the Art_Addendum allows (Requirement 44.13).

### Weather_Plan and Water_Level (`src/sim/weather.ts` pure)

```ts
export type WeatherEffectId =
  | "rain" | "windTrees" | "funnel" | "debris" | "flood" | "smokySky" | "embers"
  | "snow" | "frost" | "heatShimmer" | "blazingSun" | "darkFarWindows";
export function weatherPlan(threat: ThreatId): readonly WeatherEffectId[]; // total, pairwise distinct sets (Req 11.18)
export function waterLevel(hour: number): number; // 0 at hour 0, nondecreasing, <= 0.25 (Req 11.10)
export type BudgetRenderer = "3d" | "simple" | "iso";
/** Requirement 11.11 / glossary: Particle_Budget_3D 600/250, Particle_Budget_Simple 60/30 (Simple and Iso). */
export function particleBudget(renderer: BudgetRenderer, width: number, quality: QualityLevel = "high"): number {
  if (renderer !== "3d") return width > 480 ? 60 : 30;
  const full = width > 480 ? 600 : 250;
  return quality === "high" ? full : Math.floor(full / 2); // medium/low: half (Requirement 56.4)
}
/** Kept for the 3D_Proof e2e test and old callers until Group 2 removes the proof: the Simple budget. */
export const PARTICLE_BUDGET = (width: number): number => particleBudget("simple", width);
export function particleCount(threat: ThreatId, renderer: BudgetRenderer, width: number, quality: QualityLevel, reduced: boolean): number;
// 0 under reduced motion; 0 for "simple" (the Simple_Stage draws no Particles); otherwise <= particleBudget(...)
```

The 3D_Proof e2e test (`tests/e2e/3d/proof.spec.ts`) switches from `PARTICLE_BUDGET(width)` to `particleBudget("3d", width)` in the same task that raises the rain count, and `tests/unit/sim/weather.test.ts` gains rows for both renderers, both widths and every Quality_Level. Rain uses most of the 3D budget (for example 480 of 600 drops at 1280 px); two-effect threats split it so the sum stays within budget.

**Stormy_Sky token (Requirement 44.20, 29.34).** Today `--scene-sky-storm: #1c2236` is *lighter* than `--scene-sky-night: #141c44` (relative luminance ≈ 0.0166 vs ≈ 0.0140). It is replaced by a darker, greyer value such as `#15171d` (luminance ≈ 0.0086, ratio ≈ 1.62; HSL saturation ≈ 0.16 against ≈ 0.55 for the night sky). The rule uses the plain luminance ratio `L_night / L_storm ≥ 1.3`, not the WCAG contrast formula `(L1 + 0.05) / (L2 + 0.05)`, because with both colors this dark the +0.05 term makes a 1.3 contrast ratio unreachable. `--scene-fog-storm` is darkened to match. The unit test `tests/unit/storm-sky.test.ts` parses `tokens.css`, computes both values and fails with the measured numbers.

The eight threats map (Requirement 11.2–11.9): hurricane → rain + windTrees (+ darkFarWindows never; power outage only); tornado → funnel + debris; flood → flood + (flood evac line handled in data); wildfire → smokySky + embers; earthquake → cracks (still) + screen shake; winterStorm → snow + frost; heatWave → heatShimmer + blazingSun; powerOutage → darkFarWindows. Each set is non-empty and pairwise different (Requirement 11.18, verified by a unit test).

### Timeline_Track (`src/sim/timeline.ts` pure + `src/ui/components/timeline-track.ts`)

```ts
/** Nondecreasing, 0 at hour 0, 100 at hour 72, within [0,100] (Req 10.14). */
export function hourPosition(hour: number): number; // = clamp(hour/72)*100
/** Assign close markers to separate lanes so no two overlap at a given width (Req 10.12). */
export function assignLanes(markers: readonly { hour: number }[], minGapPercent: number): number[];
```

`timeline-track.ts` draws the horizontal 0–72 track with labels at 0/24/48/72, a Progress_Marker (moon→sun by `dawnMix`), Event markers and Decision markers with different shapes, per-card verdict/outcome text and icons, `aria-current="step"`, lane placement, and the inactive tail after the Fall_Hour (Requirement 10). It keeps the attributes `data-event`, `data-outcome`, `data-decision` and the class `timeline__text` that existing tests read (Requirement 10.8), and exposes a list item only for presented cards; upcoming markers are decorative `aria-hidden` (Requirement 10.9).

### Verdict and labels (`src/sim/verdict.ts`, `src/sim/label.ts` pure)

```ts
export type Verdict = "pass" | "fail" | "zombified";
/** zombified iff meter after the event is 0; else pass/fail by whether the event passed (Req 4.10). */
export function verdict(outcome: { passed: boolean; meterAfter: number }): Verdict;

/** Upper-case the first letter; idempotent; keeps the numbering (Req 5.1, 5.4). */
export function capitalizeLabel(label: string): string;
```

`verdict` replaces the inline `meterAfter > 0 ? survived : zombified` logic in `night.ts`'s `eventCard`. The card shows exactly one Verdict_Stamp reading PASS/FAIL/ZOMBIFIED with `data-verdict` and keeps `data-outcome` (Requirement 4). `card.survived` text is removed; the stamp text is present immediately so the thunk never delays it (Requirement 4.5, 4.7). `capitalizeLabel` is the one pure function behind `capitalizeFirst` in `format.ts`; `format.ts` re-exports it so every screen (avatars, stories, autopsy, result, creator, accessible names) uses the same text (Requirement 5.2, 5.4).

### Per-card Wick line

`ghost-guide.ts` already picks a seeded line per outcome. The Speech_Bubble element gains `data-card` (the current card id) and `data-line` (the I18n key) so a test can prove the bubble belongs to the current card (Requirement 6.6). A new `ghost.line.question.*` list in `en.json` supplies Decision_Card lines (≥3, 1–120 chars, no advice — Requirement 6.3). The line is chosen by the Seed and card id (Requirement 6.10) and announced with the card in one live-region message (already `combinedAnnouncement`).

### Title_Screen (`src/ui/components/title-screen.ts`)

First screen in a fresh session (Requirement 7.1). Shows the House_View at night with lit windows (Simple_Stage SVG first, then House_3D once the Three_Chunk is ready — Requirement 47.9), the `h1` "Zombie-Ready", Wick, the question text, the Unofficial_Notice, and one large Start button that is first in the tab order (Requirement 7.3, 7.7). Fits every Target_Viewport without scrolling (Requirement 7.4, 7.5). Start is interactive before the Three_Chunk loads: activating it shows the Character_Creator on Simple, then House_3D when the chunk is ready (Requirement 47.10). A `performance.mark("title-interactive")` is set once the heading/text/enabled Start button are rendered, and the Three_Chunk request starts only after that mark (Requirement 47.9).

### Character_Creator (`screens/household.ts` extended + `components/creator-card.ts`, `look-controls.ts`)

The household screen keeps every existing id and accessible name: `#new-name`, `#new-type`, `#new-pet-type`, `#nav-household`, `flag-{id}-{flag}`, `new-flag-{flag}`, the Add/Edit/Remove buttons in order, and the "at least one survivor" rule text (Requirement 8.1, 8.10, 33.8). It adds, per member, a Creator_Card with look controls as radio groups (skin tone, hair style, hair color, outfit color, accessory, mobility aid for survivors; coat color, pattern, collar for pets), Trait_Cards for the four flags (keeping ids and coupling rules), a "Roll the dice for {label}" button, and a "Customize look of {label}" opener (Requirement 33). Each selected option shows a text/check mark, not color alone (Requirement 33.6). Adding a member shows a Walk_In ≤600 ms (instant under reduced motion — Requirement 8.3, 8.5). The Creator_Preview is the member's House_3D model on a turntable while 3D, the 2D SVG avatar while Simple (Requirement 33.17, 33.20); the look description text (Requirement 34.16) shows next to it, updated on every change (Requirement 53.8).

### Supplies_Hunt (`screens/` via `components/hunt.ts`)

New `hunt` screen with `#nav-hunt`. States: mode choice (two buttons), Real_House_Mode (room → Search_Spot → item answers), Wicks_House_Mode (hidden-object), Family_Meeting, Shopping_List, Hunt_Result. Each room and Search_Spot has a real DOM button (Requirement 36.4, 53.2). Progress text "N of 8 rooms searched" / "M of K items found" (Requirement 36.6). Only Applicable_Items are shown (Requirement 36.8). Locked while no Survivor (Requirement 36.9), needs no Threat. Found/Don't have/Not sure answers map to the same Inventory writes as the Quick_List via the pure `Hunt_Answer` reducer (Requirement 37.3–37.6). Hunt_Answers persist in Storage (Requirement 37.7). Wicks_House_Mode writes only the session-only Practice_Inventory and never touches real state (Requirement 38.10, 38.11). Hunt_Clock: 240 s, hidden while "no timer" or reduced motion (Requirement 38.6, 38.7, 38.17).

### Finale (`screens/result.ts` extended + `components/finale.ts`)

The Finale is a full-screen scene shown before the Autopsy (Requirement 9.1). Dawn_Finale: rising sun, celebrate avatars, Star_Pop stars one by one (Requirement 9.2, 9.3). Zombie_Finale: silly zombie shuffle, Fall_Hour Stamp_Thunk, encouraging text (Requirement 9.5, 9.6). Keeps `#result-headline` and the `quick-thinking-gain` test id (Requirement 9.9). A "See the autopsy" control moves focus to the Autopsy, Badge_Shelf, Share_Card, Replay and Field_Manual link below (Requirement 9.11). Excluded from print (Requirement 9.14).

## Data Models

### Look data (`src/model/look.ts`)

```ts
export const SKIN_TONES = ["skin-1","skin-2","skin-3","skin-4","skin-5","skin-6","skin-7","skin-8"] as const; // 8
export const HAIR_STYLES = ["short-crop","curly","long","ponytail","bun","braids","coily","bald"] as const;   // 8
export const HAIR_COLORS = ["black","dark-brown","brown","auburn","blonde","gray","white"] as const;          // 7
export const OUTFIT_COLORS = ["outfit-1","outfit-2","outfit-3","outfit-4","outfit-5","outfit-6"] as const;     // 6 token ids
export const ACCESSORIES = ["none","glasses","hat","headphones","bow"] as const;                               // 5
export const MOBILITY_AIDS = ["none","cane","wheelchair"] as const;                                            // 3
export const COAT_COLORS = ["cream","brown","black","gray","orange","white"] as const;                         // 6
export const COAT_PATTERNS = ["solid","spots","patches","stripes","socks","tuxedo"] as const;                  // 6
export const COLLAR_COLORS = ["collar-1","collar-2","collar-3","collar-4","collar-5","collar-6"] as const;      // 6 token ids

export interface SurvivorLook {
  readonly skinTone: SkinTone; readonly hairStyle: HairStyle; readonly hairColor: HairColor;
  readonly outfitColor: OutfitColor; readonly accessory: Accessory; readonly mobilityAid: MobilityAid;
}
export interface PetLook { readonly coatColor: CoatColor; readonly coatPattern: CoatPattern; readonly collarColor: CollarColor; }

export function defaultSurvivorLook(id: string, type: SurvivorType): SurvivorLook; // deterministic, spread, infant => none
export function defaultPetLook(id: string, type: PetType): PetLook;
export function rollSurvivorLook(seed: Seed, id: string, type: SurvivorType, roll: number): SurvivorLook; // valid, infant => none
export function rollPetLook(seed: Seed, id: string, type: PetType, roll: number): PetLook;
export function describeLook(label: string, look: SurvivorLook | PetLook): string; // capitalized sentence, i18n (Req 34.16)
export function isValidSurvivorLook(v: unknown): v is SurvivorLook;
export function migrateLook(member: { id: string } & ({ type: SurvivorType } | { type: PetType })): SurvivorLook | PetLook;
```

`Survivor` and `Pet` in `src/model/household.ts` gain a `look` field (Requirement 34.5). Looks are cosmetic: the Simulation_Engine, scoring, applicability, Decision_Questions and Shopping_List never read a look field (Requirement 34.14) — enforced by a unit test (Requirement 29.31).

### AppState version 2 (`src/services/app-state.ts`)

```ts
export const STATE_VERSION = 2;
export interface Settings { readonly soundOn: boolean; readonly noTimer: boolean; readonly graphics?: RendererChoice; }
// Survivor/Pet now carry `look`.
export type HuntAnswer = "found" | "missing" | "unsure";
export interface AppState {
  // ...existing fields...
  readonly v: 2;
  readonly hunt: Readonly<Record<string /* itemId */, HuntAnswer>>; // Hunt_Answers (Req 34.10)
}
```

The validator accepts version 1 **or** 2 (Requirement 34.9). Reading a v1 state migrates silently: every Survivor/Pet gets its `Default_Look`, `hunt` becomes `{}`, every other field is unchanged, no problem reported (Requirement 34.10). A v2 state requires a valid look on every member and reports `household.survivors[i].look.<field>` on a bad field (Requirement 34.11). `settings.graphics` accepts absent / `"3d"` / `"simple"`, any other value is `range` at `settings.graphics` (Requirement 48.5). Export is v2 with looks, hunt and `settings.graphics` (Requirement 34.12, 48.6); import restores an equal state; delete-all clears everything (Requirement 34.13).

### Search_Spot_Map (`src/data/search-spots.json` + loader)

```ts
export interface SearchSpot { readonly id: string; readonly room: StageRoomId; readonly itemIds: readonly string[]; }
export type SearchSpotMap = readonly SearchSpot[]; // exactly 16 spots (Req 35.3)
export function spotOf(itemId: string): string;
export function itemsOf(spotId: string): readonly string[];
export function roomOf(itemId: string): StageRoomId;
export function applicableItemsOf(spotId: string, household: Household): readonly string[];
```

The 16 spots and their items are exactly those listed in Requirement 35.3. `Physical_Item` = the 23 non-Meeting items of `items.json`; `Meeting_Item` = the 10 plan/confirmation ids. The loader fails loudly if an item maps to zero or more than one spot, a Meeting_Item has a spot, a spot is empty, a spot's room is not one of the eight, or a room lacks an always-applicable item (Requirement 35.4, 35.5). Need_Quantity: water `waterNeedGallons(survivors)`, flashlights 1/survivor, daysOfFood 3, blankets 1/survivor (Glossary, Requirement 37.14).

### Hunt reducer, Shopping_List, Wick's house (`src/sim/hunt.ts`, `src/sim/wicks-house.ts`)

```ts
export function applyHuntAnswer(inv: Inventory, itemId: string, answer: HuntAnswer, count?: number): Inventory; // same writes as Quick_List
export interface HuntProgress { readonly roomsSearched: number; readonly itemsFound: number; readonly applicable: number; }
export function huntProgress(household: Household, inv: Inventory, answers: Record<string, HuntAnswer>): HuntProgress;
export interface ShoppingEntry { readonly itemId: string; readonly room: StageRoomId; readonly needQuantity: number | null; readonly unsure: boolean; }
export function shoppingList(household: Household, inv: Inventory, answers: Record<string, HuntAnswer>): readonly ShoppingEntry[]; // exactly applicable missing/unsure, grouped by Room_Map order
export function wicksHouseLayout(seed: Seed, round: number, household: Household): WicksLayout; // deterministic, ⌊0.3n⌋ missing, <=4 per spot
export function applyTake(practice: Inventory, itemId: string, count?: number): Inventory; // Practice_Inventory only
```

### Stage item props (`src/sim/stage-items.ts`)

```ts
export interface StageItem { readonly itemId: string; readonly spot: string; readonly room: StageRoomId; readonly held: boolean; }
/** Exactly the Applicable Physical_Items: held -> Item_Prop, not held -> Missing_Outline; at most 23 (Req 41.1-41.3, 41.11). */
export function stageItemProps(household: Household, inv: Inventory): readonly StageItem[];
```

### Decision content model

The Decision_Catalog keeps its shape (Requirement 17.1). Wrong-option texts are rewritten as Mistake_Options in `en.json` (Requirement 17.2–17.8). Lengths are balanced to `Length_Ratio <= 1.2` (Requirement 18.1); where a full correct option breaks that or names a wrong option's mistake, it becomes a **Shortened_Correct_Option**: a contiguous, same-order, verbatim excerpt of the Guidance_Doc sentence, adjusting only first-letter case and cut punctuation (Requirement 18.11–18.13). The loader rejects any question with `Length_Ratio > 1.2` (Requirement 18.9). The `seededOptionOrder` already in `src/sim/selection.ts` provides the Seed-and-question-id permutation (Requirement 18.4–18.8). `winter-storm-heating` keeps its correct option, id, explanation and URLs; only its prompt and wrong options change to ask where generators and grills belong, with Mistake_Options "in the garage" and "near a window or a door" (Requirement 19).

> Note (reading the current catalog): several correct option texts today are paraphrases, not verbatim guidance excerpts (e.g. `hurricane-evacuate` "Leave right away", `tornado-best-room`, `earthquake-trapped`, `heat-no-ac`, `power-fridge-medicine`, `general-generator`). Requirement 29.18 requires every **final** correct option to appear word-for-word in `docs/official-guidance.md`. The decision-content task (Group 1b) replaces each such correct option with a Shortened_Correct_Option that is a verbatim excerpt, records the old/new text and guidance sentence in `docs/progress-log.md` (Requirement 18.17) and in a pinned fixture under `tests/` (Requirement 18.18, 20.10). Length balancing then rewrites the wrong options around the final correct text.

### Pinning fixture (`tests/fixtures/pinned-decisions.ts` or `.json`)

Holds, per Decision_Question: `correctOptionId`, explanation text, `sourceUrls`, `threat`, `room`, the Decision_Schedule, the pinned prompt (all except `winter-storm-heating`), the final correct option text, and for each Shortened_Correct_Option its old and new literal text (Requirement 20.4, 20.9, 20.10, 18.18). Hash fixtures pin `events.json`, `threats.json`, `items.json` (Requirement 20.1, 20.2, 20.11). An engine-output fixture pins the result for a fixed `(household, inventory, plan, threat, seed, answers)` (Requirement 20.8).

Now I run the prework analysis on the testable acceptance criteria before writing the Correctness Properties.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

These cover the pure logic of this spec only. House_3D rendering, camera tweens, DOM layout, keyboard flows and GPU budgets are verified by the `chromium-3d` end-to-end tests, the axe scans and the Perf_Test (see Testing Strategy), because they are not universal "for all inputs" statements about pure functions.

**Property reflection.** Before writing, the testable criteria were reviewed for redundancy. The monotonic-and-bounded criteria for `hourPosition`, `waterLevel` and `dawnMix` were kept as three properties (Properties 4, 6, 7) because each has a distinct domain and distinct boundary values (0 at 72 vs. ≤0.25 vs. flat until 40). The "deterministic per seed" clauses of `Default_Look`, `Look_Roll`, `seededOptionOrder` and `Wicks_House_Layout` were **not** folded into one property because their shapes differ (a look vs. a permutation vs. a hidden-object layout). The Hunt-reducer equivalence (Property 15) and the Shopping_List contents (Property 16) are separate: one is about per-item Inventory writes, the other about which items are listed. The Scene_State round trip (Property 22) and "items held/missing equal the stage item props" (part of Property 22) are stated together because both are facts about one `SceneState` value. Giveaway (Property 13) is not implied by the Length_Ratio property (Property 11) or the verbatim property (Property 12). No two properties test the same fact.

**Reflection for the Checkpoint_Fixes (Properties 33 to 39).** The new criteria were reviewed against the existing properties. Property 9 was reworded in place to take the renderer and Quality_Level, so the count property and the new budget-function property (Property 34) stay distinct: one bounds what the weather asks for, the other pins the budget values. The lights-out numbers (Property 35) are separate from Property 30, which keeps the on/off switching, dawn and Fall_Hour facts; Property 35 only adds the 35 percent ambient bound, zero warm intensities and the beam. The frustum half of the Cutaway criteria is not a new property, because Property 25 already frames the room box and Props sit inside it; Property 36 covers only the sightline rule. Lightning flash limits stay in Property 31; Property 37 adds the seeded 1-or-2 counts and the whole-scene gain and reversal. The Quality_Controller (Property 33), the warm-up sampler (Property 38) and the level settings (Property 39) are three functions with different inputs, so they stay three properties. The Stormy_Sky rule, the E2E_PORT parser, the Quality_Hold parser, the `webkit-3d` dual path and the Baseline_GPU run are fixed examples or process checks, tested by unit or e2e examples, not properties.

### Property 1: Verdict totality and the zombified rule
*For all* event outcomes `(passed, meterAfter)` with `meterAfter` in `[0, 100]`, `verdict` returns exactly one of `"pass"`, `"fail"`, `"zombified"`; it returns `"zombified"` exactly when `meterAfter === 0`, and `"pass"` exactly when `passed` is true and `meterAfter > 0`.
**Validates: Requirements 4.10, 29.8**

### Property 2: Label capitalization is idempotent and preserves the rest
*For all* label strings `s`, `capitalizeLabel(s)` has an upper-case first character (when non-empty), leaves `s.slice(1)` unchanged, and satisfies `capitalizeLabel(capitalizeLabel(s)) === capitalizeLabel(s)`; the generated numbering (e.g. "adult 2") is unchanged.
**Validates: Requirements 5.1, 5.4, 29.9**

### Property 3: Wick line choice is deterministic and well-formed
*For all* seeds and card ids, the Wick line key chosen for a card is the same for the same `(outcome, seed, id)`, and every line in each list (pass, fail, zombified, question, correct, wrong, unanswered, flashlight, go-bag) is 1 to 120 characters with at least 3 lines per list.
**Validates: Requirements 6.3, 6.10, 29.13**

### Property 4: Timeline position is monotonic and bounded
*For all* hours `h`, `hourPosition(h)` is nondecreasing in `h`, returns 0 at hour 0, returns 100 at hour 72, and never leaves `[0, 100]`.
**Validates: Requirements 10.14, 29.7**

### Property 5: Timeline lanes never overlap
*For all* sets of markers, any two markers assigned the same lane are at least the minimum gap apart in hour position, so no two markers overlap at 320, 390 or 1280 CSS pixels.
**Validates: Requirements 10.12**

### Property 6: Water_Level is bounded and never recedes
*For all* hours `h`, `waterLevel(h)` is 0 at hour 0, nondecreasing in `h`, and never exceeds 0.25.
**Validates: Requirements 11.10, 29.10**

### Property 7: Dawn_Mix is flat then rising, within range
*For all* hours `h`, `dawnMix(h)` is 0 at hours up to 40, 1 at hour 72, nondecreasing in `h`, and within `[0, 1]`.
**Validates: Requirements 13.9, 29.10**

### Property 8: Weather_Plan is total and distinguishing
*For all* eight Threats, `weatherPlan(threat)` is non-empty, and the eight threats have pairwise different sets of Weather_Effects.
**Validates: Requirements 11.18, 29.11**

### Property 9: Particle count stays within the renderer's budget
*For all* threats, renderers, viewport widths, Quality_Levels and reduced-motion flags, `particleCount(threat, renderer, width, quality, reduced)` is 0 when reduced motion is set, 0 for the Simple renderer, and otherwise at most `particleBudget(renderer, width, quality)`.
**Validates: Requirements 11.11, 15.3, 44.10, 47.5, 29.11, 55.1**

### Property 10: Seeded option order is a deterministic permutation that preserves the correct text
*For all* seeds and Decision_Questions, `seededOptionOrder` returns a permutation of the three options (no option lost or repeated), the same order for the same seed and question id, and leaves the final correct option text unchanged.
**Validates: Requirements 18.4, 18.5, 18.8, 29.3**

### Property 11: Option lengths are balanced
*For all* Decision_Questions, the `Length_Ratio` of the three final option texts is at most 1.2.
**Validates: Requirements 18.1, 29.1**

### Property 12: Every final correct option appears verbatim in the guidance
*For all* Decision_Questions, the final correct option text appears word-for-word in `docs/official-guidance.md`, comparing case-insensitively and ignoring whitespace differences only.
**Validates: Requirements 18.12, 29.18**

### Property 13: No giveaway in the options
*For all* Decision_Questions, no final correct option contains the whole text of a wrong option of the same question or a negation phrase ("not a", "not an", "not the", "do not rely on", "never") that quotes a wrong option, and no wrong option contains the whole text of the correct option.
**Validates: Requirements 18.15, 18.16, 29.19**

### Property 14: Search_Spot_Map is total and one-to-one over Physical_Items
*For all* items, every Physical_Item has exactly one Search_Spot, no Meeting_Item has a Search_Spot, every Search_Spot holds at least one Physical_Item, and every Search_Spot is in one of the eight Stage_Rooms.
**Validates: Requirements 35.4, 29.21**

### Property 15: Hunt answers write the same Inventory as the Quick_List
*For all* households and sequences of Hunt_Answers, applying them through the Hunt_Answer reducer yields the same Inventory as the equivalent `setCount`/`setHas`/`setWaterGallons` calls: `found` with a count writes that count, `missing` writes 0 or false, and `unsure` leaves the Inventory unchanged.
**Validates: Requirements 37.3, 37.4, 37.5, 37.6, 29.23**

### Property 16: Shopping_List is exactly the applicable missing or unsure items
*For all* households and Hunt_Answers, the Shopping_List holds exactly the Applicable_Items whose answer is `missing` or `unsure`, each once, grouped by room in Room_Map order, with the Need_Quantity for counted items.
**Validates: Requirements 37.12, 37.13, 29.22**

### Property 17: Wick's house never touches real state
*For all* sequences of Wicks_House_Mode actions, the real Inventory, Plan, Hunt_Answers and saved state are equal to their values before the game; only the session-only Practice_Inventory changes.
**Validates: Requirements 38.10, 38.11, 29.24**

### Property 18: Wicks_House_Layout is deterministic and within limits
*For all* seeds, rounds and households, `wicksHouseLayout` is the same for the same `(seed, round, household)`, marks exactly `⌊0.3 × n⌋` of the `n` Applicable Physical_Items as missing, places every other item in exactly one of the 16 Search_Spots with at most 4 items per spot, and gives every present counted item a whole amount from 1 to its Need_Quantity.
**Validates: Requirements 38.1, 38.2, 38.3, 29.25**

### Property 19: Look migration is valid, stable and preserving
*For all* version 1 states, the migration gives every Survivor and Pet a valid look, returns the same look on every run, leaves every other field equal, and re-validating the migrated state yields an equal state.
**Validates: Requirements 34.10, 29.26**

### Property 20: Export/import round trip keeps looks and the graphics setting
*For all* valid version 2 states with looks, Hunt_Answers and any `settings.graphics`, `importState(exportState(state))` deeply equals `state`.
**Validates: Requirements 34.12, 48.6, 29.27**

### Property 21: Default_Look and Look_Roll are valid, deterministic and infant-safe
*For all* member ids and types, `defaultLook` and `rollLook` return a valid look, return the same look for the same inputs, and give no infant a mobility aid.
**Validates: Requirements 34.6, 34.7, 29.30**

### Property 22: Scene_State is deterministic, round-trips, and its items match the stage props
*For all* game states, `buildSceneState` returns the same `SceneState` for the same inputs, `parseScene(serializeScene(scene))` equals `scene` (including `liftedWalls`, `flashlightBeam` and `quality`), and the scene's held and missing items equal the result of `stageItemProps` for the same household and inventory.
**Validates: Requirements 50.6, 50.12, 55.1, 29.32**

### Property 23: Stage item props cover exactly the applicable physical items
*For all* households and inventories, the stage item props hold exactly the Applicable Physical_Items the inventory holds, the Missing_Outlines are exactly the other Applicable Physical_Items, no item appears twice, and the total is at most 23.
**Validates: Requirements 41.1, 41.2, 41.3, 41.11, 29.32**

### Property 24: Hunt progress is bounded and monotonic
*For all* answer sequences, the count of rooms searched is between 0 and 8 and never decreases when an answer is added, and the count of items found never exceeds the count of Applicable Physical_Items.
**Validates: Requirements 36.6, 36.7, 29.33**

### Property 25: Camera target frames every room for every aspect
*For all* Stage_Rooms and aspect ratios from 0.4 to 3, `cameraTargetFor` returns the same target for the same input and frames the room's bounding box completely inside the view.
**Validates: Requirements 45.1, 45.2, 42.14, 55.1, 55.19**

### Property 26: Drag clamp is bounded and idempotent
*For all* drags, `clampDrag` keeps yaw within 15 degrees and pitch within 8 degrees of the base angle, returns the base angle for a zero drag, and is idempotent.
**Validates: Requirements 45.5, 55.1**

### Property 27: DPR cap follows the width rule
*For all* device pixel ratios and widths, `dprCap` equals the smaller of the device pixel ratio and the width's cap, is at most 2, is at most 1.5 at widths of 480 CSS pixels or less, and is nondecreasing in the device pixel ratio.
**Validates: Requirements 46.7, 55.1**

### Property 28: Render_Scheduler renders on change, never while idle or hidden
*For all* input sequences, the Render_Scheduler renders no frame while idle or hidden, renders at least one frame after an `invalidate` while visible, and never runs continuously from an Ambient_Loop while reduced motion is on.
**Validates: Requirements 46.2, 46.3, 46.6, 15.11, 55.1**

### Property 29: Turntable runs only under the allowed conditions
*For all* input sequences, the Render_Scheduler runs the Turntable_Turn only while a 3D Creator_Preview is visible, the document is visible and reduced motion is off, and it renders at least one frame after every look change while the Creator_Preview is visible.
**Validates: Requirements 46.10, 46.11, 55.10**

### Property 30: Lighting_State follows the lights-out and dawn rules
*For all* inputs, the warm house lights are on exactly when "Lights out" has not been presented, the flashlight is on exactly when "Lights out" has been presented and the Inventory holds at least one flashlight, the sky and light colors move monotonically with the Dawn_Mix, the state is held at its Fall_Hour value when zombified, and there is no Lightning_Flash under reduced motion.
**Validates: Requirements 44.3, 44.4, 44.5, 44.8, 44.9, 44.12, 55.1**

### Property 31: Lightning scheduler respects the flash limits
*For all* seeds and time sequences, the lightning scheduler produces at most one Lightning_Event in any 8 seconds, 1 or 2 flashes per event, never more than 3 flashes in any one second, and no flash while reduced motion is set.
**Validates: Requirements 13.6, 16.3**

### Property 32: Active_Renderer falls back to Simple when it must
*For all* inputs, `activeRenderer` returns Simple whenever WebGL2 support is false, a Context_Loss occurred or the Quality_Level is `simple`, returns Simple for the Renderer_Choice `"simple"`, and returns 3D for a missing Renderer_Choice exactly when WebGL2 support is true, no Context_Loss occurred and the Quality_Level is not `simple`.
**Validates: Requirements 48.4, 49.1, 56.8, 55.1**

### Property 33: Quality step-down is monotonic, bounded and deterministic
*For all* Frame_Sample arrays and Quality_Levels, `nextQualityLevel(samples, level)` never returns a level higher than `level`; returns `level` when fewer than 20 samples are given or their 95th percentile is at most 25 ms; returns `medium` from `high` and `low` from `medium` when the 95th percentile is above 25 ms; returns `simple` from `low` exactly when the 95th percentile is above 40 ms; returns `simple` from `simple`; never returns anything outside the four levels; and returns the same level for the same inputs. Applying it repeatedly to the same samples reaches a fixed point within three steps.
**Validates: Requirements 56.2, 56.3, 55.17**

### Property 34: Particle budget by renderer and Quality_Level
*For all* widths and Quality_Levels, `particleBudget("3d", width, "high")` is 600 above 480 px and 250 at or below, `particleBudget("3d", width, q)` for `q` in {`medium`, `low`} is half of the `high` value (rounded down), `particleBudget("simple", width, q)` and `particleBudget("iso", width, q)` are 60 above 480 px and 30 at or below for every `q`, the Simple budget is never above the 3D budget, and every budget is nondecreasing as the width class goes from narrow to wide.
**Validates: Requirements 11.11, 15.3, 44.10, 47.5, 56.4, 29.11, 55.1**

### Property 35: Lights-out Lighting_State numbers
*For all* hours, Dawn_Mix values, Threats, flashlight counts and reduced-motion flags, comparing `lightingState` with "Lights out" presented against the same input without it: the hemisphere/ambient intensity after is at most 35 percent of before, every entry of `warmLights` after is 0, `windows` after is `dark`, and `flashlightBeam` after is true exactly when the flashlight count is at least 1 and is false before. (The on/off switching of the warm lights and `flashlightOn` stays in Property 30.)
**Validates: Requirements 44.3, 44.4, 44.5, 44.14, 44.15, 44.16, 55.18**

### Property 36: The Cutaway clears every Prop sightline and the camera frames every Prop
*For all* Stage_Rooms and aspect ratios from 0.4 to 3, every Liftable_Wall whose box intersects a segment from the camera position of `cameraTargetFor(room, aspect)` to a corner of a Prop box of the room is in `cutawayFor(room, aspect)`; no listed wall is the focused room's own floor slab or back wall; and the list is sorted and the same for the same input. (The frustum half of Requirement 42.14 follows from Property 25, because a unit check in `tests/unit/sim/room-props.test.ts` keeps every Prop box inside its room box.)
**Validates: Requirements 42.12, 42.13, 55.19**

### Property 37: Lightning is seeded, lights the whole scene within bounds, and reverses
*For all* seeds, the flash count of each Lightning_Event is a deterministic function of the seed and event index with value 1 or 2, and both values occur in every 20 consecutive events; *for all* Lighting_State inputs and lightning levels `l` in [0, 1], the hemisphere/ambient intensity at `l` is at least its value at `l = 0` and at most 3 times it, the result at `l = 0` equals the result without lightning, and under reduced motion the result is the same for every `l`.
**Validates: Requirements 13.6, 13.7, 13.14, 13.15, 44.11, 29.35, 55.20**

### Property 38: The warm-up sampler only measures rendered, running, visible frames
*For all* sequences of frame events, every sample that `addFrame` records is the interval between two consecutive `rendered` events that are both `running` and `visible` with no `gap` between them; no sample is recorded otherwise; `totalMs` equals the sum of the samples; and `windowReady` is true exactly when `totalMs` is at least 3000 and at least 20 samples are held.
**Validates: Requirements 56.6, 56.7, 56.16**

### Property 39: Lower Quality_Levels never raise rendering cost
*For all* widths and device pixel ratios, along `high`, `medium`, `low` the `qualitySettings` pixel ratio, shadow map size and Particle budget are each nonincreasing; at `medium` and `low` the pixel ratio is at most 1 and the shadow map at most 1024; at `low` shadows are off; at `high` the pixel ratio equals `dprCap(dpr, width)`; and point-light shadows are off at every level.
**Validates: Requirements 46.7, 47.3, 56.4**

## Error Handling

| Area | Failure | Handling |
|---|---|---|
| WebGL unavailable | `webgl2` context cannot be created | `activeRenderer` returns Simple; the "3D" option is disabled with the text "3D graphics are not available on this device." (Requirement 48.7); no Three_Chunk request (Requirement 47.11). |
| Three_Chunk load failure | dynamic `import()` rejects | Use Simple for the rest of the session, keep all state, announce "Switched to Simple graphics." once (Requirement 48.8). |
| House_3D renderer creation fails | `WebGLRenderer` constructor throws | Same as chunk failure: fall back to Simple, keep state (Requirement 48.8). |
| Context_Loss | `webglcontextlost` | Switch to Simple within 1 s, keep every value of Requirement 48.3, no reload/restart, announce once per session, leave `settings.graphics` unchanged, write `data-renderer="simple"` and `data-context-lost="true"` (Requirement 49). A later restore stays on Simple and releases the old resources (Requirement 49.4). Picking "3D" again creates a fresh canvas; if that fails, stay on Simple (Requirement 49.5). |
| Search_Spot_Map invalid | item mapped to 0 or >1 spot, Meeting_Item mapped, empty spot, bad room, room missing an always-applicable item | Loader throws a `CatalogValidationError(catalog, entry, reason)` at startup, following `validate.ts`; the app shows the existing "data failed to load" screen (Requirement 35.5). |
| Decision_Catalog invalid | a question's `Length_Ratio` exceeds 1.2 | Loader fails with an error naming the catalog and the question (Requirement 18.9). |
| Invalid import | version not 1 or 2, bad look field, over 5 MB | The existing validator reports `version`, `shape`/`range` with the field path (e.g. `household.survivors[1].look.hairStyle`), or `tooLarge`; nothing is applied (Requirement 34.9, 34.11). |
| Storage failure | `localStorage` throws or is full | The existing in-memory fallback and `saveFailed` status are kept; Hunt_Answers and looks follow the same debounced save path, so a refused write surfaces the existing "could not save" status without losing the run. |
| Invalid Hunt count | `found` count fails `checkCount` or is below 1 | Show the existing error text, write nothing while invalid (Requirement 37.4). |
| Perf_Test over budget | 95th-percentile frame interval exceeds the limit after reductions | Record in `docs/blockers.md` and continue; the Perf_Test never blocks delivery and is outside the 0-failed gate (Requirement 15.15, 28.9). |
| Software GPU in Perf_Test | renderer string names SwiftShader/llvmpipe | Perf_Test fails with "no GPU was used"; handled as Requirement 15.15 (Requirement 47.14). |
| Three in main chunk | build output puts three.js in the entry chunk | `scripts/check-three-chunk.mjs` fails the build naming the entry chunk (Requirement 47.8); a Three_Chunk over 300 kB gzip only warns and passes (Requirement 47.16). |
| 3D too slow | Warm_Up_Window p95 > 25 ms, then > 40 ms at `low` | Step down silently to `medium`, then `low`; at `simple` switch to Simple, announce once, show "Try 3D again"; game state, focus and `settings.graphics` unchanged (Requirement 56). |
| Too few frames to judge | reduced motion or a mostly idle scene | The window stays open; the level stays where it is. The controller never forces frames (Requirement 56.16). |
| Bad Quality_Hold | `zr-quality-test` missing, not JSON, or out of range | `parseQualityHold` returns `null`; normal adaptive behavior (Requirement 56.13). |
| Bad E2E_PORT | not a whole number 1024–65535 | `readE2EPort` throws `E2E_PORT must be a whole number from 1024 to 65535 (got "<value>")` when the config loads (Requirement 57.3). |
| Port busy | another worktree's Vite on the same port | Vite `--strictPort` exits with its error; the run fails instead of testing another worktree's server (Requirement 57.4). |
| WebKit without WebGL2 | `webkit-3d` on Windows reports no `webgl2` | The `@webkit-smoke` tests take the Simple path, annotate `renderer-path=simple`, and still pass; nothing is skipped (Requirement 55.12). |
| Wrong GPU in Perf_Test | Renderer_String does not name the Radeon 780M (low-power run) or the NVIDIA GPU (high-performance run) | That run fails naming the expected GPU and the string read; handled as Requirement 15.15 (Requirement 15.17). |
| Merge conflict between Lanes | two Lanes added to a Shared_File | Lane A keeps both additions, runs the full gate, then deploys (Requirement 58.13). |

## Testing Strategy

**Dual approach.** Unit tests cover specific examples, edge cases and the pinning fixtures; fast-check property tests (≥100 runs each, matching the existing `RUNS = { numRuns: 300 }` convention) cover the universal properties above. House_3D, layout, keyboard and GPU budgets are covered by end-to-end tests and the Perf_Test because they are not pure "for all inputs" statements.

**Property-based library.** `fast-check` (already a devDependency). Each property test is tagged `// Feature: showtime, Property {n}: {text}` and run with at least 100 cases.

**Unit tests (`tests/unit`)**: Checkpoint_Fixes: `quality` (examples for each step, `parseQualityHold` valid/invalid), `lightning` (seeded counts), `house-layout` cutaway (garage lifts `outer:garage:right`), `storm-sky` (Requirement 29.34), `weather` (both renderers × widths × levels), `e2e-port` (Requirement 57.3, 57.5), the scene-graph test (the Flashlight_Beam is one mesh with opacity in (0, 0.5], `depthWrite` false, no shadow); and `verdict`, `timeline` (positions + lanes), `weather`, `lighting`, `camera`, `render-scheduler`, `scene-mirror` round trip, `hunt`, `wicks-house`, `stage-items`, `look` (default/roll/describe/migration), `search-spots.loader`, `renderer-choice`; decision content (Length_Ratio counts 18.2/18.3 over the fixed catalog — Requirement 29.2; 300-seed position spread — Requirement 29.4; joke deny-list and absent-number — Requirement 29.5; the named Mistake_Options present — Requirement 29.6; Shortened_Correct_Option excerpts and progress-log entries — Requirement 29.20); pinning tests (hashes of `events.json`/`threats.json`/`items.json`; literal `correctOptionId`/explanation/`sourceUrls`/`threat`/`room`/schedule/prompt; engine-output fixture — Requirement 20); the size-check script (fails on three in the main chunk, logs gzip size, warns over 300 kB — Requirement 55.2); the extended `layers.test.ts` (three imported only under `src/ui/three/` — Requirement 27.6, 55.2); the extended `contrast.test.ts` with a row per new text/background pair; the extended `readme.test.ts` crediting `three` and `@types/three`.

**Property tests (`tests/property`)**: one file per property above.

**Three Playwright projects (`playwright.config.ts`)** — Requirement 55.3, 55.11:
- `chromium` (default): launches with `--disable-webgl --disable-3d-apis`, so every existing spec runs on the Simple_Stage with the fallback active in headless CI. This is why existing specs keep passing unchanged for the renderer change (Requirement 55.6). 4 workers (task 1.15).
- `chromium-3d`: runs only `tests/e2e/3d/**` with SwiftShader (`--use-angle=swiftshader --enable-unsafe-swiftshader`), reads only the Scene_Mirror and DOM, makes no pixel comparison. 1 worker.
- `webkit-3d`: `devices["Desktop Safari"]` engine, 1 worker, `testDir` `tests/e2e/3d`, `grep: /@webkit-smoke/`. The tagged subset covers rooms and Props, lights out with `data-flashlight-beam`, weather Particles within `particleBudget`, the reduced-motion still state, and own-origin requests. Each tagged test uses a shared helper `rendererPath(page)` that waits for the Scene_Mirror and reads `data-renderer`: on `3d` it runs the 3D assertions, on `simple` it asserts the fallback (the Requirement 48.7 text, `data-quality="simple"`, no Three_Chunk request), and in both cases it adds `testInfo.annotations.push({ type: "renderer-path", description })`. No test calls `test.skip` (Requirement 55.12). Playwright's WebKit build on Windows may lack WebGL2; that case is the fallback path, recorded in `docs/progress-log.md` the first time (Requirement 55.13). `npx playwright install webkit` is added to the setup notes in `README.md`.
All three run in `npm run test:e2e` and the 0-failed gate. The `chromium-3d` and `webkit-3d` projects add the Quality_Hold `{"hold":"high"}` init script through a shared fixture, except in `tests/e2e/3d/adaptive-quality.spec.ts` (Requirement 55.14, 55.15).

**E2E_PORT (Requirement 57).** A small module `e2e-port.ts` at the repo root exports `readE2EPort(env = process.env): number` (default 5173; throws on anything that is not a whole number from 1024 to 65535). Both `playwright.config.ts` and `playwright.perf.config.ts` call it and set `use.baseURL = http://localhost:${port}`, `webServer.command = npm run dev -- --port ${port} --strictPort`, and `webServer.url` to the same origin, with `reuseExistingServer: !process.env.CI` kept as today. `--strictPort` makes a busy port fail instead of silently testing another worktree's server. `tests/unit/e2e-port.test.ts` covers the default, valid ports and the error message, and scans `tests/e2e/**` for the literals `localhost:5173` and `127.0.0.1:5173`. Lane ports: A 5173, B 5174, C 5175, run as `$env:E2E_PORT=5174; npm run test:e2e` in PowerShell.

**Checkpoint_Fixes e2e (`chromium-3d`, Requirement 55.15, 55.16):** `adaptive-quality.spec.ts` (synthetic 30 ms → `medium` → `low`; 45 ms → `simple` with one announcement, same card and meter, "Try 3D again" → `high`/`3d`; 10 ms keeps `high`); garage focus gives `data-lifted-walls` containing `outer:garage:right`; lights out with a flashlight gives `data-flashlight-beam="on"`, `data-lights="off"`, `data-windows="dark"` and `data-draw-calls` ≤ 150; rain `data-particles` above the old 60 and within `particleBudget("3d", width)`; a MutationObserver on the lightning count sees 1 or 2 flashes per event.

**`chromium-3d` tests** (Requirement 55.4, 55.8): `aria-hidden` canvas; Three_Chunk request after `title-interactive`; Start works while the chunk is held 3 s with `page.route`; Graphics_Setting survives reload for both values and no Three_Chunk under Simple; forced Context_Loss via `WEBGL_lose_context` flips `data-renderer` to `simple` with one announcement while the night continues; restore keeps Simple; picking 3D returns to `3d`; draw calls/triangles/particles within Requirement 47 for every Threat at 1280 and 390; Frame_Counter flat on an Idle_Scene, after 9 s idle, and while hidden; `data-dpr` 2 at 1280 and 1.5 at 390 with device scale 3; axe scans of Title, Creator, an Event_Card and a Decision_Card before/after answer; a full night makes only own-origin requests; the 3D Creator_Preview (`data-preview-renderer="3d"`, look attributes within 100 ms, Frame_Counter grows on change, exactly one WebGL canvas, `data-turntable` turning/paused/still, look text matches).

**Default-project tests** (Requirement 55.5, 55.9): `data-renderer="simple"`, the disabled "3D" option with its text, no Three_Chunk request, and a whole playable night, hunt, meeting and shopping; the 2D SVG Creator_Preview and `data-preview-renderer="simple"`; 2D SVG Share_Card in both projects.

**Perf_Test (`tests/perf/` + `playwright.perf.config.ts`)** — Requirements 15.6–15.20, 47.13: `workers: 1`, `retries: 2`, `headless: false`, Chromium with a real GPU (hardware acceleration on, `--ignore-gpu-blocklist`), Quality_Hold `{"hold":"high"}`; covers hurricane/flood/winter/wildfire at 1280 and hurricane at 390 on 3D, and hurricane at 390 on Simple; 95th-percentile frame interval ≤20 ms (unthrottled) and ≤40 ms (CPU throttle 4). It lives outside `tests/e2e` so `playwright.config.ts` never picks it up; run only by `npm run test:perf` (Requirement 15.13, 55.7). Added to `package.json` scripts and documented in `README.md` and `.kiro/steering/tech.md`.

**Baseline_GPU procedure (Requirement 15.16–15.20).** `npm run test:perf` runs the whole case list twice in one invocation, as two Playwright projects of the perf config: `perf-low-power` (`PERF_GPU=low-power`, launch flag `--force-low-power-gpu`) and `perf-high-performance` (`--force-high-performance-gpu`). On this Windows laptop Chromium may ignore the flag under ANGLE D3D11; then the implementer sets the per-app preference in Windows Settings > System > Display > Graphics for the Playwright Chromium executable ("Power saving" = Radeon 780M, "High performance" = RTX 4060) and runs each project separately with `--project`. Each project's first step reads `UNMASKED_RENDERER_WEBGL` and `RENDERER` and fails if the low-power string does not contain `Radeon 780M` (or `AMD Radeon(TM) Graphics`, the 780M's generic driver name, which the progress log must then note) or the high-performance string does not contain `NVIDIA`; both strings go into the test report and `docs/progress-log.md`. Only `perf-low-power` results are compared with the 20 / 40 ms limits; `perf-high-performance` asserts nothing beyond the GPU check and records numbers. If the 780M misses a limit, apply the simplification order of Requirement 15.19 one step at a time (weather instances → merged/instanced geometry → fewer primitive segments → 1024 shadow map at `high` → fewer warm point lights), re-run after each, and log each step. The laptop must be on mains power with the Windows power mode recorded, because battery saver throttles the iGPU. Runs only on Lane A at the final gate, alone (Requirement 58.11).

**Adapted existing tests (by file, Requirement 26):**
- `tests/e2e/helpers.ts`: add `skipTitle` (init script marking the Title_Screen seen), `openQuickList`, `openCreatorCard`, `startHunt`, `openSpot`, `answerItem`, `finishHunt`; keep `addSurvivor`/`addPet`/`chooseThreat` signatures working on the Character_Creator (Requirement 26.23, 26.11).
- `tests/e2e/flows.spec.ts`: verdicts are PASS/FAIL/Zombified, not "Survived"; a fail with meter > 0 reads FAIL (Requirement 26.9).
- `tests/e2e/decision-helpers.ts`, `night-stage.spec.ts`, `decision-card.spec.ts`, `live-rerun.spec.ts`, `ghost-guide.spec.ts`: read the Scene_Mirror and the Timeline_Track list items instead of the tile grid / `--stage-col` / `--stage-row` / old pill classes; keep `data-event`, `data-outcome`, `data-room` and read the single Verdict_Stamp (Requirement 26.10, 26.13).
- `accessibility.spec.ts`: the `.card .outcome` check becomes the Verdict_Stamp.
- `avatars.spec.ts`: keep the case-insensitive label check, add a case-sensitive capitalized check (Requirement 26.12).
- Tests that assume the household form on load: one shared `skipTitle` change (Requirement 26.11).
- Export/import and state-building tests: `STATE_VERSION 2`, a shared builder adding a Default_Look, and a version 1 fixture for the migration (Requirement 26.22).
- Result-after-night tests wait for the Finale then read `#result-headline` (Requirement 26.14).
- Decision tests that choose options by `data-option`/I18n correct text are unchanged — they read the final text including any Shortened_Correct_Option (Requirement 26.15, 26.18).
- Every adapted test and the two new projects are listed in `docs/progress-log.md` (Requirement 26.16, 26.27, 55.6).

**axe scans** (Requirement 22.8): Title, Creator (card open/closed), Supplies_Hunt states, Quick_List, each Night_Stage card state in each Threat weather, Finale (Dawn/Zombie), Result — zero violations on Simple; plus the `chromium-3d` subset of Requirement 55.4.

**Review_Pass** (Requirement 25): every UI task shoots 1280×800 and 390×844 (and 1440×900 for Night_Stage/card changes) into `.playwright-mcp/` (git-ignored), compares against the Art_Direction_File, up to two refinement passes, records remaining differences in `docs/blockers.md` and the pass count/result in `docs/progress-log.md`. On the 3D_Track, House_View screenshots are taken with both renderers (Requirement 52.12).

**Build size script** (`scripts/check-three-chunk.mjs`): runs after `vite build` (wired as `"build": "tsc --noEmit && vite build && node scripts/check-three-chunk.mjs"`); fails if the main entry chunk contains three.js code, logs the Three_Chunk name and gzip size against the 300 kB target, warns (never fails) when over (Requirement 47.7, 47.8, 47.16). `scripts/` uses Node APIs and is never imported from `src/` (structure rule).

## Resolved Decisions

1. **Flat-shaded material**: use `MeshLambertMaterial` for the cozy diorama look at the lowest cost, lit by one directional + one hemisphere light, with a scaled back-face outline shell for the thick cartoon edge. (`MeshToonMaterial` was considered; Lambert is cheaper and meets the flat-shaded, no-texture rule of Requirement 42.3.) The outline shell adds one mesh per prop group, counted in the ≤150 draw-call budget.
2. **Creator_Preview shares the one renderer by viewport**: the 3D Creator_Preview draws as a second `setViewport`/`setScissor` pass in the same frame on the single canvas, rather than moving the canvas into the card. This guarantees exactly one WebGL context for the page session (Requirement 42.7, 33.17, 55.8) while House_3D and the preview are both shown.
3. **three.js version**: pin `three` to an exact version (`0.187.0`, the current release) and `@types/three` to the matching exact version, both without a range prefix (Requirement 54.1). Loaded only via dynamic `import()` into the Three_Chunk from `src/ui/three/`, bundled by Vite from the app's own origin (Requirement 54.2).
4. **Scene_Mirror as the test surface**: both renderers draw from the same `SceneState` and the mirror is written from that same value in the same update, so `chromium-3d` tests never read pixels or need a GPU; SwiftShader is enough (Requirement 50.2, 55.3). The default project runs with WebGL disabled so the whole existing suite exercises the Simple_Stage unchanged.
5. **One rAF loop, pure scheduler**: a single `requestAnimationFrame` loop in `house-view.ts` drives all scene animation and House_3D rendering, gated by the pure `Render_Scheduler`; this satisfies Requirement 15.5 and makes the on-demand/idle/hidden behavior testable without a browser.
6. **Default graphics derivation, no write until chosen**: `settings.graphics` is absent until the user picks an option; the default comes from `WebGL_Support`. This keeps older saves valid and avoids writing a choice the user never made (Requirement 48.4).
7. **Shortened_Correct_Options for verbatim compliance**: correct options that are currently paraphrases are replaced with verbatim guidance excerpts (Shortened_Correct_Options) rather than editing the guidance; the old/new text is pinned and logged (Requirement 18.17, 18.18, 20.10). This is the smallest change that satisfies Requirement 29.18 without touching safety text.
8. **Isometric_Track divergence**: if the owner chooses it at the Checkpoint, Requirement 31 replaces Requirement 42, three.js and `@types/three` are removed with the 3D_Proof code (Requirement 31.7), no Graphics_Setting is added, the Scene_Mirror writes `data-renderer="iso"`, and Properties 25–32 (3D-only) are dropped in favor of the Isometric properties of Requirements 29.28 and 29.29 (Iso_Projection affine/invertible, Depth_Order a stable back-to-front permutation). The pure Scene_State, verdict, label, timeline, weather, hunt, look and decision properties (Properties 1–24) apply to both tracks.

9. **Cutaway by sightline, not by room list**: the Cutaway lifts every Liftable_Wall that a camera-to-Prop segment crosses, including outside walls, so the garage's right wall (and its window) lifts in the garage view. A camera-only fix (moving the garage target) is kept as the fallback only: the fixed 45° yaw looks across the garage's right side, so moving the target alone would mostly reframe the wall rather than see past it, and changing the angle per room would break the fixed three-quarter rule of Requirement 45.1.
10. **Flashlight_Beam as an unlit transparent cone**: `MeshBasicMaterial`, `depthWrite: false`, opacity 0.25, so it reads as light even with the ambient at 30 percent and costs one draw call. A volumetric or post-processing beam was rejected (Requirement 42.9, 47.1).
11. **Particle budget as one function of renderer, width and Quality_Level**: `particleBudget()` replaces the single constant; `PARTICLE_BUDGET` stays as the Simple alias until the proof is removed, so the proof e2e test changes in the same task that raises the rain.
12. **Whole-scene lightning through the Lighting_State**: a `lightning` level input keeps the flash pure, testable and exactly reversible at level 0; the ambient gain is capped at 2.5 (limit 3).
13. **Adaptive quality measures only real frames**: samples come only from consecutive `running`, visible frames, so idle scenes and reduced motion never trigger a step-down and the controller never forces animation. Step-down is one-way within a page session; only "Try 3D again" or a Graphics_Setting pick resets it.
14. **Perf baseline on the 780M**: one perf config with two GPU projects; only the low-power project gates. The RTX run stays as a reference so regressions on fast hardware are still visible.
15. **`webkit-3d` is dual-path**: tests branch on `data-renderer` and annotate the path instead of skipping, so the 0-skipped gate holds whether or not Playwright's Windows WebKit exposes WebGL2.
16. **E2E_PORT in one shared helper** with `--strictPort`, so three worktrees can run suites at once and a port clash fails loudly.

## Open Questions

- `.kiro/specs/showtime/lanes.md` does not exist yet (the 1.16 progress entry says it "is written next"). Requirement 58 and the "Lanes and worktrees" section state the Lane assignments and rules; the per-Lane file ownership list must come from `lanes.md` before Lanes B and C start.
- The Windows WebKit build's WebGL2 support is unknown until `webkit-3d` first runs; either result passes by design, and the path is recorded (Requirement 55.13).
