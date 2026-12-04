// Walk_Mode navigation (third-person spec, Requirement 7): the walkable Nav_Grid of the house, the
// Portals between floors, path finding, the Walker step, the Near_Spot and the Search_Spot anchors.
// Pure: no DOM, no three.js, deterministic.
//
// Axes follow src/sim/house-layout.ts: x along the front of the house, y up, z toward the viewer;
// the removed front wall is z = 0 and the back wall z = -HOUSE_DEPTH. A point is walkable when a
// circle of PLAYER_RADIUS around it stays on a room floor or in a doorway, clear of the walls, and it
// keeps FURNITURE_CLEARANCE from every furniture block. The furniture blocks match the Prop positions of src/ui/three/scene-graph.ts.
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
import { damp } from "./animation.ts";
import { HOUSE_DEPTH, ROOM_BOXES } from "./house-layout.ts";
import { PROP_BOXES } from "./room-props.ts";
import type { PropId } from "./room-props.ts";

export const LEVELS = ["basement", "main", "upper"] as const;
export type Level = (typeof LEVELS)[number];

export const CELL_SIZE = 0.25;
export const PLAYER_RADIUS = 0.28;
/** A furniture footprint is blocked out to the Player radius, so the body never overlaps a Prop (feedback Requirement 23). */
export const FURNITURE_CLEARANCE = 0.28;
/** Mirrors WALL_THICKNESS and DOORWAY_DEPTH of src/ui/three/constants.ts (checked by a unit test). */
export const NAV_WALL_THICKNESS = 0.25;
export const NAV_DOORWAY_DEPTH = 1.7;
/** How far toward the open front the Player may walk (the floor lip ends at z = 0.12). */
export const FRONT_LIMIT_Z = -0.15;
/** Walking speed, world units per second. */
export const WALK_SPEED = 2.6;
/** Holding Shift walks this many times faster (the walk cycle follows the distance, so it speeds up to match). */
export const WALK_RUN_SCALE = 1.6;
/** One key press under reduced motion moves this far (Requirement 8.4). */
export const REDUCED_STEP = 0.5;
/** The Near_Spot radius (Requirement 11.2). */
export const NEAR_RADIUS = 1;
/** The longest frame interval one step integrates, so a slow frame cannot jump a wall. */
export const MAX_STEP_MS = 50;
/** Turning rate of the heading, per second. */
const TURN_DAMPING = 14;
const SPEED_DAMPING = 10;
const SAMPLE_STEP = 0.05;

const W = NAV_WALL_THICKNESS;
const R = PLAYER_RADIUS;
const BACK_Z = -HOUSE_DEPTH;

export interface Rect {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}
const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x0, z0, x1, z1 });
const inRect = (r: Rect, x: number, z: number): boolean => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
const grow = (r: Rect, d: number): Rect => rect(r.x0 - d, r.z0 - d, r.x1 + d, r.z1 + d);

export interface FloorPoint {
  readonly x: number;
  readonly z: number;
}
export interface NavPoint extends FloorPoint {
  readonly level: Level;
}

const LEVEL_ROOMS: Readonly<Record<Level, readonly StageRoomId[]>> = {
  basement: ["basement"],
  main: ["livingRoom", "kitchen", "frontDoor", "garage", "yard"],
  upper: ["bedroom", "bathroom"],
};

export function levelOfRoom(room: StageRoomId): Level {
  if (room === "basement") return "basement";
  return room === "bedroom" || room === "bathroom" ? "upper" : "main";
}

/** The floor height of a Level. */
export function floorY(level: Level): number {
  return ROOM_BOXES[LEVEL_ROOMS[level][0] ?? "kitchen"].min.y;
}

/** The Stage_Room whose box holds the point on that Level (x in [min, max)), or null. */
export function roomAt(level: Level, x: number, z: number): StageRoomId | null {
  for (const room of LEVEL_ROOMS[level]) {
    const b = ROOM_BOXES[room];
    if (x >= b.min.x && x < b.max.x && z >= b.min.z && z <= b.max.z) return room;
  }
  return null;
}

