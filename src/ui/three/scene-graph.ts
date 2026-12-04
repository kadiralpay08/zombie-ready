// The House_3D dollhouse: eight Stage_Rooms with their Props as named groups, the cut-away roof,
// the soil cross-section under the house, and the Parallax_Layers behind it (ground plane, street,
// far houses, sky dome with stars). Requirements 2.1 to 2.9, 2.13, 2.16, 42.2, 42.3, 42.5, 42.6.
// Every color is a token; every size is a named constant or a local layout number in world units.
import { Group, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, SphereGeometry, Vector3 } from "three";
import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import {
  CHIMNEY_CAP_HEIGHT,
  CHIMNEY_CAP_SIZE,
  CHIMNEY_CAP_Y,
  CHIMNEY_HEIGHT,
  CHIMNEY_SIZE,
  CHIMNEY_X,
  CHIMNEY_Z_OFFSET,
  EXTERIOR_RIGHT_ROOMS,
  FLOOR_LIP_DROP,
  FLOOR_LIP_FRONT,
  FLOOR_LIP_RISE,
  FRONT_TRIM_BACK,
  FRONT_TRIM_FRONT,
  FRONT_TRIM_OVERHANG,
  GARAGE_WINDOW,
  ROOF_BACK_GAP,
  ROOF_GARAGE_ID,
  ROOF_RIDGE_LIFT,
  ROOF_RIDGE_RADIUS,
  ROOF_STRIP_LIFT,
  ROOF_UPPER_ID,
  floorSpanX,
  floorWallId,
  outerRightWallId,
  hasOuterLeft,
  outerLeftWallId,
  partitionWallId,
  roofStrips,
} from "../../sim/house-layout.ts";
import type { LiftableWallId, RoomBox } from "../../sim/house-layout.ts";
import { ROOM_PROPS } from "../../sim/room-props.ts";
import type { PropId } from "../../sim/room-props.ts";
import {
  BACK_Z,
  CORNICE_HEIGHT,
  DOORWAY_DEPTH,
  DOORWAY_HEIGHT,
  FAR_HOUSE_COUNT,
  FAR_HOUSE_DEPTH,
  FAR_HOUSE_FIRST_X,
  FAR_HOUSE_HEIGHT,
  FAR_HOUSE_SPACING,
  FAR_HOUSE_WIDTH,
  FAR_HOUSE_Z,
  FAR_WINDOWS_PER_HOUSE,
  FLOOR_FRONT_LIP,
  FLOOR_THICKNESS,
  GROUND_CENTER_X,
  GROUND_CENTER_Z,
  GROUND_RADIUS,
  GROUND_SEGMENTS,
  GROUND_THICKNESS,
  GROUND_Y,
  ROOF_RISE,
  ROOF_RUN,
  ROOF_THICKNESS,
  ROOM_BOXES,
  SKY_RADIUS,
  STAR_COUNT,
  STAR_RADIUS,
  STREET_DASH,
  STREET_DASH_GAP,
  STREET_MAX_X,
  STREET_MIN_X,
  STREET_WIDTH,
  STREET_Z,
  STRUCTURE_BEVEL,
  TRIM_DEPTH,
  TRIM_HEIGHT,
  WALL_THICKNESS,
} from "./constants.ts";
import type { Rect } from "./art/ao.ts";
import { NO_SHADOW_PROPS } from "./art/art-constants.ts";

/**
 * Big Props whose moonlight shadow is dropped to keep the dressed house with its figures within 150 draw
 * calls (a shadow caster is drawn twice, Requirement 47.1; merge task 3.41). They still receive shadows.
 */
// "bed" joined the set when the outside left walls became their own groups (game step 3, draw-call budget).
const BUDGET_NO_SHADOW_PROPS: ReadonlySet<string> = new Set(["trees", "car", "sofa", "bed"]);
import { Decor } from "./art/decor-kit.ts";
import type { DecorOptions } from "./art/decor-kit.ts";
import { backgroundTrees, facadeRoom, grassTufts, plot, roofShingles } from "./art/exterior.ts";
import { terraceMesh } from "./art/street.ts";
import { LANTERNS, jackOLantern, lightPools, paperBats, porchLights, roofLights } from "./art/halloween.ts";
import { hills, neighborhood } from "./art/neighborhood.ts";
import { decorateRoom, roomShade } from "./art/rooms.ts";
import { clouds, groundFog, moonAndHalo, starfield } from "./art/sky.ts";
import { domeDirections } from "./kit-math.ts";
import { roomToken } from "./palette.ts";
import type { TokenName } from "./palette.ts";
import { PartSet, box, capsule, cylinder, sphere } from "./primitives.ts";
import type { Kit, Placement, Shape } from "./primitives.ts";

const W = WALL_THICKNESS;
const F = FLOOR_THICKNESS;
const HALF_PI = Math.PI / 2;
const STAR_SEED = 0x5eed5;

export interface SceneDescription {
  readonly rooms: readonly { readonly room: StageRoomId; readonly props: readonly string[] }[];
}

export interface HouseBuild {
  /** Everything static: the house, its rooms and Props, and the backdrop layers. */
  readonly root: Group;
  readonly rooms: ReadonlyMap<StageRoomId, Group>;
  /** Positions of the warm point lights of the lamps and candles (Requirement 44.3). */
  readonly warmLights: readonly Vector3[];
  /**
   * One group per Liftable_Wall of `LIFTABLE_WALLS`, by id, with the windows and Props that stand
   * or hang on it as children, so hiding the group lifts all of them (Requirement 42.12).
   */
  readonly walls: ReadonlyMap<LiftableWallId, Group>;
  /** The cut-away roof: holds the `roof:upper` and `roof:garage` pieces. */
  readonly roof: Group;
  /** The sky dome (its color follows the sky, the storm and the Lightning_Flash). */
  readonly sky: Mesh;
  /** Art-pass additions (optional, so older callers keep working). */
  readonly art?: ArtBuild;
}

/** What the art pass built into the house (art-pass Requirements 1 to 7). */
export interface ArtBuild {
  /** Floor footprints of each room's Clutter (for the family clear-zone test, Requirement 1.5). */
  readonly clutter: ReadonlyMap<StageRoomId, readonly Rect[]>;
}

/** Add an axis-aligned box given by two corners. */
function span(parts: PartSet, token: TokenName, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, bevel = STRUCTURE_BEVEL, shell?: boolean): void {
  const at: Placement["at"] = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  parts.add(box(x1 - x0, y1 - y0, z1 - z0, bevel), token, { at }, shell === undefined ? {} : { shell });
}

const isExteriorLeft = (b: RoomBox): boolean => b.min.x === 0;
/** Main-floor partitions that have a doorway at the front, so the family can walk between rooms. */
// The bathroom doorway joins the upper floor for Walk_Mode (third-person spec, Requirement 7.3).
const DOORWAY_ROOMS: readonly StageRoomId[] = ["kitchen", "frontDoor", "garage", "bathroom"];
/** Props that hang on their room's inside left partition, so they lift away with it. */
const PROPS_ON_LEFT_WALL: readonly PropId[] = ["coat-hooks"];

