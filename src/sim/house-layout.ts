// House_3D room layout: one bounding box per Stage_Room, in world units. Pure, no DOM, no three.
// Shared by the camera target (src/sim/camera.ts) and, later, by src/ui/three/constants.ts,
// so the camera frames exactly the boxes the scene graph builds (Requirements 42.2, 45.1, 45.2).
//
// Axes: x runs along the front of the house (left to right), y points up, and z points out of
// the house toward the viewer. The removed front wall is the plane z = 0; the back wall is at
// z = -HOUSE_DEPTH. The main floor sits on y = 0.
import { STAGE_ROOM_IDS } from "../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
// camera.ts imports this module too; both only call each other's functions at run time.
import { cameraTargetFor } from "./camera.ts";
import { PROP_BOXES, propsOf } from "./room-props.ts";

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Axis-aligned bounding box; every component of `min` is below the matching one of `max`. */
export interface RoomBox {
  readonly min: Vec3;
  readonly max: Vec3;
}

export const FLOOR_HEIGHT = 3;
export const HOUSE_DEPTH = 5;
export const BASEMENT_HEIGHT = 2.6;
export const YARD_HEIGHT = 2.5;

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): RoomBox => ({
  min: { x: x0, y: y0, z: z0 },
  max: { x: x1, y: y1, z: z1 },
});

/**
 * Requirement 42.2: kitchen, living room, front door hall and garage on the main floor; bedroom
 * and bathroom on the upper floor (roof cut away); the basement below the main floor; the yard
 * beside the house.
 */
export const ROOM_BOXES: Readonly<Record<StageRoomId, RoomBox>> = {
  livingRoom: box(0, 0, -HOUSE_DEPTH, 4.5, FLOOR_HEIGHT, 0),
  kitchen: box(4.5, 0, -HOUSE_DEPTH, 8.5, FLOOR_HEIGHT, 0),
  frontDoor: box(8.5, 0, -HOUSE_DEPTH, 11, FLOOR_HEIGHT, 0),
  garage: box(11, 0, -HOUSE_DEPTH, 16, FLOOR_HEIGHT, 0),
  bedroom: box(0, FLOOR_HEIGHT, -HOUSE_DEPTH, 5, 2 * FLOOR_HEIGHT, 0),
  bathroom: box(5, FLOOR_HEIGHT, -HOUSE_DEPTH, 8.5, 2 * FLOOR_HEIGHT, 0),
  basement: box(0, -BASEMENT_HEIGHT, -HOUSE_DEPTH, 8.5, 0, 0),
  yard: box(16.5, 0, -HOUSE_DEPTH, 22, YARD_HEIGHT, 1),
};

export function roomBox(room: StageRoomId): RoomBox {
  return ROOM_BOXES[room];
}

export function boxCenter(b: RoomBox): Vec3 {
  return { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 };
}

/** The eight corners of a box, in a fixed order. */
export function boxCorners(b: RoomBox): readonly Vec3[] {
  const out: Vec3[] = [];
  for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) out.push({ x, y, z });
  return out;
}