/** Where the circle's center may go on a room floor, clear of its walls (or the yard fence). */
function interiorOf(room: StageRoomId): Rect {
  const b = ROOM_BOXES[room];
  if (room === "yard") return rect(b.min.x + R, BACK_Z + 0.25 + R, b.max.x - 0.25 - R, b.max.z - R);
  return rect(b.min.x + W / 2 + R, BACK_Z + R, b.max.x - W / 2 - R, FRONT_LIMIT_Z);
}
const INTERIORS: ReadonlyMap<StageRoomId, Rect> = new Map((Object.keys(ROOM_BOXES) as StageRoomId[]).map((r) => [r, interiorOf(r)]));

/** Doorway passages through a partition: from the front edge to NAV_DOORWAY_DEPTH back (Requirement 7.3). */
const DOORWAY_X: Readonly<Record<Level, readonly number[]>> = {
  basement: [],
  main: [ROOM_BOXES.kitchen.min.x, ROOM_BOXES.frontDoor.min.x, ROOM_BOXES.garage.min.x],
  upper: [ROOM_BOXES.bathroom.min.x],
};
/** The x of every doorway partition on a Level (the left side of the room behind it). */
export const doorwayXs = (level: Level): readonly number[] => DOORWAY_X[level];
const DOORWAYS: Readonly<Record<Level, readonly Rect[]>> = {
  basement: [],
  main: DOORWAY_X.main.map((x) => rect(x - W / 2 - R, -NAV_DOORWAY_DEPTH + R, x + W / 2 + R, FRONT_LIMIT_Z)),
  upper: DOORWAY_X.upper.map((x) => rect(x - W / 2 - R, -NAV_DOORWAY_DEPTH + R, x + W / 2 + R, FRONT_LIMIT_Z)),
};

/** The footprint of a floor-standing Prop, from its drawn bounding box (src/sim/room-props.ts). */
const footprint = (id: PropId): Rect => {
  const b = PROP_BOXES[id];
  return rect(b.min.x, b.min.z, b.max.x, b.max.z);
};
const prop = (id: PropId): { readonly name: string; readonly rect: Rect } => ({ name: id, rect: footprint(id) });

/**
 * Furniture blocks (footprints of the Props), before inflation by the Player radius. Every Prop that
 * stands on the floor takes its footprint from PROP_BOXES, so the grid cannot drift away from what is
 * drawn (feedback Requirement 23); a unit test checks that each of them is covered. The stairs, the
 * tree trunks and the hedge keep their own rectangles. Wall-mounted Props (tool wall, window, coat
 * hooks board, door) leave the floor free.
 */
export const OBSTACLES: Readonly<Record<Level, readonly { readonly name: string; readonly rect: Rect }[]>> = {
  basement: [{ name: "stairs", rect: rect(0.25, -3.65, 1.25, -1.15) }, prop("shelves"), prop("water-heater")],
  main: [
    prop("sofa"),
    prop("tv"),
    prop("stove"),
    prop("fridge"),
    prop("table"),
    { name: "coat-hooks", rect: rect(8.62, -3.6, 9.0, -2.2) },
    prop("car"),
    prop("generator"),
    { name: "tool-wall", rect: rect(13.7, -4.98, 15.5, -4.72) },
    { name: "hedge", rect: rect(16.5, -5, 17.4, -3.25) },
    { name: "tree-1", rect: rect(17.05, -3.85, 17.75, -3.15) },
    { name: "tree-2", rect: rect(18.6, -4.5, 19.2, -3.9) },
    { name: "tree-3", rect: rect(19.87, -3.33, 20.53, -2.67) },
  ],
  upper: [prop("bed"), prop("lamp"), prop("tub")],
};
const BLOCKS: Readonly<Record<Level, readonly Rect[]>> = {
  basement: OBSTACLES.basement.map((o) => grow(o.rect, FURNITURE_CLEARANCE)),
  main: OBSTACLES.main.map((o) => grow(o.rect, FURNITURE_CLEARANCE)),
  upper: OBSTACLES.upper.map((o) => grow(o.rect, FURNITURE_CLEARANCE)),
};