/** A Decor whose parts go into the `body` slot, so a wall with decor stays one mesh. */
class BodyDecor extends Decor {
  override obj(shape: Shape, token: TokenName, place: Placement, options: DecorOptions = {}): this {
    return super.obj(shape, token, place, { ...options, slot: "body" });
  }

  override flat(shape: Shape, token: TokenName, place: Placement, options: DecorOptions = {}): this {
    return super.flat(shape, token, place, { ...options, slot: "body" });
  }
}

/** The parts of one room, one PartSet per Liftable_Wall group (Requirement 42.12). */
interface RoomParts {
  /** `floor:<room>`: floor slab and lip, back wall with its trim and windows (and the basement's left wall). */
  readonly base: PartSet;
  /** `partition:<left>|<room>`: the inside left partition with its doorway and trim. */
  readonly partition: PartSet;
  /** `outer:<room>:right`: the outside right wall with its trim and window. */
  readonly outer: PartSet;
  /** `outer:<room>:left`: an outside left wall with its trim, wallpaper and siding (living room and bedroom). */
  readonly outerLeft: PartSet;
}

/** Floor, back wall, left wall (with doorway), outside right wall and trim of one room. */
function roomStructure(room: StageRoomId, b: RoomBox, parts: RoomParts): void {
  const { base } = parts;
  const floor = roomToken(room, "floor");
  const wall = roomToken(room, "wall");
  const trim = roomToken(room, "trim");
  if (room === "yard") {
    span(base, floor, b.min.x, -F, BACK_Z, b.max.x, 0, b.max.z);
    // Hedge bushes at the back corner, stepping stones near the front.
    base.add(sphere(0.45), wall, { at: [b.min.x + 0.45, 0.32, BACK_Z + 0.5], scale: [1, 0.8, 1] });
    base.add(sphere(0.4), wall, { at: [b.min.x + 0.45, 0.28, BACK_Z + 1.3], scale: [1, 0.8, 1] });
    for (let i = 0; i < 5; i++) base.add(cylinder(0.26, 0.28, 0.05), trim, { at: [b.min.x + 0.6 + i * 1.05, 0.02, 0.35 - (i % 2) * 0.25] }, { shell: false });
    return;
  }
  const { x0, x1 } = floorSpanX(room);
  span(base, floor, x0, b.min.y - F, BACK_Z, x1, b.min.y, FLOOR_FRONT_LIP);
  span(base, wall, x0, b.min.y - F, BACK_Z - W, x1, b.max.y, BACK_Z);
  // Left wall: full height, or with a doorway at the front on the main floor. An outside left
  // wall and an inside partition are each their own group, so the walk sightline can lift them.
  // The basement's left wall is under the ground and stays with the floor group.
  const exteriorLeft = isExteriorLeft(b);
  const left = exteriorLeft ? (hasOuterLeft(room) ? parts.outerLeft : base) : parts.partition;
  const lx0 = b.min.x - W / 2;
  const lx1 = b.min.x + W / 2;
  if (DOORWAY_ROOMS.includes(room)) {
    span(left, wall, lx0, b.min.y, BACK_Z, lx1, b.max.y, -DOORWAY_DEPTH);
    span(left, wall, lx0, b.min.y + DOORWAY_HEIGHT, -DOORWAY_DEPTH, lx1, b.max.y, 0);
  } else {
    span(left, wall, lx0, b.min.y, BACK_Z, lx1, b.max.y, 0);
  }
  // A partition's front trim is flush with the wall, so the wall's box ends where the coat hooks begin.
  const overhang = exteriorLeft ? FRONT_TRIM_OVERHANG : 0;
  span(left, trim, lx0 - overhang, b.min.y - F, FRONT_TRIM_BACK, lx1 + overhang, b.max.y, FRONT_TRIM_FRONT, 0.02);
  if (EXTERIOR_RIGHT_ROOMS.includes(room)) {
    span(parts.outer, wall, b.max.x - W / 2, b.min.y, BACK_Z, b.max.x + W / 2, b.max.y, 0);
    span(parts.outer, trim, b.max.x - W / 2 - FRONT_TRIM_OVERHANG, b.min.y - F, FRONT_TRIM_BACK, b.max.x + W / 2 + FRONT_TRIM_OVERHANG, b.max.y, FRONT_TRIM_FRONT, 0.02);
  }
  // Floor lip, baseboard and cornice in the room's trim color.
  span(base, trim, x0, b.min.y - F - FLOOR_LIP_DROP, FLOOR_FRONT_LIP - 0.1, x1, b.min.y + FLOOR_LIP_RISE, FLOOR_FRONT_LIP + FLOOR_LIP_FRONT, 0.02);
  span(base, trim, b.min.x + W / 2, b.min.y, BACK_Z, b.max.x - W / 2, b.min.y + TRIM_HEIGHT, BACK_Z + TRIM_DEPTH, 0.02, false);
  span(base, trim, b.min.x + W / 2, b.max.y - CORNICE_HEIGHT, BACK_Z, b.max.x - W / 2, b.max.y, BACK_Z + TRIM_DEPTH, 0.02, false);
  wallWindows(room, b, parts, trim);
}

/** A rectangular window on the back wall: pane in the window material, frame in the trim color. */
function backWindow(parts: PartSet, windows: PartSet, trim: TokenName, cx: number, cy: number, w: number, h: number): void {
  const z = BACK_Z + 0.03;
  windows.add(box(w, h, 0.04), "scene-window-dark", { at: [cx, cy, z] }, { slot: "window" });
  span(parts, trim, cx - w / 2 - 0.08, cy + h / 2, z - 0.03, cx + w / 2 + 0.08, cy + h / 2 + 0.08, z + 0.06, 0.02, false);
  span(parts, trim, cx - w / 2 - 0.08, cy - h / 2 - 0.08, z - 0.03, cx + w / 2 + 0.08, cy - h / 2, z + 0.06, 0.02, false);
  span(parts, trim, cx - w / 2 - 0.08, cy - h / 2, z - 0.03, cx - w / 2, cy + h / 2, z + 0.06, 0.02, false);
  span(parts, trim, cx + w / 2, cy - h / 2, z - 0.03, cx + w / 2 + 0.08, cy + h / 2, z + 0.06, 0.02, false);
  span(parts, trim, cx - 0.025, cy - h / 2, z, cx + 0.025, cy + h / 2, z + 0.05, 0, false);
}