// ---- Shell sizes shared with House_3D (src/ui/three/constants.ts re-exports them) ----
export const WALL_THICKNESS = 0.25;
export const FLOOR_THICKNESS = 0.2;
/** Floor lip in front of the removed front wall. */
export const FLOOR_FRONT_LIP = 0.12;
/** The floor lip trim: below the slab, above the floor and in front of the slab. */
export const FLOOR_LIP_DROP = 0.02;
export const FLOOR_LIP_RISE = 0.03;
export const FLOOR_LIP_FRONT = 0.04;
/** Trim strip on the front edge of a side wall: from FRONT_TRIM_BACK to FRONT_TRIM_FRONT in z. */
export const FRONT_TRIM_BACK = -0.1;
export const FRONT_TRIM_FRONT = 0.03;
/** How far the front trim of an outside wall reaches past the wall on each side. */
export const FRONT_TRIM_OVERHANG = 0.03;
/** Cut-away roof: a short back slope above each roofed block, rising toward the front. */
export const ROOF_THICKNESS = 0.18;
export const ROOF_RISE = 1.1;
export const ROOF_RUN = 1.9;
export const ROOF_OVERHANG = 0.3;
/** The roof strip starts this far behind the back wall's outer face. */
export const ROOF_BACK_GAP = 0.1;
/** Lift of the roof strip above its block, and of the ridge above the rise. */
export const ROOF_STRIP_LIFT = 0.06;
export const ROOF_RIDGE_LIFT = 0.08;
export const ROOF_RIDGE_RADIUS = 0.12;
/** The chimney on the upper roof: body and cap (center x, size, depth behind the back wall). */
export const CHIMNEY_X = 1.3;
export const CHIMNEY_Z_OFFSET = 0.2;
export const CHIMNEY_SIZE = 0.5;
export const CHIMNEY_HEIGHT = 1.3;
export const CHIMNEY_CAP_SIZE = 0.62;
export const CHIMNEY_CAP_HEIGHT = 0.12;
/** Height of the cap's center above the top of the upper floor. */
export const CHIMNEY_CAP_Y = 1.32;
/** The garage window on the outside face of the garage's right wall: pane center and frame. */
export const GARAGE_WINDOW = { gap: 0.02, paneDepth: 0.04, y: 1.9, z: -2.5, height: 0.7, width: 1.0, frameIn: 0.03, frameOut: 0.05, frameY0: 1.5, frameY1: 2.3, frameZ0: -3.08, frameZ1: -1.92 } as const;

const BACK = -HOUSE_DEPTH;
const W = WALL_THICKNESS;
const F = FLOOR_THICKNESS;

/** Axis-aligned box in world units (the same shape as a RoomBox). */
export type Box3 = RoomBox;

/**
 * A Liftable_Wall id: `floor:<room>` (the floor slab with the room's back wall, back windows and
 * floor Props), `outer:<room>:left` (an outside left wall with its wallpaper and siding),
 * `partition:<left room>|<right room>`, `outer:<room>:right` (an
 * outside right wall with its window) or `roof:upper` / `roof:garage`.
 */
export type LiftableWallId = string;

export interface LiftableWall {
  readonly id: LiftableWallId;
  readonly box: Box3;
  /** The room whose House_3D group holds the piece; null for the roof. */
  readonly ownerRoom: StageRoomId | null;
  readonly kind: "partition" | "outer" | "floor" | "roof";
}

const union = (boxes: readonly Box3[]): Box3 => ({
  min: { x: Math.min(...boxes.map((b) => b.min.x)), y: Math.min(...boxes.map((b) => b.min.y)), z: Math.min(...boxes.map((b) => b.min.z)) },
  max: { x: Math.max(...boxes.map((b) => b.max.x)), y: Math.max(...boxes.map((b) => b.max.y)), z: Math.max(...boxes.map((b) => b.max.z)) },
});

const centered = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): Box3 => box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2);

/** Rooms whose right side is an outside wall of the house (House_3D builds it as `outer:<room>:right`). */
export const EXTERIOR_RIGHT_ROOMS: readonly StageRoomId[] = ["garage", "bathroom", "basement"];

const isHouseRoom = (room: StageRoomId): boolean => room !== "yard";
const hasExteriorLeft = (room: StageRoomId): boolean => ROOM_BOXES[room].min.x === 0;

/** The room on the same floor whose right side touches this room's left side, if any. */
function leftNeighbor(room: StageRoomId): StageRoomId | undefined {
  const b = ROOM_BOXES[room];
  return STAGE_ROOM_IDS.find((q) => q !== room && isHouseRoom(q) && ROOM_BOXES[q].min.y === b.min.y && ROOM_BOXES[q].max.x === b.min.x);
}