export type PortalId = "basement-stairs" | "upper-stairs" | "yard-door";
export interface PortalEnd {
  readonly level: Level;
  readonly room: StageRoomId;
  /** The Portal_Pad: stepping into it from outside moves the Player to the other end. */
  readonly pad: Rect;
  /** Where the Player arrives from the other end: walkable and outside the pad. */
  readonly arrive: FloorPoint;
  /** Which way the pad's arrow points on screen. */
  readonly arrow: "up" | "down" | "side";
}
export interface Portal {
  readonly id: PortalId;
  readonly ends: readonly [PortalEnd, PortalEnd];
}

/** Requirement 7.4: the basement stairs, the upper stairs and the yard door. */
export const PORTALS: readonly Portal[] = [
  {
    id: "basement-stairs",
    ends: [
      { level: "basement", room: "basement", pad: rect(0.35, -1.15, 1.15, -0.4), arrive: { x: 1.95, z: -0.85 }, arrow: "up" },
      { level: "main", room: "livingRoom", pad: rect(0.55, -1.1, 1.45, -0.4), arrive: { x: 2.1, z: -0.8 }, arrow: "down" },
    ],
  },
  {
    id: "upper-stairs",
    ends: [
      { level: "main", room: "livingRoom", pad: rect(3.1, -1.1, 3.9, -0.4), arrive: { x: 3.5, z: -1.8 }, arrow: "up" },
      { level: "upper", room: "bedroom", pad: rect(3.1, -1.1, 3.9, -0.4), arrive: { x: 3.5, z: -1.8 }, arrow: "down" },
    ],
  },
  {
    id: "yard-door",
    ends: [
      { level: "main", room: "garage", pad: rect(15.15, -1.1, 15.8, -0.4), arrive: { x: 14.6, z: -0.8 }, arrow: "side" },
      { level: "main", room: "yard", pad: rect(16.6, -1.1, 17.3, -0.4), arrive: { x: 18.0, z: -0.8 }, arrow: "side" },
    ],
  },
];

function inPad(end: PortalEnd, x: number, z: number): boolean {
  const room = INTERIORS.get(end.room);
  return room !== undefined && inRect(end.pad, x, z) && inRect(room, x, z);
}

/** The exact walkable rule of Requirement 7.2 (the grid samples it at cell centers). */
export function walkablePoint(level: Level, x: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  for (const p of PORTALS) for (const end of p.ends) if (end.level === level && inPad(end, x, z)) return true;
  let open = false;
  for (const room of LEVEL_ROOMS[level]) {
    const r = INTERIORS.get(room);
    if (r && inRect(r, x, z)) {
      open = true;
      break;
    }
  }
  if (!open) open = DOORWAYS[level].some((d) => inRect(d, x, z));
  if (!open) return false;
  return !BLOCKS[level].some((b) => inRect(b, x, z));
}

/** True when the segment touches the rectangle (Liang-Barsky, borders included, like inRect). */
function segmentTouchesRect(a: FloorPoint, b: FloorPoint, r: Rect): boolean {
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  return clip(-dx, a.x - r.x0) && clip(dx, r.x1 - a.x) && clip(-dz, a.z - r.z0) && clip(dz, r.z1 - a.z);
}

/** The rectangles that bound the walkable floor of a Level: rooms, doorways, Portal_Pads and furniture. */
const walkRectCache = new Map<Level, readonly Rect[]>();
function walkRects(level: Level): readonly Rect[] {
  const cached = walkRectCache.get(level);
  if (cached) return cached;
  const rooms = LEVEL_ROOMS[level].map((room) => INTERIORS.get(room)).filter((r): r is Rect => r !== undefined);
  const pads = PORTALS.flatMap((portal) => portal.ends.filter((end) => end.level === level).map((end) => end.pad));
  const all = [...rooms, ...DOORWAYS[level], ...pads, ...BLOCKS[level]];
  walkRectCache.set(level, all);
  return all;
}

/** The parameters t in (0, 1) where the segment a to b crosses an edge of the rectangle. */
function edgeCrossings(a: FloorPoint, b: FloorPoint, r: Rect, out: number[]): void {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx !== 0) {
    for (const x of [r.x0, r.x1]) {
      const t = (x - a.x) / dx;
      if (t > 0 && t < 1) out.push(t);
    }
  }
  if (dz !== 0) {
    for (const z of [r.z0, r.z1]) {
      const t = (z - a.z) / dz;
      if (t > 0 && t < 1) out.push(t);
    }
  }
}