/** Back-wall windows go with the floor group; the garage window hangs on the outside right wall and lifts with it. */
function wallWindows(room: StageRoomId, b: RoomBox, parts: RoomParts, trim: TokenName): void {
  const { base } = parts;
  switch (room) {
    case "kitchen":
      backWindow(base, base, trim, 6.75, 1.9, 0.9, 0.8);
      return;
    case "bedroom":
      backWindow(base, base, trim, 3.6, b.min.y + 1.6, 1.0, 0.9);
      return;
    case "bathroom": {
      const at: Placement["at"] = [7.6, b.min.y + 1.8, BACK_Z + 0.03];
      base.add(cylinder(0.3, 0.3, 0.04), "scene-window-dark", { at, rot: [HALF_PI, 0, 0] }, { slot: "window" });
      base.add(cylinder(0.38, 0.38, 0.03), trim, { at: [7.6, b.min.y + 1.8, BACK_Z + 0.015], rot: [HALF_PI, 0, 0] }, { shell: false });
      return;
    }
    case "garage": {
      // On the outside face of the right wall, which the three-quarter camera sees.
      const g = GARAGE_WINDOW;
      const x = b.max.x + W / 2 + g.gap;
      parts.outer.add(box(g.paneDepth, g.height, g.width), "scene-window-dark", { at: [x, g.y, g.z] }, { slot: "window" });
      span(parts.outer, trim, x - g.frameIn, g.frameY0, g.frameZ0, x + g.frameOut, g.frameY1, g.frameZ1, 0.02, false);
      return;
    }
    default:
      return;
  }
}

/** A candle: wax, flame (drawn only while the house lights are on) and its warm light position. */
/** `lift` and `forward` place the warm light above and in front of the flame (a candle on a pale rim needs it farther away, or the rim blows out). */
function candle(parts: PartSet, lights: Vector3[], x: number, y: number, z: number, lift = 0.45, forward = 0.2): void {
  parts.add(cylinder(0.05, 0.05, 0.18), "color-paper", { at: [x, y + 0.09, z] }, { shell: false });
  parts.add(sphere(0.045), "candle-amber", { at: [x, y + 0.23, z], scale: [1, 1.5, 1] }, { slot: "flame" });
  lights.push(new Vector3(x, y + lift, z + forward));
}

type PropBuilder = (parts: PartSet, b: RoomBox, lights: Vector3[]) => void;

