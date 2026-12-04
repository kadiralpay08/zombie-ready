# Design Document: Third-person

## Overview

Third-person adds charming characters and an optional third-person Walk_Mode to House_3D. It has three layers, like the rest of the 3D_Track:

1. **Pure logic in `src/sim`**: `navigation.ts` (Nav_Grid, Portals, path finding, Walker step, Near_Spot, spot anchors, room lookup) and `animation.ts` (the Pose_Function, reaction timing, blink and glance schedules, damping). No DOM, no three.js, deterministic, tested in Node with Vitest and fast-check.
2. **Characters in `src/ui/three/characters/`**: the Character_Rig, faces, the survivor builder with Survivor_Type proportions and mobility aids, pets and Wick. `avatar3d.ts` and `wick3d.ts` keep their exported names and re-export from the new modules.
3. **Walk_Mode in `src/ui/three/player/`**: `walk-mode.ts` (the API), `walk-host.ts` (the host interface), `follow-camera.ts`, `markers.ts` (spot glow and Portal_Pads as instanced meshes), `walk-surface.ts` (the focusable DOM surface, hint and fade), `constants.ts`, and `playground.ts` (dev only).

What stays unchanged: the Simulation_Engine, every data file, the Scene_State shape, the Render_Scheduler, the camera functions of `src/sim/camera.ts`, the cutaway function, and every existing test.

## Architecture

```mermaid
graph TD
  subgraph pure["src/sim (pure)"]
    NAV["navigation.ts: Nav_Grid, Portals, findPath, stepWalker, nearSpot, roomAt"]
    ANIM["animation.ts: poseAt, reactionCurve, blink, glance, damp"]
    LAYOUT["house-layout.ts: ROOM_BOXES, cutawayFor (existing)"]
    CAM["camera.ts: cameraTargetFor, viewDirection (existing)"]
  end
  subgraph chars["src/ui/three/characters"]
    RIG["rig.ts: CharacterRig.apply(pose)"]
    FACE["face.ts"]
    SURV["survivor.ts: buildCharacter"]
    PET["pet.ts: buildPet"]
    GHOST["ghost.ts: buildGhost (Wick)"]
  end
  subgraph player["src/ui/three/player"]
    WM["walk-mode.ts: createWalkMode"]
    HOST["walk-host.ts: WalkHost"]
    FOLLOW["follow-camera.ts"]
    MARK["markers.ts"]
    SURF["walk-surface.ts (DOM)"]
    PG["playground.ts (DEV only)"]
  end
  LAYOUT --> NAV
  NAV --> WM
  ANIM --> WM
  CAM --> FOLLOW
  RIG --> WM
  SURV --> RIG
  HOST --> WM
  H3D["house3d.ts: walkHost() (additive)"] --> HOST
  PG --> WM
```

The one frame loop stays the House_3D loop (Showtime Requirement 15.5). Walk_Mode never calls `requestAnimationFrame` itself: it registers a tick with the Walk_Host, which runs it inside the House_3D frame callback before it renders, and it tells the host when it needs continuous frames.

## Components and Interfaces

### Walk_Host (`src/ui/three/player/walk-host.ts`)

```ts
export interface WalkHost {
  /** The House_3D scene: family group, avatar, Wick, lights, cutaway. */
  readonly view: HouseScene;
  readonly camera: PerspectiveCamera;
  /** The Scene_Panel that holds the 3D_Canvas; the Walk_Surface is placed inside it. */
  readonly panel: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  reducedMotion(): boolean;
  /** Draw one frame soon (Render_Scheduler "invalidate"). */
  invalidate(): void;
  /** Run `tick(now, dtMs)` inside the host loop before each render, while `running(true)` holds frames. */
  setTick(tick: ((now: number, dtMs: number) => void) | null): void;
  /** Ask for (true) or release (false) continuous frames (Render_Scheduler animationStart / animationEnd). */
  running(on: boolean): void;
  /** Walk_Mode owns the camera and the family placement while claimed; the host stops its pans and room placement. */
  claimCamera(claimed: boolean): void;
  readonly cameraClaimed: boolean;
  /** While claimed, a host room focus (a DOM room button) is passed here instead of panning. */
  setFocusHandler(handler: ((room: StageRoomId) => void) | null): void;
  /** Called once when the host is disposed or loses its context. */
  onDispose(callback: () => void): void;
}
```