export const floorWallId = (room: StageRoomId): LiftableWallId => `floor:${room}`;
/** The inside left partition of a room, or undefined when its left side is an outside wall. */
export function partitionWallId(room: StageRoomId): LiftableWallId | undefined {
  const left = leftNeighbor(room);
  return left === undefined ? undefined : `partition:${left}|${room}`;
}
export const outerRightWallId = (room: StageRoomId): LiftableWallId => `outer:${room}:right`;
export const outerLeftWallId = (room: StageRoomId): LiftableWallId => `outer:${room}:left`;
/**
 * True when the room's left side is an outside wall of the house that has its own `outer:<room>:left`
 * group. The basement's left wall is under the ground: no sightline reaches it, so it stays in the
 * floor group (three more groups would also pass the draw-call budget).
 */
export const hasOuterLeft = (room: StageRoomId): boolean => isHouseRoom(room) && hasExteriorLeft(room) && room !== "basement";
export const ROOF_UPPER_ID: LiftableWallId = "roof:upper";
export const ROOF_GARAGE_ID: LiftableWallId = "roof:garage";

/** Floor slab x span: out to the wall's outer face on an outside side. */
export function floorSpanX(room: StageRoomId): { readonly x0: number; readonly x1: number } {
  const b = ROOM_BOXES[room];
  return { x0: hasExteriorLeft(room) ? b.min.x - W / 2 : b.min.x, x1: EXTERIOR_RIGHT_ROOMS.includes(room) ? b.max.x + W / 2 : b.max.x };
}

/** The slab and the front lip of a room's floor (the back wall and Props in the same group never block a sightline). */
function floorBox(room: StageRoomId): Box3 {
  const b = ROOM_BOXES[room];
  const { x0, x1 } = floorSpanX(room);
  return box(x0, b.min.y - F - FLOOR_LIP_DROP, BACK, x1, b.min.y + FLOOR_LIP_RISE, FLOOR_FRONT_LIP + FLOOR_LIP_FRONT);
}

/** An inside partition: the wall and its flush front trim, from below the floor to the ceiling. */
function partitionBox(room: StageRoomId): Box3 {
  const b = ROOM_BOXES[room];
  return box(b.min.x - W / 2, b.min.y - F, BACK, b.min.x + W / 2, b.max.y, FRONT_TRIM_FRONT);
}

/** An outside left wall with its front trim. */
function outerLeftBox(room: StageRoomId): Box3 {
  const b = ROOM_BOXES[room];
  return box(b.min.x - W / 2 - FRONT_TRIM_OVERHANG, b.min.y - F, BACK, b.min.x + W / 2 + FRONT_TRIM_OVERHANG, b.max.y, FRONT_TRIM_FRONT);
}

/** An outside right wall with its front trim and, on the garage, the window on its outside face. */
function outerRightBox(room: StageRoomId): Box3 {
  const b = ROOM_BOXES[room];
  const wall = box(b.max.x - W / 2 - FRONT_TRIM_OVERHANG, b.min.y - F, BACK, b.max.x + W / 2 + FRONT_TRIM_OVERHANG, b.max.y, FRONT_TRIM_FRONT);
  if (room !== "garage") return wall;
  const g = GARAGE_WINDOW;
  const x = b.max.x + W / 2 + g.gap;
  return union([wall, box(x - g.frameIn, g.frameY0, g.frameZ0, x + g.frameOut, g.frameY1, g.frameZ1)]);
}

/** The x span and base height of the two roof strips. */
export function roofStrips(): { readonly upper: { x0: number; x1: number; y: number }; readonly garage: { x0: number; x1: number; y: number } } {
  return {
    upper: { x0: ROOM_BOXES.bedroom.min.x - W / 2 - ROOF_OVERHANG, x1: ROOM_BOXES.bathroom.max.x + W / 2 + ROOF_OVERHANG, y: ROOM_BOXES.bedroom.max.y },
    garage: { x0: ROOM_BOXES.frontDoor.min.x + W / 2, x1: ROOM_BOXES.garage.max.x + W / 2 + ROOF_OVERHANG, y: ROOM_BOXES.garage.max.y },
  };
}