/**
 * True when every point of the segment is walkable and the segment crosses no furniture block. The
 * walkable floor is a union of rectangles, so the segment is cut at every rectangle edge it crosses.
 * Inside each piece, each rectangle either holds the whole piece or none of it, so testing the middle
 * of each piece, and the cut points, covers every point of the segment exactly. (Fixed-step sampling
 * missed slivers at doorway corners.)
 */
export function segmentWalkable(level: Level, a: FloorPoint, b: FloorPoint): boolean {
  // A Portal_Pad may overlap a block (the basement stairs); segments that start or end on a pad skip the block test.
  const onPad = (p: FloorPoint): boolean => PORTALS.some((portal) => portal.ends.some((end) => end.level === level && inPad(end, p.x, p.z)));
  if (!onPad(a) && !onPad(b)) for (const block of BLOCKS[level]) if (segmentTouchesRect(a, b, block)) return false;
  const cuts: number[] = [0, 1];
  for (const r of walkRects(level)) edgeCrossings(a, b, r, cuts);
  cuts.sort((p, q) => p - q);
  const at = (t: number): boolean => walkablePoint(level, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
  for (let i = 0; i < cuts.length; i++) {
    const t = cuts[i] ?? 0;
    if (!at(t)) return false;
    const next = cuts[i + 1];
    if (next !== undefined && next > t && !at((t + next) / 2)) return false;
  }
  return true;
}

// ---- The grid ----

export interface LevelGrid {
  readonly level: Level;
  readonly floorY: number;
  readonly minX: number;
  readonly minZ: number;
  readonly cols: number;
  readonly rows: number;
  /** cols * rows flags, row-major: index = row * cols + col, row along z. */
  readonly walkable: readonly boolean[];
}
export interface NavGrid {
  readonly levels: Readonly<Record<Level, LevelGrid>>;
  readonly portals: readonly Portal[];
}

const GRID_MIN_X = -0.5;
const GRID_MIN_Z = BACK_Z - 0.5;
const GRID_MAX_Z = ROOM_BOXES.yard.max.z + 0.25;

function buildLevel(level: Level): LevelGrid {
  const maxX = Math.max(...LEVEL_ROOMS[level].map((r) => ROOM_BOXES[r].max.x)) + 0.5;
  const cols = Math.ceil((maxX - GRID_MIN_X) / CELL_SIZE);
  const rows = Math.ceil((GRID_MAX_Z - GRID_MIN_Z) / CELL_SIZE);
  const walkable: boolean[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      walkable.push(walkablePoint(level, GRID_MIN_X + (col + 0.5) * CELL_SIZE, GRID_MIN_Z + (row + 0.5) * CELL_SIZE));
    }
  }
  return { level, floorY: floorY(level), minX: GRID_MIN_X, minZ: GRID_MIN_Z, cols, rows, walkable };
}

export function buildNavGrid(): NavGrid {
  return { levels: { basement: buildLevel("basement"), main: buildLevel("main"), upper: buildLevel("upper") }, portals: PORTALS };
}

/** The Nav_Grid of the house, built once. */
export const NAV_GRID: NavGrid = buildNavGrid();

export interface Cell {
  readonly col: number;
  readonly row: number;
}
export function cellOf(grid: LevelGrid, x: number, z: number): Cell | null {
  const col = Math.floor((x - grid.minX) / CELL_SIZE);
  const row = Math.floor((z - grid.minZ) / CELL_SIZE);
  return col >= 0 && row >= 0 && col < grid.cols && row < grid.rows ? { col, row } : null;
}
export function cellCenter(grid: LevelGrid, c: Cell): FloorPoint {
  return { x: grid.minX + (c.col + 0.5) * CELL_SIZE, z: grid.minZ + (c.row + 0.5) * CELL_SIZE };
}
export function cellWalkable(grid: LevelGrid, c: Cell): boolean {
  return c.col >= 0 && c.row >= 0 && c.col < grid.cols && c.row < grid.rows && grid.walkable[c.row * grid.cols + c.col] === true;
}