`house3d.ts` gets one additive method, `walkHost(): WalkHost`, and three small guarded branches: run the tick in `onFrame`, skip `placeFamily` and the rig's own camera placement while claimed (aspect changes still update the projection), and pass `setRoom` to the focus handler while claimed. The future HouseView of the Showtime design implements the same interface for its House3D renderer.

### `createWalkMode` (`src/ui/three/player/walk-mode.ts`)

```ts
export interface WalkSpot {
  readonly id: string;            // Search_Spot id, e.g. "pantry"
  readonly room: StageRoomId;
  readonly at?: { readonly x: number; readonly z: number }; // optional floor position
}
export interface WalkModeOptions {
  readonly spots: readonly WalkSpot[];
  readonly startRoom: StageRoomId;
  readonly onSearch: (spotId: string) => void;
  readonly onRoomChange?: (roomId: StageRoomId) => void;
  /** Spot names for the announcements; default: i18n key `walk.spot.<id>`, else the id. */
  readonly spotName?: (spotId: string) => string;
  /** The Scene_Mirror; default: #scene-mirror. */
  readonly mirror?: HTMLElement | null;
  /** The figure to walk; default: host.view.avatar. */
  readonly player?: SurvivorFigure;
}
export interface WalkMode {
  dispose(): void;
  readonly room: StageRoomId;
  readonly nearSpot: string | null;
  /** Move the Player to a room's stage mark (fade, or a cut under reduced motion). */
  goToRoom(room: StageRoomId): void;
  /** Play an Avatar_Reaction on the Player and Wick. */
  react(reaction: AvatarReaction): void;
}
export function createWalkMode(host: WalkHost, options: WalkModeOptions): WalkMode;
```

Lane C's Supplies_Hunt screen calls it like this:

```ts
const walk = createWalkMode(house.walkHost(), {
  spots: applicableSpots.map((s) => ({ id: s.id, room: s.room })),
  startRoom: "kitchen",
  onSearch: (spotId) => openSpotCard(spotId),   // the same action as the spot's DOM button
  onRoomChange: (room) => showRoomSpots(room),
});
// later: walk.dispose();
```

On creation, Walk_Mode claims the camera, takes Wick out of the family group into the scene, sets the avatar's offset to 0, places the Player at the walkable cell nearest the stage mark of `startRoom`, builds the markers, adds the Walk_Surface to `host.panel`, writes the Scene_Mirror and renders one frame. `dispose()` reverses each step, writes `data-walk="off"`, releases the camera and lets the host place the family again.

### Walker loop

Each tick: read the held keys, step the Walker (`stepWalker`), detect a Portal_Pad entry, update the Near_Spot, compute the Pose with `poseAt` and apply it, move Wick toward its follow point (to the right of the Player as the camera sees it, a little further away, so Wick never hides the Player) with `damp`, move the Follow_Camera, set the cutaway for the Player's room, aim the flashlight if it is on, update the marker glow and write the Scene_Mirror attributes that changed. The tick asks the host for continuous frames while any of these is true: a key is held, a path remains, the camera or Wick has not settled (distance above 0.01), a reaction is within its 600 ms, a Floor_Fade runs, or the idle Ambient_Loop runs (within 8 s of the last input, full motion only). Otherwise it releases them and the scene becomes an Idle_Scene.

Under the Reduced_Motion_Preference there is no continuous loop: a key press moves one step at once, a click places the Player at once, the camera cuts to the room target, and each change calls `invalidate()` once.

### Follow_Camera (`follow-camera.ts`)