/** Bounds of one roof strip: the sloped slab (tilted about x) and its ridge capsule along x. */
function roofStripBox(x0: number, x1: number, y: number): Box3 {
  const slope = Math.hypot(ROOF_RISE, ROOF_RUN);
  const angle = Math.atan2(ROOF_RISE, ROOF_RUN);
  const z0 = BACK - W - ROOF_BACK_GAP;
  const hy = (Math.cos(angle) * ROOF_THICKNESS) / 2 + (Math.sin(angle) * slope) / 2;
  const hz = (Math.sin(angle) * ROOF_THICKNESS) / 2 + (Math.cos(angle) * slope) / 2;
  const cy = y + ROOF_RISE / 2 + ROOF_STRIP_LIFT;
  const cz = z0 + ROOF_RUN / 2;
  const slab = box(x0, cy - hy, cz - hz, x1, cy + hy, cz + hz);
  const r = ROOF_RIDGE_RADIUS;
  const ry = y + ROOF_RISE + ROOF_RIDGE_LIFT;
  const rz = z0 + ROOF_RUN;
  return union([slab, box(x0, ry - r, rz - r, x1, ry + r, rz + r)]);
}

function chimneyBox(): Box3 {
  const top = ROOM_BOXES.bedroom.max.y;
  const z = BACK - CHIMNEY_Z_OFFSET;
  const body = centered(CHIMNEY_X, top + CHIMNEY_HEIGHT / 2, z, CHIMNEY_SIZE, CHIMNEY_HEIGHT, CHIMNEY_SIZE);
  const cap = centered(CHIMNEY_X, top + CHIMNEY_CAP_Y, z, CHIMNEY_CAP_SIZE, CHIMNEY_CAP_HEIGHT, CHIMNEY_CAP_SIZE);
  return union([body, cap]);
}

function buildLiftableWalls(): LiftableWall[] {
  const out: LiftableWall[] = [];
  for (const room of STAGE_ROOM_IDS) {
    if (!isHouseRoom(room)) continue;
    out.push({ id: floorWallId(room), box: floorBox(room), ownerRoom: room, kind: "floor" });
    if (hasOuterLeft(room)) out.push({ id: outerLeftWallId(room), box: outerLeftBox(room), ownerRoom: room, kind: "outer" });
    const partition = partitionWallId(room);
    if (partition !== undefined) out.push({ id: partition, box: partitionBox(room), ownerRoom: room, kind: "partition" });
    if (EXTERIOR_RIGHT_ROOMS.includes(room)) out.push({ id: outerRightWallId(room), box: outerRightBox(room), ownerRoom: room, kind: "outer" });
  }
  const strips = roofStrips();
  out.push({ id: ROOF_UPPER_ID, box: union([roofStripBox(strips.upper.x0, strips.upper.x1, strips.upper.y), chimneyBox()]), ownerRoom: null, kind: "roof" });
  out.push({ id: ROOF_GARAGE_ID, box: roofStripBox(strips.garage.x0, strips.garage.x1, strips.garage.y), ownerRoom: null, kind: "roof" });
  return out;
}

/**
 * Every wall, slab and roof piece House_3D builds as its own group (Requirement 42.12). The back
 * wall and an outside left wall of a room sit in its `floor:` group: they stand behind or to the
 * left of every Prop, and the camera is always in front and to the right, so they never block a
 * sightline and need no box of their own.
 */
export const LIFTABLE_WALLS: readonly LiftableWall[] = buildLiftableWalls();

const SEGMENT_EPS = 1e-9;

/**
 * Slab test: true when the segment from `a` to `b` runs through the inside of the box for a
 * positive length. A segment that only touches a face (for example, ends on it) does not count.
 */