/** One builder per Prop. Each places its parts on the floor or wall of its room (Requirement 2.16). */
const PROP_BUILDERS: Readonly<Record<PropId, PropBuilder>> = {
  stove(p) {
    p.add(box(0.95, 0.92, 0.7, 0.05), "scene-appliance", { at: [5.25, 0.46, -4.63] });
    p.add(box(0.95, 0.2, 0.08, 0.03), "scene-appliance", { at: [5.25, 1.02, -4.94] });
    p.add(box(0.6, 0.32, 0.03, 0.02), "scene-screen", { at: [5.25, 0.42, -4.27] }, { shell: false });
    p.add(capsule(0.025, 0.5), "scene-metal", { at: [5.25, 0.7, -4.24], rot: [0, 0, HALF_PI] }, { shell: false });
    for (const [x, z] of [[5.03, -4.8], [5.47, -4.8], [5.03, -4.46], [5.47, -4.46]] as const) {
      p.add(cylinder(0.12, 0.12, 0.03), "scene-metal-dark", { at: [x, 0.935, z] }, { shell: false });
    }
    for (const x of [5.0, 5.25, 5.5]) p.add(sphere(0.035), "scene-metal-dark", { at: [x, 0.84, -4.27] }, { shell: false });
    p.add(cylinder(0.16, 0.14, 0.2), "scene-metal-dark", { at: [5.47, 1.05, -4.46] });
    p.add(sphere(0.16, 0.5), "scene-metal-dark", { at: [5.47, 1.15, -4.46], scale: [1, 0.35, 1] }, { shell: false });
  },
  fridge(p) {
    p.add(box(0.85, 2.0, 0.72, 0.1), "scene-appliance", { at: [7.9, 1.0, -4.62] });
    p.add(box(0.86, 0.03, 0.02), "scene-metal-dark", { at: [7.9, 1.32, -4.26] }, { shell: false });
    p.add(capsule(0.025, 0.3), "scene-metal", { at: [7.6, 1.68, -4.23] }, { shell: false });
    p.add(capsule(0.025, 0.3), "scene-metal", { at: [7.6, 0.98, -4.23] }, { shell: false });
    p.add(sphere(0.05), "scene-fabric-3", { at: [8.08, 1.62, -4.25], scale: [1, 1, 0.4] }, { shell: false });
    p.add(sphere(0.05), "ghost-green", { at: [8.15, 1.5, -4.25], scale: [1, 1, 0.4] }, { shell: false });
  },
  table(p, _b, lights) {
    p.add(box(1.4, 0.1, 0.9, 0.04), "scene-wood", { at: [6.4, 0.78, -2.6] });
    for (const [x, z] of [[5.8, -2.25], [7.0, -2.25], [5.8, -2.95], [7.0, -2.95]] as const) {
      p.add(cylinder(0.05, 0.05, 0.73), "scene-wood-dark", { at: [x, 0.365, z] });
    }
    p.add(cylinder(0.14, 0.14, 0.02), "scene-linen", { at: [5.95, 0.84, -2.45] }, { shell: false });
    p.add(cylinder(0.14, 0.14, 0.02), "scene-linen", { at: [6.85, 0.84, -2.75] }, { shell: false });
    candle(p, lights, 6.4, 0.83, -2.6);
  },
  car(p) {
    // Polish: nose toward the garage door (the back wall, -z) with room to drive out. The car is built
    // in (u, v) = (length toward the nose, across), then placed at x = CX + v, z = CZ - u.
    const CX = 13.0;
    const CZ = -3.15;
    const s = 0.85;
    const at = (u: number, v: number, y: number): [number, number, number] => [CX + v * s, y, CZ - u * s];
    p.add(box(1.5 * s, 0.6, 2.9 * s, 0.22), "scene-car", { at: at(0, 0, 0.58) });
    p.add(box(1.3 * s, 0.6, 1.6 * s, 0.25), "scene-car", { at: at(-0.2, 0, 1.12) });
    p.add(box(1.34 * s, 0.34, 1.25 * s, 0.06), "scene-glass", { at: at(-0.2, 0, 1.16) }, { shell: false });
    p.add(box(1.06 * s, 0.34, 1.66 * s, 0.06), "scene-glass", { at: at(-0.2, 0, 1.16) }, { shell: false });
    for (const [u, v] of [[-0.95, -0.7], [-0.95, 0.7], [0.95, -0.7], [0.95, 0.7]] as const) {
      p.add(cylinder(0.3, 0.3, 0.24), "scene-tire", { at: at(u, v, 0.3), rot: [0, 0, HALF_PI] });
      p.add(cylinder(0.12, 0.12, 0.26), "scene-metal", { at: at(u, v, 0.3), rot: [0, 0, HALF_PI] }, { shell: false });
    }
    for (const v of [-0.45, 0.45]) p.add(sphere(0.09), "scene-glass", { at: at(1.43, v, 0.66) }, { shell: false });
    p.add(capsule(0.06, 1.3 * s), "scene-metal", { at: at(1.48, 0, 0.36), rot: [0, 0, HALF_PI] });
    p.add(capsule(0.06, 1.3 * s), "scene-metal", { at: at(-1.48, 0, 0.36), rot: [0, 0, HALF_PI] });
  },
  generator(p) {
    // Back right, under the tool wall: no other Prop stands between it and the camera (Requirement 42.15).
    const x = 15.35;
    p.add(box(0.8, 0.5, 0.55, 0.07), "scene-generator", { at: [x, 0.4, -4.4] });
    p.add(cylinder(0.15, 0.15, 0.62), "scene-metal-dark", { at: [x, 0.4, -4.1], rot: [0, 0, HALF_PI] }, { shell: false });
    p.add(capsule(0.03, 0.8), "scene-metal-dark", { at: [x, 0.74, -4.15], rot: [0, 0, HALF_PI] });
    p.add(capsule(0.03, 0.8), "scene-metal-dark", { at: [x, 0.74, -4.65], rot: [0, 0, HALF_PI] });
    p.add(cylinder(0.11, 0.11, 0.06), "scene-tire", { at: [x - 0.42, 0.11, -4.4], rot: [0, 0, HALF_PI] });
    p.add(cylinder(0.11, 0.11, 0.06), "scene-tire", { at: [x + 0.42, 0.11, -4.4], rot: [0, 0, HALF_PI] });
    p.add(cylinder(0.05, 0.05, 0.06), "scene-metal", { at: [x + 0.2, 0.68, -4.4] }, { shell: false });
  },
  "tool-wall"(p) {
    p.add(box(1.8, 1.1, 0.05, 0.03), "scene-wood", { at: [14.6, 1.95, -4.95] });
    p.add(capsule(0.03, 0.42), "scene-metal", { at: [14.0, 1.88, -4.89] }, { shell: false });
    p.add(sphere(0.08), "scene-metal", { at: [14.0, 2.18, -4.89], scale: [1, 1, 0.5] }, { shell: false });
    p.add(capsule(0.03, 0.38), "scene-wood-dark", { at: [14.5, 1.84, -4.89] }, { shell: false });
    p.add(box(0.28, 0.1, 0.08, 0.02), "scene-metal-dark", { at: [14.5, 2.12, -4.89] }, { shell: false });
    p.add(capsule(0.025, 0.4), "scene-metal", { at: [15.0, 1.92, -4.89], rot: [0, 0, 0.3] }, { shell: false });
    p.add(capsule(0.025, 0.4), "scene-metal", { at: [15.0, 1.92, -4.89], rot: [0, 0, -0.3] }, { shell: false });
    p.add(box(1.8, 0.05, 0.25, 0.02), "scene-wood-dark", { at: [14.6, 1.3, -4.85] });
    p.add(cylinder(0.09, 0.09, 0.16), "scene-fabric-2", { at: [14.1, 1.41, -4.85] }, { shell: false });
    p.add(cylinder(0.09, 0.09, 0.16), "scene-fabric-1", { at: [14.4, 1.41, -4.85] }, { shell: false });
  },
  sofa(p) {
    p.add(box(2.2, 0.42, 0.85, 0.1), "scene-fabric-1", { at: [1.5, 0.32, -4.45] });
    p.add(box(2.2, 0.62, 0.26, 0.1), "scene-fabric-1", { at: [1.5, 0.78, -4.79] });
    p.add(capsule(0.14, 0.6), "scene-fabric-1", { at: [0.45, 0.58, -4.45], rot: [HALF_PI, 0, 0] });
    p.add(capsule(0.14, 0.6), "scene-fabric-1", { at: [2.55, 0.58, -4.45], rot: [HALF_PI, 0, 0] });
    p.add(box(0.95, 0.16, 0.62, 0.07), "scene-fabric-3", { at: [1.02, 0.6, -4.35] });
    p.add(box(0.95, 0.16, 0.62, 0.07), "scene-fabric-3", { at: [1.98, 0.6, -4.35] });
    for (const [x, z] of [[0.5, -4.1], [2.5, -4.1], [0.5, -4.8], [2.5, -4.8]] as const) {
      p.add(sphere(0.06), "scene-wood-dark", { at: [x, 0.06, z] }, { shell: false });
    }
  },
  tv(p, _b, lights) {
    p.add(box(1.2, 0.5, 0.45, 0.05), "scene-wood", { at: [3.6, 0.25, -4.7] });
    p.add(cylinder(0.04, 0.07, 0.1), "scene-metal-dark", { at: [3.6, 0.55, -4.75] }, { shell: false });
    p.add(box(1.0, 0.62, 0.12, 0.06), "scene-metal-dark", { at: [3.6, 0.9, -4.76] });
    p.add(box(0.86, 0.5, 0.02, 0.02), "scene-screen", { at: [3.6, 0.9, -4.69] }, { shell: false });
    p.add(capsule(0.015, 0.3), "scene-metal", { at: [3.48, 1.34, -4.76], rot: [0, 0, 0.45] }, { shell: false });
    p.add(capsule(0.015, 0.3), "scene-metal", { at: [3.72, 1.34, -4.76], rot: [0, 0, -0.45] }, { shell: false });
    p.add(sphere(0.035), "scene-metal", { at: [3.41, 1.49, -4.76] }, { shell: false });
    p.add(sphere(0.035), "scene-metal", { at: [3.79, 1.49, -4.76] }, { shell: false });
    candle(p, lights, 4.1, 0.5, -4.6);
  },
  window(p) {
    const cx = 1.5;
    const cy = 1.95;
    const z = BACK_Z + 0.03;
    const trim = roomToken("livingRoom", "trim");
    p.add(box(1.3, 0.9, 0.04), "scene-window-dark", { at: [cx, cy, z] }, { slot: "window" });
    p.add(box(1.46, 0.08, 0.08, 0.02), trim, { at: [cx, cy + 0.49, z + 0.02] });
    p.add(box(1.46, 0.08, 0.08, 0.02), trim, { at: [cx, cy - 0.49, z + 0.02] });
    p.add(box(0.08, 0.98, 0.08, 0.02), trim, { at: [cx - 0.69, cy, z + 0.02] });
    p.add(box(0.08, 0.98, 0.08, 0.02), trim, { at: [cx + 0.69, cy, z + 0.02] });
    p.add(box(0.05, 0.9, 0.05), trim, { at: [cx, cy, z + 0.03] }, { shell: false });
    p.add(box(1.6, 0.06, 0.2, 0.02), trim, { at: [cx, cy - 0.55, BACK_Z + 0.1] });
    p.add(capsule(0.09, 0.85), "scene-fabric-2", { at: [cx - 0.82, cy - 0.02, BACK_Z + 0.12] });
    p.add(capsule(0.09, 0.85), "scene-fabric-2", { at: [cx + 0.82, cy - 0.02, BACK_Z + 0.12] });
  },
  door(p, _b, lights) {
    const trim = roomToken("frontDoor", "trim");
    p.add(box(1.0, 2.05, 0.1, 0.04), "scene-wood", { at: [9.8, 1.025, -4.93] });
    p.add(box(0.7, 0.55, 0.02, 0.02), "scene-wood-dark", { at: [9.8, 0.55, -4.875] }, { shell: false });
    p.add(box(1.24, 0.1, 0.12, 0.02), trim, { at: [9.8, 2.1, -4.92] });
    p.add(box(0.1, 2.1, 0.12, 0.02), trim, { at: [9.25, 1.05, -4.92] });
    p.add(box(0.1, 2.1, 0.12, 0.02), trim, { at: [10.35, 1.05, -4.92] });
    p.add(sphere(0.05), "scene-metal", { at: [10.12, 1.0, -4.86] }, { shell: false });
    p.add(cylinder(0.16, 0.16, 0.03), "scene-window-dark", { at: [9.8, 1.6, -4.87], rot: [HALF_PI, 0, 0] }, { slot: "window" });
    p.add(box(0.9, 0.02, 0.5, 0.01), "scene-fabric-3", { at: [9.8, 0.01, -4.5] }, { shell: false });
    // Wall lantern next to the door with a candle inside.
    p.add(box(0.14, 0.24, 0.14, 0.03), "scene-metal-dark", { at: [10.7, 1.85, -4.9] });
    p.add(sphere(0.04), "candle-amber", { at: [10.7, 1.86, -4.82], scale: [1, 1.5, 1] }, { slot: "flame" });
    lights.push(new Vector3(10.7, 1.9, -4.5));
  },
  "coat-hooks"(p) {
    const x = 8.5 + W / 2;
    p.add(box(0.06, 0.16, 1.4, 0.02), "scene-wood-dark", { at: [x + 0.03, 1.78, -2.9] });
    for (const z of [-3.4, -2.9, -2.4]) p.add(capsule(0.025, 0.1), "scene-metal", { at: [x + 0.12, 1.76, z], rot: [0, 0, HALF_PI] }, { shell: false });
    p.add(capsule(0.16, 0.5), "scene-fabric-2", { at: [x + 0.22, 1.24, -3.4], scale: [0.8, 1, 1] });
    p.add(sphere(0.15), "scene-fabric-2", { at: [x + 0.2, 1.58, -3.4], scale: [0.8, 0.7, 1] }, { shell: false });
    p.add(capsule(0.16, 0.5), "scene-fabric-1", { at: [x + 0.22, 1.24, -2.4], scale: [0.8, 1, 1] });
    p.add(sphere(0.15), "scene-fabric-1", { at: [x + 0.2, 1.58, -2.4], scale: [0.8, 0.7, 1] }, { shell: false });
    p.add(sphere(0.15, 0.5), "scene-wood", { at: [x + 0.2, 1.76, -2.9] });
  },
  stairs(p, b) {
    const floor = b.min.y;
    for (let i = 0; i < 6; i++) {
      const h = (i + 1) * 0.42;
      span(p, "scene-wood", 0.25, floor, -1.15 - i * 0.5, 1.25, floor + h, -0.65 - i * 0.5, 0.03);
    }
    p.add(capsule(0.03, 1.9), "scene-wood-dark", { at: [1.3, floor + 1.85, -1.65], rot: [-0.87, 0, 0] });
    p.add(capsule(0.025, 0.7), "scene-wood-dark", { at: [1.3, floor + 0.82, -0.9] });
    p.add(capsule(0.025, 0.7), "scene-wood-dark", { at: [1.3, floor + 2.08, -2.4] });
  },
  shelves(p, b, lights) {
    const floor = b.min.y;
    p.add(box(0.06, 1.8, 0.4, 0.02), "scene-wood-dark", { at: [2.6, floor + 0.9, -4.75] });
    p.add(box(0.06, 1.8, 0.4, 0.02), "scene-wood-dark", { at: [4.2, floor + 0.9, -4.75] });
    for (const y of [0.25, 0.8, 1.35, 1.8]) p.add(box(1.66, 0.05, 0.42, 0.02), "scene-wood", { at: [3.4, floor + y, -4.75] });
    p.add(cylinder(0.12, 0.12, 0.34), "scene-water", { at: [2.9, floor + 0.45, -4.75] });
    p.add(cylinder(0.12, 0.12, 0.34), "scene-water", { at: [3.2, floor + 0.45, -4.75] });
    p.add(cylinder(0.08, 0.08, 0.16), "scene-metal", { at: [3.7, floor + 0.91, -4.75] });
    p.add(cylinder(0.08, 0.08, 0.16), "scene-metal", { at: [3.95, floor + 0.91, -4.75] });
    p.add(box(0.4, 0.26, 0.3, 0.04), "scene-fabric-2", { at: [2.95, floor + 1.5, -4.75] });
    candle(p, lights, 3.9, floor + 1.83, -4.7);
  },
  "water-heater"(p, b) {
    const floor = b.min.y;
    p.add(cylinder(0.42, 0.42, 0.08), "scene-metal-dark", { at: [7.4, floor + 0.04, -4.45] });
    p.add(cylinder(0.38, 0.38, 1.5), "scene-metal", { at: [7.4, floor + 0.83, -4.45] });
    p.add(sphere(0.38, 0.5), "scene-metal", { at: [7.4, floor + 1.58, -4.45], scale: [1, 0.5, 1] });
    p.add(capsule(0.04, 0.5), "scene-metal-dark", { at: [7.25, floor + 2.05, -4.6] });
    p.add(capsule(0.04, 0.5), "scene-metal-dark", { at: [7.55, floor + 2.05, -4.6] });
    p.add(box(0.3, 0.2, 0.02, 0.01), "scene-fabric-2", { at: [7.4, floor + 1.0, -4.06] }, { shell: false });
    p.add(sphere(0.06), "scene-fabric-3", { at: [7.4, floor + 0.4, -4.04] }, { shell: false });
  },
  bed(p, b) {
    const y = b.min.y;
    p.add(box(1.5, 0.35, 2.2, 0.06), "scene-wood", { at: [1.15, y + 0.28, -3.9] });
    p.add(box(1.4, 0.2, 2.05, 0.08), "scene-linen", { at: [1.15, y + 0.54, -3.92] });
    p.add(box(1.46, 0.12, 1.4, 0.06), "scene-fabric-2", { at: [1.15, y + 0.62, -3.4] });
    p.add(box(0.9, 0.16, 0.4, 0.07), "scene-linen", { at: [1.15, y + 0.72, -4.65] });
    // Headboard against the back wall, inside the room box (Requirement 42.13).
    p.add(box(1.6, 0.95, 0.1, 0.08), "scene-wood", { at: [1.15, y + 0.62, -4.94] });
    for (const [x, z] of [[0.48, -2.85], [1.82, -2.85]] as const) p.add(sphere(0.07), "scene-wood-dark", { at: [x, y + 0.07, z] }, { shell: false });
  },
  lamp(p, b, lights) {
    const y = b.min.y;
    p.add(box(0.5, 0.5, 0.45, 0.05), "scene-wood-dark", { at: [2.3, y + 0.25, -4.7] });
    p.add(cylinder(0.07, 0.11, 0.08), "scene-metal-dark", { at: [2.3, y + 0.54, -4.7] });
    p.add(cylinder(0.025, 0.025, 0.32), "scene-metal", { at: [2.3, y + 0.74, -4.7] }, { shell: false });
    p.add(cylinder(0.12, 0.2, 0.24), "candle-amber", { at: [2.3, y + 0.98, -4.7] }, { slot: "warm", shell: true });
    lights.push(new Vector3(2.3, y + 0.95, -4.4));
  },
  tub(p, b, lights) {
    const y = b.min.y;
    p.add(box(1.9, 0.6, 0.9, 0.2), "scene-appliance", { at: [6.4, y + 0.42, -4.45] });
    p.add(box(1.62, 0.05, 0.66, 0.02), "scene-water", { at: [6.4, y + 0.7, -4.45] }, { shell: false });
    for (const [x, z] of [[5.6, -4.1], [7.2, -4.1], [5.6, -4.8], [7.2, -4.8]] as const) p.add(sphere(0.07), "scene-metal", { at: [x, y + 0.08, z] }, { shell: false });
    p.add(capsule(0.03, 0.18), "scene-metal", { at: [5.6, y + 0.88, -4.8] }, { shell: false });
    p.add(capsule(0.025, 0.16), "scene-metal", { at: [5.66, y + 1.0, -4.72], rot: [HALF_PI, 0, 0] }, { shell: false });
    candle(p, lights, 7.2, y + 0.72, -4.78, 0.9, 0.5);
  },
  fence(p, b) {
    // Art pass: flat pickets with round tops (cheaper than capsules, same rounded look).
    const zBack = BACK_Z + 0.25;
    const xSide = b.max.x - 0.25;
    const picket = (x: number, z: number, along: "x" | "z"): void => {
      p.add(box(along === "x" ? 0.13 : 0.05, 0.8, along === "x" ? 0.05 : 0.13), "scene-linen", { at: [x, 0.42, z] });
      p.add(cylinder(0.065, 0.065, 0.05, 8), "scene-linen", { at: [x, 0.82, z], rot: along === "x" ? [HALF_PI, 0, 0] : [0, 0, HALF_PI] }, { shell: false });
    };
    for (let i = 0; i <= 10; i++) picket(b.min.x + 0.3 + i * 0.5, zBack, "x");
    for (let i = 1; i <= 10; i++) picket(xSide, zBack + i * 0.55, "z");
    const backLen = xSide - (b.min.x + 0.3);
    const sideLen = 10 * 0.55;
    for (const y of [0.35, 0.7]) {
      p.add(box(backLen, 0.07, 0.05), "scene-linen", { at: [b.min.x + 0.3 + backLen / 2, y, zBack - 0.06] }, { shell: false });
      p.add(box(0.05, 0.07, sideLen), "scene-linen", { at: [xSide + 0.06, y, zBack + sideLen / 2] }, { shell: false });
    }
  },
  trees(p) {
    for (const [x, z, s] of [[17.4, -3.5, 1], [18.9, -4.0, 0.85], [20.2, -3.3, 0.95]] as const) {
      p.add(cylinder(0.12 * s, 0.16 * s, 0.8 * s), "scene-wood-dark", { at: [x, 0.4 * s, z] });
      // Art pass (Requirement 5.4): layered rounded canopies, dark below and lighter on top.
      p.add(sphere(0.66 * s), "art-leaf-dark", { at: [x, 1.1 * s, z], scale: [1, 0.72, 1] });
      p.add(sphere(0.5 * s), "scene-leaf", { at: [x + 0.08 * s, 1.52 * s, z + 0.04], scale: [1, 0.78, 1] });
      p.add(sphere(0.32 * s), "art-leaf-light", { at: [x - 0.04 * s, 1.85 * s, z], scale: [1, 0.85, 1] });
    }
  },
  moon(p) {
    const c = [21.0, 1.95, -4.35] as const;
    p.add(sphere(0.42, 1), "scene-moon", { at: c }, { slot: "unlit" });
    for (const [dx, dy, dz, r] of [[0.18, 0.12, 0.32, 0.08], [0.3, -0.1, 0.24, 0.06], [0.05, -0.2, 0.34, 0.05]] as const) {
      p.add(sphere(r), "scene-moon-shade", { at: [c[0] + dx, c[1] + dy, c[2] + dz], scale: [1, 1, 0.45] }, { slot: "unlit" });
    }
  },
};