Target point = Player position + `FOLLOW_LOOK_HEIGHT` up. Camera place = target + `viewDirection(FOLLOW_YAW_DEG, FOLLOW_PITCH_DEG) * distance`, with the distance widened on narrow panels (`followDistance(aspect)`). Position and target move with `damp(value, goal, FOLLOW_DAMPING, dt)`. A Level change snaps both. Under reduced motion the camera uses `cameraTargetFor(room, aspect)`.

### Walk_Surface (`walk-surface.ts`)

A `div` with `tabindex="0"`, `role="application"`, `aria-label` from `walk.surfaceLabel` and `aria-describedby` on the Walk_Hint. It covers the Scene_Panel above the 3D_Canvas (so a click on the scene both focuses it and walks), has `touch-action: pan-y`, and shows:

- the Walk_Hint chip on a solid night panel at the bottom left;
- the focus ring as an inset outline in `--night-focus` while focused;
- the Floor_Fade layer, a night-blue `div` with `aria-hidden="true"` whose opacity changes with `transition: opacity var(--motion-walk-fade)`.

Key handling: arrows and WASD set held axes on `keydown` and clear them on `keyup` or `blur`; E, Space and Enter search the Near_Spot; `preventDefault` stops page scrolling for these keys only. Tab is never captured.

### Markers (`markers.ts`)

One `InstancedMesh` of floor rings and one of floating orbs for the Search_Spots, one of rounded pads and one of arrow shapes for the Portal_Pads: 4 draw calls in total, no shadows. The glow uses a `MeshBasicMaterial` in `ghost-green` with `transparent` opacity; the Near_Spot instance is scaled up. Instances of other Levels get scale 0.

### Characters (`src/ui/three/characters/`)

- `rig.ts`: `CharacterRig` holds the transform groups and their rest transforms, and `apply(pose)` sets position, rotation and scale from the rest values plus the Pose. `wheels` turn by `distance / WHEEL_RADIUS`.
- `face.ts`: eyes (one mesh, scaled for the blink), brows (two meshes), mouth (one half-sphere mesh that is turned and scaled for the Mouth_Shapes).
- `survivor.ts`: `buildCharacter(look, kit, { name, type })` with `TYPE_PROPORTIONS`; standing figures have separate leg groups, seated figures merge the legs into the body and get a wheel group. Mesh plan (at most 16): body 2, head 2, eyes 1, brows 2, mouth 1, arms 4, legs 4 (standing) or wheelchair frame 2 and wheels 2 (seated). The cane joins the right arm's parts.
- `pet.ts`: `buildPet(type, look, kit, name)`: body 2, head 2, eyes 1, tail 2, front legs 2, back legs 2 (11 meshes).
- `ghost.ts`: `buildGhost(kit, name)`: translucent body 1, aura 1, hem 1, face 1, eyes 1, mouth 1, free arm 1, lantern arm 2 plus lantern glass 1 (10 meshes) and the lantern point light.
- `constants.ts`: sizes, proportions and timing of the characters.
- New pants and pattern tokens are added to `tokens.css`; the list `CHARACTER_TOKENS` is checked by a unit test.

`avatar3d.ts` keeps `buildSurvivor` and `SurvivorFigure`, now returning a `CharacterFigure` (a `SurvivorFigure` with a `rig`). `wick3d.ts` keeps `buildWick` and `WickFigure`, now returning a `GhostFigure` (a `WickFigure` with a `rig`).

### Playground (`/?playground=walk`, DEV only)

`app.ts` gets one additive branch guarded by `import.meta.env.DEV` that dynamic-imports `src/ui/playground-entry.ts`; that file probes WebGL2 and dynamic-imports `src/ui/three/player/playground.ts`. Vite replaces `import.meta.env.DEV` with `false` in production, so the branch and both chunks drop out of the build. The page shows House_3D, the proof avatar, Wick, three demo spots (`pantry`, `hallShelf`, `toolWall`) with DOM buttons, reaction buttons, status text, the live region and the Scene_Mirror.

## Data Models

### Nav_Grid (`src/sim/navigation.ts`)