export function segmentCrossesBox(a: Vec3, b: Vec3, bx: Box3): boolean {
  return segmentCrossesBoxXYZ(a.x, a.y, a.z, b.x, b.y, b.z, bx);
}

/** The same slab test on plain numbers: it allocates nothing, so a frame loop can run it for every wall. */
export function segmentCrossesBoxXYZ(ax: number, ay: number, az: number, bx_: number, by: number, bz: number, bx: Box3): boolean {
  let t0 = 0;
  let t1 = 1;
  for (let axis = 0; axis < 3; axis++) {
    const o = axis === 0 ? ax : axis === 1 ? ay : az;
    const d = (axis === 0 ? bx_ : axis === 1 ? by : bz) - o;
    const lo = axis === 0 ? bx.min.x : axis === 1 ? bx.min.y : bx.min.z;
    const hi = axis === 0 ? bx.max.x : axis === 1 ? bx.max.y : bx.max.z;
    if (Math.abs(d) < SEGMENT_EPS) {
      if (o <= lo || o >= hi) return false;
      continue;
    }
    let ta = (lo - o) / d;
    let tb = (hi - o) / d;
    if (ta > tb) {
      const swap = ta;
      ta = tb;
      tb = swap;
    }
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t1 - t0 <= SEGMENT_EPS) return false;
  }
  return true;
}

/**
 * The structural lifts of the 3D_Proof: every piece of each room directly above the focused room
 * (its floor group with its Props, the partition it holds and its outside right wall), and the
 * whole roof when an upper-floor room goes.
 */
function structuralLifts(room: StageRoomId): LiftableWallId[] {
  const b = ROOM_BOXES[room];
  const above = STAGE_ROOM_IDS.filter((q) => {
    if (!isHouseRoom(q) || q === room) return false;
    const o = ROOM_BOXES[q];
    return o.min.x < b.max.x && o.max.x > b.min.x && o.min.y >= b.max.y;
  });
  const ids = LIFTABLE_WALLS.filter((w) => w.ownerRoom !== null && above.includes(w.ownerRoom)).map((w) => w.id);
  if (above.some((q) => ROOM_BOXES[q].min.y >= FLOOR_HEIGHT)) ids.push(ROOF_UPPER_ID, ROOF_GARAGE_ID);
  return ids;
}

/**
 * The Cutaway (Requirements 42.12 to 42.15): from the camera position of
 * `cameraTargetFor(room, aspect)`, every Liftable_Wall that a segment to a corner of a Prop box
 * of the room crosses, joined with the structural lifts. The focused room's own floor group (its
 * floor slab and back wall) is never listed. Pure and deterministic; the ids are sorted.
 */
export function cutawayFor(room: StageRoomId, aspect: number): readonly LiftableWallId[] {
  const own = floorWallId(room);
  const lifted = new Set<LiftableWallId>(structuralLifts(room));
  const eye = cameraTargetFor(room, aspect).position;
  for (const prop of propsOf(room)) {
    for (const corner of boxCorners(PROP_BOXES[prop])) {
      for (const wall of LIFTABLE_WALLS) {
        if (!lifted.has(wall.id) && segmentCrossesBox(eye, corner, wall.box)) lifted.add(wall.id);
      }
    }
  }
  lifted.delete(own);
  return [...lifted].sort();
}

/**
 * The Lifted_Walls while one or more rooms are in focus (both ends of a Camera_Pan): the union of
 * their cutaways, without the floor group of any room in focus. Sorted ids.
 */
export function cutawayForRooms(rooms: readonly StageRoomId[], aspect: number): readonly LiftableWallId[] {
  const lifted = new Set<LiftableWallId>();
  for (const room of rooms) for (const id of cutawayFor(room, aspect)) lifted.add(id);
  for (const room of rooms) lifted.delete(floorWallId(room));
  return [...lifted].sort();
}

/** Every Stage_Room id, in the room-map order. */
export const LAYOUT_ROOMS: readonly StageRoomId[] = STAGE_ROOM_IDS;