/** Is the point walkable? (The exact rule, for movement; the grid is for path finding.) */
export function isWalkable(p: NavPoint): boolean {
  return walkablePoint(p.level, p.x, p.z);
}

/** The point itself when walkable, else the nearest walkable cell center within `maxDistance`, else null. */
export function nearestWalkable(grid: NavGrid, p: NavPoint, maxDistance: number): NavPoint | null {
  if (isWalkable(p)) return p;
  const g = grid.levels[p.level];
  const reach = Math.ceil(maxDistance / CELL_SIZE) + 1;
  const c = cellOf(g, Math.min(Math.max(p.x, g.minX), g.minX + g.cols * CELL_SIZE - 1e-6), Math.min(Math.max(p.z, g.minZ), g.minZ + g.rows * CELL_SIZE - 1e-6));
  if (c === null) return null;
  let best: NavPoint | null = null;
  let bestD = maxDistance;
  for (let dr = -reach; dr <= reach; dr++) {
    for (let dc = -reach; dc <= reach; dc++) {
      const n = { col: c.col + dc, row: c.row + dr };
      if (!cellWalkable(g, n)) continue;
      const q = cellCenter(g, n);
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d <= bestD) {
        bestD = d;
        best = { level: p.level, ...q };
      }
    }
  }
  return best;
}

/** The Portal whose pad holds the point, with the end the point is on. */
export function portalAt(p: NavPoint): { readonly portal: Portal; readonly end: 0 | 1 } | null {
  for (const portal of PORTALS) {
    if (portal.ends[0].level === p.level && inPad(portal.ends[0], p.x, p.z)) return { portal, end: 0 };
    if (portal.ends[1].level === p.level && inPad(portal.ends[1], p.x, p.z)) return { portal, end: 1 };
  }
  return null;
}

/** Where the Player arrives on taking a Portal from `end`. */
export function portalArrival(portal: Portal, end: 0 | 1): NavPoint {
  const other = portal.ends[end === 0 ? 1 : 0];
  return { level: other.level, x: other.arrive.x, z: other.arrive.z };
}

// ---- Path finding ----

const NEIGHBOURS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/** A walkable cell next to the point whose center the point can reach in a straight walkable line. */
function anchorCell(g: LevelGrid, p: NavPoint): Cell | null {
  const c = cellOf(g, p.x, p.z);
  if (c === null) return null;
  let best: Cell | null = null;
  let bestD = Infinity;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const n = { col: c.col + dc, row: c.row + dr };
      if (!cellWalkable(g, n)) continue;
      const q = cellCenter(g, n);
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bestD && segmentWalkable(p.level, p, q)) {
        bestD = d;
        best = n;
      }
    }
  }
  return best;
}

/** Binary min-heap of cell indexes keyed by f-score. */
class Heap {
  private readonly items: number[] = [];
  private readonly keys: number[] = [];
  get size(): number {
    return this.items.length;
  }
  push(item: number, key: number): void {
    this.items.push(item);
    this.keys.push(key);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if ((this.keys[parent] ?? 0) <= key) break;
      this.swap(i, parent);
      i = parent;
    }
  }
  pop(): number {
    const top = this.items[0] ?? -1;
    const lastItem = this.items.pop() ?? -1;
    const lastKey = this.keys.pop() ?? 0;
    if (this.items.length > 0) {
      this.items[0] = lastItem;
      this.keys[0] = lastKey;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < this.items.length && (this.keys[l] ?? 0) < (this.keys[m] ?? 0)) m = l;
        if (r < this.items.length && (this.keys[r] ?? 0) < (this.keys[m] ?? 0)) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number): void {
    const ti = this.items[a] ?? 0;
    const tk = this.keys[a] ?? 0;
    this.items[a] = this.items[b] ?? 0;
    this.keys[a] = this.keys[b] ?? 0;
    this.items[b] = ti;
    this.keys[b] = tk;
  }
}