```ts
export type Level = "basement" | "main" | "upper";
export const CELL_SIZE = 0.25;
export const PLAYER_RADIUS = 0.28;
export interface LevelGrid {
  readonly level: Level;
  readonly floorY: number;
  readonly minX: number; readonly minZ: number;
  readonly cols: number; readonly rows: number;
  readonly walkable: readonly boolean[];        // cols * rows, row-major (row = z)
  readonly portal: readonly (PortalEndRef | null)[];
}
export interface NavPoint { readonly level: Level; readonly x: number; readonly z: number }
export interface PortalEnd { readonly level: Level; readonly room: StageRoomId; readonly pad: Rect; readonly arrive: { x: number; z: number } }
export interface Portal { readonly id: "basement-stairs" | "upper-stairs" | "yard-door"; readonly ends: readonly [PortalEnd, PortalEnd] }
export const NAV_GRID: NavGrid;                  // built once
export function buildNavGrid(): NavGrid;
export function isWalkable(grid, level, x, z): boolean;
export function roomAt(level, x, z): StageRoomId | null;
export function levelOfRoom(room): Level;
export function findPath(grid, from: NavPoint, to: NavPoint): readonly NavPoint[] | null;
export function nearestWalkable(grid, p: NavPoint, maxDistance): NavPoint | null;
export function portalAt(grid, p: NavPoint): { portal: Portal; end: 0 | 1 } | null;
export function stepWalker(grid, state: Walker, input: WalkInput, dtMs: number): Walker;
export function nearSpot(spots: readonly PlacedSpot[], p: NavPoint, radius?): string | null;
export function spotPosition(spot): NavPoint;    // given, default anchor, or room center
```

The obstacles are named rectangles that match the Prop positions of `scene-graph.ts` (sofa, TV stand, stove, fridge, table, coats, car, generator, tool shelf, bed, nightstand, tub, the basement stairs, shelves, water heater, hedge, tree trunks), inflated by `PLAYER_RADIUS`. Walls are the gaps between room interiors. Doorways are open passages through a partition from the front edge to `DOORWAY_DEPTH` (1.7) back.

### Walker

```ts
export interface Walker {
  readonly level: Level; readonly x: number; readonly z: number;
  readonly heading: number;      // radians around y; 0 faces the viewer (+z)
  readonly speed: number;        // 0..1, for the walk blend
  readonly distance: number;     // total distance walked, for the walk phase and the wheels
  readonly path: readonly { x: number; z: number }[];
}
export interface WalkInput { readonly dx: -1 | 0 | 1; readonly dz: -1 | 0 | 1; readonly reduced: boolean }
```

`stepWalker` clamps `dtMs` to 50 ms, moves on x and then on z so the Player slides along walls, and refuses any move whose end is not walkable.

### Pose (`src/sim/animation.ts`)

```ts
export type MouthShape = "smile" | "worried" | "cheer" | "silly";
export type ReactionId = "idle" | "cheer" | "wince" | "shrug" | "zombified" | "celebrate";
export interface Limb { readonly swing: number; readonly raise: number }
export interface Pose {
  readonly lift: number; readonly squash: number; readonly lean: number; readonly sway: number;
  readonly headYaw: number; readonly headPitch: number; readonly headRoll: number;
  readonly armLeft: Limb; readonly armRight: Limb;
  readonly legLeft: number; readonly legRight: number;
  readonly blink: number; readonly browLift: number; readonly browTilt: number;
  readonly mouth: MouthShape; readonly mouthOpen: number;
}
export interface PoseInput {
  readonly timeMs: number; readonly seed: number;
  readonly reaction: ReactionId; readonly reactionMs: number;
  readonly walkPhase: number; readonly walkAmount: number;
  readonly seated: boolean; readonly reduced: boolean;
}
export const REACTION_MS = 600;
export const ANTICIPATION_MS = 120;
export function poseAt(input: PoseInput): Pose;
export function reactionCurve(ms: number): { readonly anticipation: number; readonly action: number };
export function blinkAt(timeMs: number, seed: number): number;
export function glanceAt(timeMs: number, seed: number): number;
export function damp(current: number, target: number, lambda: number, dtMs: number): number;
```