/** One cut-away roof strip: a short back slope over a roofed block and its ridge. */
function roofStrip(parts: PartSet, x0: number, x1: number, y: number): void {
  const slope = Math.hypot(ROOF_RISE, ROOF_RUN);
  const angle = -Math.atan2(ROOF_RISE, ROOF_RUN);
  const z0 = BACK_Z - W - ROOF_BACK_GAP;
  parts.add(box(x1 - x0, ROOF_THICKNESS, slope, 0.06), "scene-roof", { at: [(x0 + x1) / 2, y + ROOF_RISE / 2 + ROOF_STRIP_LIFT, z0 + ROOF_RUN / 2], rot: [angle, 0, 0] });
  parts.add(capsule(ROOF_RIDGE_RADIUS, x1 - x0 - 2 * ROOF_RIDGE_RADIUS), "scene-roof", { at: [(x0 + x1) / 2, y + ROOF_RISE + ROOF_RIDGE_LIFT, z0 + ROOF_RUN], rot: [0, 0, HALF_PI] });
  roofShingles(parts, x0, x1, y);
}

const GABLE_THICKNESS = 0.14;

/**
 * The rest of one roof strip, for the views from outside: the front slope mirrored about the ridge
 * (same shingles) and a gable end at each side, so the strip is a closed hat seen from every side.
 */