/**
 * A walkable path on one Level from `from` to `to` (Requirement 7.5): A* over the grid with 8
 * neighbours and no corner cutting, then shortened by straight walkable lines. The path starts at
 * `from` and ends at `to`. Null when the points are on different Levels, not walkable or not joined.
 */
export function findPath(grid: NavGrid, from: NavPoint, to: NavPoint): readonly NavPoint[] | null {
  if (from.level !== to.level || !isWalkable(from) || !isWalkable(to)) return null;
  const level = from.level;
  if (segmentWalkable(level, from, to)) return [from, to];
  const g = grid.levels[level];
  const start = anchorCell(g, from);
  const goal = anchorCell(g, to);
  if (start === null || goal === null) return null;
  const idx = (c: Cell): number => c.row * g.cols + c.col;
  const startI = idx(start);
  const goalI = idx(goal);
  const cost = new Map<number, number>([[startI, 0]]);
  const came = new Map<number, number>();
  const closed = new Set<number>();
  const h = (i: number): number => {
    const dc = Math.abs((i % g.cols) - goal.col);
    const dr = Math.abs(Math.floor(i / g.cols) - goal.row);
    return Math.max(dc, dr) + (Math.SQRT2 - 1) * Math.min(dc, dr);
  };
  const open = new Heap();
  open.push(startI, h(startI));
  let found = false;
  while (open.size > 0) {
    const i = open.pop();
    if (i === goalI) {
      found = true;
      break;
    }
    if (closed.has(i)) continue;
    closed.add(i);
    const col = i % g.cols;
    const row = Math.floor(i / g.cols);
    const here = cellCenter(g, { col, row });
    for (const [dc, dr] of NEIGHBOURS) {
      const n = { col: col + dc, row: row + dr };
      if (!cellWalkable(g, n)) continue;
      if (dc !== 0 && dr !== 0 && (!cellWalkable(g, { col: col + dc, row }) || !cellWalkable(g, { col, row: row + dr }))) continue;
      const ni = idx(n);
      if (closed.has(ni)) continue;
      if (!segmentWalkable(level, here, cellCenter(g, n))) continue;
      const step = dc !== 0 && dr !== 0 ? Math.SQRT2 : 1;
      const c = (cost.get(i) ?? 0) + step;
      if (c < (cost.get(ni) ?? Infinity)) {
        cost.set(ni, c);
        came.set(ni, i);
        open.push(ni, c + h(ni));
      }
    }
  }
  if (!found) return null;
  const cells: number[] = [goalI];
  while (cells[cells.length - 1] !== startI) {
    const prev = came.get(cells[cells.length - 1] ?? startI);
    if (prev === undefined) return null;
    cells.push(prev);
  }
  cells.reverse();
  const raw: NavPoint[] = [from, ...cells.map((i) => ({ level, ...cellCenter(g, { col: i % g.cols, row: Math.floor(i / g.cols) }) })), to];
  // String pulling: from each kept point, jump to the farthest point in a straight walkable line.
  const out: NavPoint[] = [from];
  let i = 0;
  while (i < raw.length - 1) {
    let j = raw.length - 1;
    const a = raw[i] ?? from;
    while (j > i + 1 && !segmentWalkable(level, a, raw[j] ?? to)) j--;
    out.push(raw[j] ?? to);
    i = j;
  }
  return out;
}

// ---- The Walker ----

export interface Walker {
  readonly level: Level;
  readonly x: number;
  readonly z: number;
  /** Radians around y; 0 faces the viewer (+z), PI/2 faces +x. */
  readonly heading: number;
  /** 0 standing to 1 walking at full speed, for the walk blend. */
  readonly speed: number;
  /** Total distance walked, for the walk phase and the wheels. Never decreases. */
  readonly distance: number;
  /** Remaining waypoints of a click-to-walk path on this Level. */
  readonly path: readonly FloorPoint[];
}

/** Held movement axes: dx is -1 left / +1 right, dz is -1 back (away from the viewer) / +1 front. */
export interface WalkInput {
  readonly dx: -1 | 0 | 1;
  readonly dz: -1 | 0 | 1;
}