## Correctness Properties

### Property 1: The Nav_Grid joins every room

For every pair of Stage_Rooms, a breadth-first search over walkable cells and Portals reaches the second room's stage-mark cell from the first. (Requirement 7.4)

### Property 2: Paths are walkable and continuous

For any two walkable points on one Level, `findPath` returns null or a list that starts at the first point, ends at the second, and whose segments, sampled every 0.05 units, are walkable. (Requirement 7.5)

### Property 3: The Walker never leaves the walkable area

For any start cell, any sequence of up to 200 inputs and frame intervals from 0 to 200 ms, every Walker state that `stepWalker` returns is on a walkable point, and its distance never decreases. (Requirement 7.6)

### Property 4: Reactions are short and settle

For every reaction and any time, `reactionCurve` is 0 before 0 and from 600 ms on; the anticipation part is non-zero only before 150 ms; and `poseAt` at 600 ms and later equals the held pose of that reaction at the same time. (Requirements 6.4, 6.5)

### Property 5: Reduced motion holds a still pose

For any two times, seeds, walk phases and walk amounts, `poseAt` with `reduced: true` gives equal Poses for the same reaction and seated flag. (Requirement 6.6)

### Property 6: Blinks are short and seeded

`blinkAt` is in [0, 1], is above 0 for at most 180 ms in a row, and is the same for the same time and seed. (Requirement 1.3)

### Property 7: Damping converges

For any current value, target, positive lambda and frame interval, `damp` returns a value between the current value and the target, and after 1 second of 16 ms steps at `FOLLOW_DAMPING` it is within 1 percent of the start gap. (Requirement 9.1)

## Error Handling

- A spot whose room is unknown or whose position is not walkable falls back to the nearest walkable cell of its room; a spot that has none is skipped with a console warning, and its DOM button still works.
- If the host is disposed or loses its context, `onDispose` calls `dispose()`, which removes the Walk_Surface and writes `data-walk="off"`.
- `createWalkMode` throws if the host already has a claimed camera, so two walks never fight over it.
- Missing tokens throw from `createPalette`, as in the rest of House_3D, so the host can fall back to Simple.

## Testing Strategy

- Unit tests (`tests/unit/sim/navigation.test.ts`, `animation.test.ts`): doorways, portals, obstacles, room lookup, the reduced-motion step, Near_Spot and spot anchors; Pose mouth shapes per reaction, still poses, blink and glance schedules.
- Property tests (`tests/property/navigation.test.ts`, `animation.test.ts`): Properties 1 to 7, 100 or more cases each.
- Character tests (`tests/unit/ui/three-characters.test.ts`): mesh limits for every survivor combination and Survivor_Type, every pet type and pattern, Wick; distinct hair silhouettes (bounding boxes differ); wheel group present only for the wheelchair; the rig applies a Pose by transforms; the character tokens exist; the existing House_3D budget test still passes with the new figures.
- The Walk_Mode runtime touches the DOM, and the test setup has no DOM environment, so its DOM part is covered end to end. Its pure parts (camera follow math, marker placement) are unit-tested in Node.
- End-to-end (`tests/e2e/3d/walk.spec.ts`, chromium-3d project): the playground loads with `data-walk="on"`, the canvas stays `aria-hidden`, the Walk_Surface has the hint and a visible focus ring, holding the right arrow moves the Player from the kitchen into the front door hall with one room announcement, walking up to the hall shelf sets `data-near-spot` and E searches it, one reduced-motion key press moves the Player by 0.5 units at once, and the Frame_Counter stays flat while the walk is idle under reduced motion.
- Review_Pass: playground screenshots at 1280 by 800 and 390 by 844 in `.playwright-mcp/lane-e/` (characters close up, walking, near a spot, the upper floor, the basement, the yard, reduced motion), at most two refinement passes.