function backRoofHat(parts: PartSet, x0: number, x1: number, y: number): void {
  const slope = Math.hypot(ROOF_RISE, ROOF_RUN);
  const angle = Math.atan2(ROOF_RISE, ROOF_RUN);
  const z0 = BACK_Z - W - ROOF_BACK_GAP;
  parts.add(box(x1 - x0, ROOF_THICKNESS, slope, 0.06), "scene-roof", { at: [(x0 + x1) / 2, y + ROOF_RISE / 2 + ROOF_STRIP_LIFT, z0 + ROOF_RUN * 1.5], rot: [angle, 0, 0] });
  roofShingles(parts, x0, x1, y, -1);
  // A three-sided cylinder on its side is the gable triangle: apex up at the ridge, base on the eaves.
  const sy = ROOF_RISE / 1.5;
  const sz = (2 * ROOF_RUN) / Math.sqrt(3);
  for (const x of [x0 + GABLE_THICKNESS / 2 + 0.02, x1 - GABLE_THICKNESS / 2 - 0.02]) {
    parts.add(cylinder(1, 1, GABLE_THICKNESS, 3, 2 * Math.PI, HALF_PI), "scene-roof", { at: [x, y + ROOF_STRIP_LIFT + 0.5 * sy, z0 + ROOF_RUN], rot: [0, 0, HALF_PI], scale: [sy, 1, sz] }, { shade: 0.82 });
  }
}