export function createWalker(p: NavPoint, heading = 0): Walker {
  return { level: p.level, x: p.x, z: p.z, heading, speed: 0, distance: 0, path: [] };
}

const wrapAngle = (a: number): number => {
  let x = (a + Math.PI) % (2 * Math.PI);
  if (x < 0) x += 2 * Math.PI;
  return x - Math.PI;
};

/** Turn the heading toward the movement direction: smoothly, or at once when dtMs is 0. */
function turn(heading: number, mx: number, mz: number, dtMs: number): number {
  if (mx === 0 && mz === 0) return heading;
  const want = Math.atan2(mx, mz);
  if (!(dtMs > 0)) return want;
  return wrapAngle(want + wrapAngle(heading - want) * Math.exp((-TURN_DAMPING * dtMs) / 1000));
}

/**
 * One frame of movement (Requirements 7.6, 8.1 to 8.3, 8.5): a held key moves the Player at
 * WALK_SPEED and drops any path; otherwise the Player follows its path. Movement on x and on z is
 * tried separately, so the Player slides along walls, and no move ends on a point that is not
 * walkable. `dtMs` is clamped to MAX_STEP_MS.
 */
export function stepWalker(state: Walker, input: WalkInput, dtMs: number, running = false): Walker {
  const dt = Math.min(MAX_STEP_MS, Math.max(0, Number.isFinite(dtMs) ? dtMs : 0));
  let { x, z, path } = state;
  let budget = (WALK_SPEED * (running ? WALK_RUN_SCALE : 1) * dt) / 1000;
  let mx = 0;
  let mz = 0;
  if (input.dx !== 0 || input.dz !== 0) {
    path = [];
    const len = Math.hypot(input.dx, input.dz);
    const sx = (input.dx / len) * budget;
    const sz = (input.dz / len) * budget;
    if (sx !== 0 && walkablePoint(state.level, x + sx, z)) x += sx;
    if (sz !== 0 && walkablePoint(state.level, x, z + sz)) z += sz;
    mx = input.dx;
    mz = input.dz;
  } else if (path.length > 0) {
    const rest = [...path];
    while (budget > 1e-9 && rest.length > 0) {
      const target = rest[0] ?? { x, z };
      const vx = target.x - x;
      const vz = target.z - z;
      const d = Math.hypot(vx, vz);
      if (d <= budget) {
        if (!walkablePoint(state.level, target.x, target.z)) {
          rest.length = 0;
          break;
        }
        x = target.x;
        z = target.z;
        budget -= d;
        rest.shift();
        if (d > 0) {
          mx = vx;
          mz = vz;
        }
      } else {
        const nx = x + (vx / d) * budget;
        const nz = z + (vz / d) * budget;
        if (!walkablePoint(state.level, nx, nz)) {
          rest.length = 0;
          break;
        }
        x = nx;
        z = nz;
        mx = vx;
        mz = vz;
        budget = 0;
      }
    }
    path = rest;
  }
  const moved = Math.hypot(x - state.x, z - state.z);
  const speed = damp(state.speed, moved > 0 ? 1 : 0, SPEED_DAMPING, dt);
  return { level: state.level, x, z, heading: turn(state.heading, mx, mz, dt), speed: speed < 1e-3 ? 0 : speed, distance: state.distance + moved, path };
}

/**
 * One reduced-motion step (Requirement 8.4): move REDUCED_STEP at once in the key direction, or as
 * far along it as stays walkable, and face that way at once. No walk blend.
 */
export function stepOnce(state: Walker, input: WalkInput): Walker {
  if (input.dx === 0 && input.dz === 0) return state;
  const len = Math.hypot(input.dx, input.dz);
  const ux = input.dx / len;
  const uz = input.dz / len;
  let reach = 0;
  for (let d = SAMPLE_STEP; d <= REDUCED_STEP + 1e-9; d += SAMPLE_STEP) {
    if (!walkablePoint(state.level, state.x + ux * d, state.z + uz * d)) break;
    reach = d;
  }
  const x = state.x + ux * reach;
  const z = state.z + uz * reach;
  return { ...state, x, z, heading: turn(state.heading, input.dx, input.dz, 0), speed: 0, distance: state.distance + reach, path: [] };
}

/** Put the Walker on a new point at once (a Portal, a reduced-motion click, a room button). */
export function placeWalker(state: Walker, p: NavPoint): Walker {
  return { ...state, level: p.level, x: p.x, z: p.z, path: [] };
}

// ---- Footsteps ----

/** The floor under each room, named as the sound engine names its footstep surfaces. */
export const FLOOR_SURFACE: Readonly<Record<StageRoomId, "wood" | "tile" | "carpet" | "grass" | "concrete">> = {
  kitchen: "tile",
  bathroom: "tile",
  livingRoom: "carpet",
  bedroom: "carpet",
  frontDoor: "wood",
  garage: "concrete",
  basement: "concrete",
  yard: "grass",
};

/** Distance between two footfalls: one per leg, half a stride. */
export const FOOTSTEP_DISTANCE = 0.45;

/** The number of footfalls completed after walking `distance` (a step sound plays whenever it grows). */
export function footfallsAt(distance: number): number {
  return Number.isFinite(distance) && distance > 0 ? Math.floor(distance / FOOTSTEP_DISTANCE) : 0;
}

// ---- Search_Spots ----

export interface SpotInput {
  readonly id: string;
  readonly room: StageRoomId;
  readonly at?: FloorPoint;
}
export interface PlacedSpot extends NavPoint {
  readonly id: string;
  readonly room: StageRoomId;
}

/** Default floor positions of the 16 Search_Spots of the Showtime Search_Spot_Map, next to their Props. */
export const SPOT_ANCHORS: Readonly<Record<string, FloorPoint>> = {
  pantry: { x: 7.85, z: -3.75 },
  junkDrawer: { x: 5.25, z: -3.75 },
  petCorner: { x: 5.0, z: -0.8 },
  hallShelf: { x: 10.35, z: -3.6 },
  hallCloset: { x: 9.55, z: -2.9 },
  chargingShelf: { x: 3.6, z: -3.95 },
  blanketBasket: { x: 1.5, z: -3.5 },
  bedsideTable: { x: 2.4, z: -3.95 },
  dresser: { x: 4.3, z: -3.9 },
  deskDrawer: { x: 2.4, z: -1.5 },
  medicineCabinet: { x: 7.85, z: -3.9 },
  underSink: { x: 5.9, z: -3.3 },
  toolWall: { x: 14.6, z: -4.25 },
  car: { x: 13.7, z: -1.3 },
  basementShelves: { x: 3.4, z: -3.95 },
  gardenShed: { x: 20.3, z: -1.4 },
};

/** Where the family stands in a room by default: centered, near the open front. */
export function stageMarkOf(room: StageRoomId): NavPoint {
  const b = ROOM_BOXES[room];
  return { level: levelOfRoom(room), x: (b.min.x + b.max.x) / 2, z: Math.min(b.max.z, 0) - 1 };
}

/**
 * Requirement 11.5: the given position, else the default anchor of the spot id, else the room's
 * center; moved to the nearest walkable point of the same room. Null when the room has none nearby.
 */
export function spotPosition(grid: NavGrid, spot: SpotInput): PlacedSpot | null {
  const level = levelOfRoom(spot.room);
  const b = ROOM_BOXES[spot.room];
  const wanted = spot.at ?? SPOT_ANCHORS[spot.id] ?? { x: (b.min.x + b.max.x) / 2, z: (b.min.z + Math.min(0, b.max.z)) / 2 };
  const p = nearestWalkable(grid, { level, x: wanted.x, z: wanted.z }, 2);
  if (p === null || roomAt(level, p.x, p.z) !== spot.room) return null;
  return { ...p, id: spot.id, room: spot.room };
}

/** The Near_Spot: the closest spot on the Player's Level within `radius`, or null (Requirement 11.2). */
export function nearSpot(spots: readonly PlacedSpot[], p: NavPoint, radius: number = NEAR_RADIUS): string | null {
  let best: string | null = null;
  let bestD = radius;
  for (const s of spots) {
    if (s.level !== p.level) continue;
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d <= bestD) {
      bestD = d;
      best = s.id;
    }
  }
  return best;
}