/** The back roof (Hero_View and exterior views only): one mesh group over both roof strips. */
function backRoof(kit: Kit): Group {
  const strips = roofStrips();
  const parts = new PartSet();
  backRoofHat(parts, strips.upper.x0, strips.upper.x1, strips.upper.y);
  backRoofHat(parts, strips.garage.x0, strips.garage.x1, strips.garage.y);
  const group = parts.build(kit, "roof:back", { castShadow: false, receiveShadow: true });
  group.visible = false;
  return group;
}

/** The two Liftable roof pieces: the upper roof with the chimney, and the hall and garage roof. */
function roofPieces(upper: PartSet, garage: PartSet): void {
  const strips = roofStrips();
  roofStrip(upper, strips.upper.x0, strips.upper.x1, strips.upper.y);
  roofStrip(garage, strips.garage.x0, strips.garage.x1, strips.garage.y);
  roofLights(upper, garage);
  const top = ROOM_BOXES.bedroom.max.y;
  const z = BACK_Z - CHIMNEY_Z_OFFSET;
  upper.add(box(CHIMNEY_SIZE, CHIMNEY_HEIGHT, CHIMNEY_SIZE, 0.05), "scene-brick", { at: [CHIMNEY_X, top + CHIMNEY_HEIGHT / 2, z] });
  upper.add(box(CHIMNEY_CAP_SIZE, CHIMNEY_CAP_HEIGHT, CHIMNEY_CAP_SIZE, 0.04), "scene-roof", { at: [CHIMNEY_X, top + CHIMNEY_CAP_Y, z] });
}

/** The soil cross-section under the main floor and the yard (the basement is carved out of it). */
function soil(parts: PartSet): void {
  const hall = ROOM_BOXES.frontDoor;
  const yard = ROOM_BOXES.yard;
  span(parts, "scene-soil", hall.min.x + W / 2, GROUND_Y, BACK_Z - W, yard.min.x, -F, 0, 0.04, false);
  span(parts, "scene-soil", yard.min.x, GROUND_Y, BACK_Z - W, yard.max.x, -F, yard.max.z, 0.04, false);
  for (const [x, y, r] of [[10.2, -1.2, 0.22], [13.6, -2.1, 0.3], [18.4, -0.9, 0.2], [20.9, -1.9, 0.26]] as const) {
    parts.add(sphere(r), "scene-wood-dark", { at: [x, y, x > yard.min.x ? yard.max.z : 0], scale: [1.3, 0.8, 0.5] }, { shell: false });
  }
}

/** Ground plane and street: the nearest Parallax_Layers below the house. */
function groundAndStreet(parts: PartSet): void {
  parts.add(cylinder(GROUND_RADIUS, GROUND_RADIUS, GROUND_THICKNESS, GROUND_SEGMENTS), "scene-ground", { at: [GROUND_CENTER_X, GROUND_Y - GROUND_THICKNESS / 2 - 0.005, GROUND_CENTER_Z] }, { shell: false });
  const len = STREET_MAX_X - STREET_MIN_X;
  parts.add(box(len, 0.04, STREET_WIDTH), "scene-street", { at: [STREET_MIN_X + len / 2, GROUND_Y + 0.02, STREET_Z] }, { shell: false });
  for (let x = STREET_MIN_X + 1; x + STREET_DASH < STREET_MAX_X; x += STREET_DASH + STREET_DASH_GAP) {
    parts.add(box(STREET_DASH, 0.045, 0.12), "scene-street-line", { at: [x + STREET_DASH / 2, GROUND_Y + 0.025, STREET_Z] }, { shell: false });
  }
}

const FAR_HOUSE_SCALES = [1, 1.18, 0.9, 1.08, 0.95, 1.2, 0.88, 1.05, 1.12] as const;

/** The far houses across the street, one InstancedMesh for the houses and one for their windows. */
function farHouses(kit: Kit): Group {
  const group = new Group();
  group.name = "far-houses";
  const house = new PartSet();
  house.add(box(FAR_HOUSE_WIDTH, FAR_HOUSE_HEIGHT, FAR_HOUSE_DEPTH, 0.12), "scene-far-house", { at: [0, FAR_HOUSE_HEIGHT / 2, 0] });
  house.add(cylinder(FAR_HOUSE_WIDTH / 2 + 0.15, FAR_HOUSE_WIDTH / 2 + 0.15, FAR_HOUSE_DEPTH + 0.3, 10, Math.PI, HALF_PI), "scene-far-roof", { at: [0, FAR_HOUSE_HEIGHT, 0], rot: [HALF_PI, 0, 0] });
  house.add(box(0.6, 1.1, 0.06, 0.03), "scene-far-roof", { at: [0, 0.55, FAR_HOUSE_DEPTH / 2 + 0.02] });
  const houses = new InstancedMesh(house.bodyGeometry(kit.palette), kit.materials.get("vertex"), FAR_HOUSE_COUNT);
  houses.name = "far-houses:body";
  const windowParts = new PartSet().add(box(0.55, 0.6, 0.04), "candle-amber");
  const windows = new InstancedMesh(windowParts.bodyGeometry(kit.palette), kit.materials.get("farWindow"), FAR_HOUSE_COUNT * FAR_WINDOWS_PER_HOUSE);
  windows.name = "far-houses:windows";
  const m = new Matrix4();
  const local = new Matrix4();
  for (let i = 0; i < FAR_HOUSE_COUNT; i++) {
    const s = FAR_HOUSE_SCALES[i % FAR_HOUSE_SCALES.length] ?? 1;
    m.compose(new Vector3(FAR_HOUSE_FIRST_X + i * FAR_HOUSE_SPACING, GROUND_Y, FAR_HOUSE_Z), new Quaternion(), new Vector3(s, s, s));
    houses.setMatrixAt(i, m);
    for (let w = 0; w < FAR_WINDOWS_PER_HOUSE; w++) {
      const side = w % 2 === 0 ? -1 : 1;
      local.makeTranslation(side * FAR_HOUSE_WIDTH * 0.27, FAR_HOUSE_HEIGHT * 0.62, FAR_HOUSE_DEPTH / 2 + 0.02);
      windows.setMatrixAt(i * FAR_WINDOWS_PER_HOUSE + w, new Matrix4().multiplyMatrices(m, local));
    }
  }
  houses.computeBoundingSphere();
  windows.computeBoundingSphere();
  houses.receiveShadow = true;
  group.add(houses, windows);
  return group;
}

/** The sky dome and its stars: the farthest Parallax_Layer. */
function skyDome(kit: Kit): { group: Group; sky: Mesh } {
  const group = new Group();
  group.name = "sky";
  const sky = new Mesh(new SphereGeometry(SKY_RADIUS, 16, 10), kit.materials.get("sky", "scene-sky-night"));
  sky.name = "sky:dome";
  sky.position.set(GROUND_CENTER_X, 0, GROUND_CENTER_Z);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  // Art pass: a denser starfield of varied size and tint, the moon with its halo, and clouds.
  const stars = starfield(kit);
  group.add(sky, stars, moonAndHalo(kit), clouds(kit));
  return { group, sky };
}

/** Build the whole static House_3D scene graph. */
export function buildHouse(kit: Kit): HouseBuild {
  const root = new Group();
  root.name = "house3d";
  const rooms = new Map<StageRoomId, Group>();
  const warmLights: Vector3[] = [];
  const clutter = new Map<StageRoomId, readonly Rect[]>();
  const walls = new Map<LiftableWallId, Group>();
  const solid = { castShadow: true, receiveShadow: true } as const;
  for (const room of STAGE_ROOM_IDS) {
    const b = ROOM_BOXES[room];
    const group = new Group();
    group.name = room;
    group.userData = { room };
    const parts: RoomParts = { base: new PartSet(), partition: new PartSet(), outer: new PartSet(), outerLeft: new PartSet() };
    roomStructure(room, b, parts);
    // Art pass: the room's Decor_Set joins its floor group (Requirements 1, 2), shaded by the Baked_AO (3);
    // the siding of an outside right wall joins that wall's group, so it lifts with the wall.
    const shade = roomShade(room, b);
    parts.base.setShade(shade);
    parts.outer.setShade(shade);
    // The outside left wall is one mesh (body only, no outline, no shadow): its decor joins the body slot, shaded the same.
    parts.outerLeft.setShade(shade, { body: true });
    const leftDecor = hasOuterLeft(room) ? new BodyDecor(parts.outerLeft, b.min.y) : undefined;
    clutter.set(room, decorateRoom(room, b, parts.base, leftDecor));
    facadeRoom(room, b, new Decor(parts.base, b.min.y), parts.base, new Decor(parts.outer, b.min.y), leftDecor);
    // Art pass (Requirement 12.3): the Props are built first, so their outlines join the outline mesh
    // of the piece they stand or hang on instead of one mesh each.
    const hasPartition = partitionWallId(room) !== undefined && parts.partition.size > 0;
    const propGroups: { prop: PropId; group: Group; onPartition: boolean }[] = [];
    for (const prop of ROOM_PROPS[room]) {
      const propParts = new PartSet();
      PROP_BUILDERS[prop](propParts, b, warmLights);
      propParts.setShade(shade, { body: true });
      const onPartition = PROPS_ON_LEFT_WALL.includes(prop) && hasPartition;
      const propGroup = propParts.build(kit, prop, { castShadow: prop !== "moon" && prop !== "window" && !NO_SHADOW_PROPS.has(prop) && !BUDGET_NO_SHADOW_PROPS.has(prop), receiveShadow: true, outlineInto: onPartition ? parts.partition : parts.base });
      propGroup.userData = { prop, room };
      propGroups.push({ prop, group: propGroup, onPartition });
    }
    // The yard is open ground, never lifted. Every house room's floor group is a Liftable_Wall.
    const baseName = room === "yard" ? `${room}:structure` : floorWallId(room);
    // The basement's own shadows fall under the ground, so it casts none (draw-call budget, game step 3).
    const base = parts.base.build(kit, baseName, { castShadow: room !== "yard" && room !== "basement", receiveShadow: true });
    group.add(base);
    if (room !== "yard") walls.set(baseName, base);
    const partitionId = partitionWallId(room);
    let partition: Group | undefined;
    if (partitionId !== undefined && hasPartition) {
      partition = parts.partition.build(kit, partitionId, solid);
      walls.set(partitionId, partition);
      group.add(partition);
    }
    if (parts.outer.size > 0) {
      const outer = parts.outer.build(kit, outerRightWallId(room), solid);
      walls.set(outer.name, outer);
      group.add(outer);
    }
    if (parts.outerLeft.size > 0) {
      // One draw call: no outline (its parts' outline is dropped) and no moonlight shadow (the wall stands at the edge of the house).
      const outerLeft = parts.outerLeft.build(kit, outerLeftWallId(room), { receiveShadow: true, outlineInto: new PartSet() });
      walls.set(outerLeft.name, outerLeft);
      group.add(outerLeft);
    }
    // Each Prop is a child of the piece it stands or hangs on, so it lifts with that piece.
    for (const { group: propGroup, onPartition } of propGroups) (onPartition && partition !== undefined ? partition : base).add(propGroup);    rooms.set(room, group);
    root.add(group);
  }
  const roofGroup = new Group();
  roofGroup.name = "roof";
  const upperRoof = new PartSet();
  const garageRoof = new PartSet();
  roofPieces(upperRoof, garageRoof);
  for (const [id, partSet] of [[ROOF_UPPER_ID, upperRoof], [ROOF_GARAGE_ID, garageRoof]] as const) {
    // The roof is only a back strip above the rooms, so its moonlight shadow is not worth a second draw
    // call per piece (the dressed house with the Lane E figures sat 5 draw calls over the budget, task 3.41).
    const piece = partSet.build(kit, id, { castShadow: false, receiveShadow: true });
    walls.set(id, piece);
    roofGroup.add(piece);
  }
  root.add(roofGroup);
  root.add(backRoof(kit));
  const soilParts = new PartSet();
  soil(soilParts);
  root.add(soilParts.build(kit, "soil", { receiveShadow: true }));
  const ground = new PartSet();
  groundAndStreet(ground);
  root.add(ground.build(kit, "ground", { receiveShadow: true }));
  root.add(neighborhood(kit));
  // Art pass: the plot (porch, lawn, stoop, fence), background trees, grass, hills and ground fog.
  const exterior = new Group();
  exterior.name = "art:exterior";
  const plotParts = new PartSet();
  plot(plotParts);
  // Halloween_Dressing (Requirement 4): jack-o'-lanterns, porch string lights, warm Light_Pools and paper bats.
  for (const lantern of LANTERNS) jackOLantern(plotParts, lantern);
  porchLights(plotParts);
  exterior.add(plotParts.build(kit, "art:plot", { castShadow: false, receiveShadow: true }), terraceMesh(kit), backgroundTrees(kit), grassTufts(kit), hills(kit), lightPools(kit), paperBats(kit));
  const fog = groundFog(kit);
  exterior.add(fog.back, fog.front);
  root.add(exterior);
  const { group: skyGroup, sky } = skyDome(kit);
  root.add(skyGroup);
  return { root, rooms, warmLights, walls, roof: roofGroup, sky, art: { clutter } };
}

/** The rooms and the Prop groups actually built, in the room-map order, for the Scene_Mirror. */
export function describeHouse(root: Object3D): SceneDescription {
  const out: { room: StageRoomId; props: string[] }[] = [];
  for (const room of STAGE_ROOM_IDS) {
    const group = root.getObjectByName(room);
    if (!group) continue;
    // Props sit inside the room's Liftable_Wall groups; list them in the room's Prop order.
    const found: string[] = [];
    group.traverse((c) => {
      if (c.userData["room"] === room && typeof c.userData["prop"] === "string") found.push(c.name);
    });
    const order: readonly string[] = ROOM_PROPS[room];
    const props = [...found].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    out.push({ room, props });
  }
  return { rooms: out };
}
