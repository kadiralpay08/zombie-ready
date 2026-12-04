// Camera_Zones of Walk_Mode (third-person round 3, Requirement 24): every Stage_Room has one or two
// zones along x, each with a framing that shows the zone's floor, the Player and the Search_Spots,
// and the sightline lifts that keep walls out of the way. Pure: no DOM, no three, deterministic.
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
import { CAMERA_FOV_DEG } from "./camera.ts";
import type { CameraTarget } from "./camera.ts";
import { ROOM_BOXES, LIFTABLE_WALLS, boxCorners, cutawayForRooms, floorWallId, segmentCrossesBoxXYZ } from "./house-layout.ts";
import type { LiftableWallId, RoomBox, Vec3 } from "./house-layout.ts";
import { doorwayXs, levelOfRoom } from "./navigation.ts";

/** Yaw and pitch of the walk camera, degrees (the values of Requirement 9.1, kept here as the single source). */
export const WALK_YAW_DEG = 32;
export const WALK_PITCH_DEG = 34;
/** Rooms wider than this get two zones. */
export const TWO_ZONE_MIN_WIDTH = 4.2;
/** The Player must be this far past the border before the zone changes (no flicker at the edge). */
export const ZONE_MARGIN = 0.35;
/** One Q or E press turns the camera this far, at most one step either way. */
export const YAW_NUDGE_DEG = 45;
/** Extra room around the framed zone. */
export const ZONE_FRAME_MARGIN = 1.12;
/** Height of the framed zone above its floor: tall enough for the Player's head and the Props. */
export const ZONE_HEIGHT = 2.3;
/** Smallest distance between the camera and the nearest corner of the framed box. */
const MIN_CLEARANCE = 1.6;
/** The camera eases to a new zone within this time (Requirement 24.2). */
export const ZONE_EASE_MS = 600;

export interface CameraZone {
  readonly id: string;
  readonly room: StageRoomId;
  /** The zone covers x0 <= x < x1 on the floor of the room. */
  readonly x0: number;
  readonly x1: number;
}

export interface ZoneSpot {
  readonly x: number;
  readonly z: number;
}

const RAD = Math.PI / 180;

/** The one or two Camera_Zones of a room, left to right. */
export function zonesOf(room: StageRoomId): readonly CameraZone[] {
  const b = ROOM_BOXES[room];
  if (b.max.x - b.min.x <= TWO_ZONE_MIN_WIDTH) return [{ id: `${room}:all`, room, x0: b.min.x, x1: b.max.x }];
  const mid = (b.min.x + b.max.x) / 2;
  return [
    { id: `${room}:left`, room, x0: b.min.x, x1: mid },
    { id: `${room}:right`, room, x0: mid, x1: b.max.x },
  ];
}

/**
 * The zone for a Player at `x`. With `current`, the zone only changes once the Player is ZONE_MARGIN
 * past the border; the result is always one of the room's zones.
 */
export function zoneAt(room: StageRoomId, x: number, current?: CameraZone | null): CameraZone {
  const zones = zonesOf(room);
  const first = zones[0] as CameraZone;
  if (current && current.room === room && zones.some((z) => z.id === current.id)) {
    if (x >= current.x0 - ZONE_MARGIN && x < current.x1 + ZONE_MARGIN) return current;
  }
  return zones.find((z) => x >= z.x0 && x < z.x1) ?? (x < first.x0 ? first : (zones[zones.length - 1] as CameraZone));
}

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

/** The box of a zone: its floor strip across the whole depth of the room, up to ZONE_HEIGHT. */
export function zoneBox(zone: CameraZone, spots: readonly ZoneSpot[] = []): RoomBox {
  const b = ROOM_BOXES[zone.room];
  let x0 = zone.x0;
  let x1 = zone.x1;
  for (const s of spots) {
    if (s.x >= zone.x0 - ZONE_MARGIN && s.x < zone.x1 + ZONE_MARGIN) {
      x0 = Math.min(x0, s.x - 0.4);
      x1 = Math.max(x1, s.x + 0.4);
    }
  }
  return { min: { x: Math.max(x0, b.min.x), y: b.min.y, z: b.min.z }, max: { x: Math.min(x1, b.max.x), y: b.min.y + ZONE_HEIGHT, z: Math.min(b.max.z, 0.3) } };
}

/** Unit vector from the target toward the camera. */
export function walkDirection(yawDeg: number, pitchDeg: number = WALK_PITCH_DEG): Vec3 {
  const yaw = yawDeg * RAD;
  const pitch = pitchDeg * RAD;
  return { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
}

/**
 * The framing of a zone for an aspect: the camera looks at the center of the zone box from the walk
 * angle (plus a yaw nudge) at the smallest distance that keeps all eight corners in view, so the
 * floor ahead, the back wall and the room's spots are in the picture wherever the Player stands in it.
 */
export function zoneFraming(zone: CameraZone, aspect: number, spots: readonly ZoneSpot[] = [], nudgeDeg = 0): CameraTarget {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const box = zoneBox(zone, spots);
  const target: Vec3 = { x: (box.min.x + box.max.x) / 2, y: box.min.y + ZONE_HEIGHT * 0.4, z: (box.min.z + box.max.z) / 2 };
  const toCamera = walkDirection(WALK_YAW_DEG + nudgeDeg);
  const forward = { x: -toCamera.x, y: -toCamera.y, z: -toCamera.z };
  const right = norm(cross(forward, { x: 0, y: 1, z: 0 }));
  const up = cross(right, forward);
  const tanV = Math.tan((CAMERA_FOV_DEG * RAD) / 2);
  const tanH = tanV * a;
  let distance = 0;
  for (const corner of boxCorners(box)) {
    const rel = sub(corner, target);
    const depth = dot(rel, forward);
    const fit = Math.max((Math.abs(dot(rel, right)) * ZONE_FRAME_MARGIN) / tanH, (Math.abs(dot(rel, up)) * ZONE_FRAME_MARGIN) / tanV);
    distance = Math.max(distance, fit - depth, MIN_CLEARANCE - depth);
  }
  return { target, position: { x: target.x + toCamera.x * distance, y: target.y + toCamera.y * distance, z: target.z + toCamera.z * distance } };
}

/**
 * The Lifted_Walls while the Player is in `room` and the camera is at `eye`: the Cutaway of the room
 * (its structural lifts) plus every Liftable_Wall a segment from the eye to one of `points` crosses.
 * The room's own floor group (floor, back wall and Props) is never lifted. Sorted ids.
 */
export function walkCutaway(room: StageRoomId, eye: Vec3, points: readonly Vec3[], aspect: number): readonly LiftableWallId[] {
  const lifter = new WallLifter();
  for (const p of points) lifter.addPoint(p.x, p.y, p.z);
  return lifter.compute(room, aspect, eye.x, eye.y, eye.z);
}

/** Most points a WallLifter tests per frame. */
const LIFTER_MAX_POINTS = 48;

/**
 * Which Liftable_Walls the walk view must hide (game step 3). A wall is hidden when the Cutaway of the
 * Player's room lifts it, or when a segment from the camera to any watched point (the Player, the floor
 * ahead, the room's Search_Spots and corners) runs through it. The room's own floor group (its floor
 * and Props) is never hidden. Every frame the same few segment-box tests run on plain numbers and
 * typed arrays, so nothing is allocated; a new id list is made only when the set of hidden walls changes.
 */
export class WallLifter {
  private readonly points = new Float64Array(LIFTER_MAX_POINTS * 3);
  private count = 0;
  private readonly baseMask = new Uint8Array(LIFTABLE_WALLS.length);
  private readonly mask = new Uint8Array(LIFTABLE_WALLS.length);
  private readonly last = new Uint8Array(LIFTABLE_WALLS.length);
  private readonly order: readonly number[];
  private baseKey = "";
  private ownFloor = -1;
  private ids: readonly LiftableWallId[] = [];
  private keep: readonly number[] = [];

  constructor() {
    this.order = LIFTABLE_WALLS.map((_, i) => i).sort((a, b) => ((LIFTABLE_WALLS[a]?.id ?? "") < (LIFTABLE_WALLS[b]?.id ?? "") ? -1 : 1));
    this.last.fill(2);
  }

  /** Forget the watched points (call at the start of a frame). */
  clearPoints(): void {
    this.count = 0;
  }

  /** Walls that stay shown whatever the sightline says (the door frame of a nearby exit); call each frame. */
  keepVisible(ids: readonly LiftableWallId[]): void {
    this.keep = ids.map((id) => LIFTABLE_WALLS.findIndex((w) => w.id === id)).filter((i) => i >= 0);
  }

  /** Watch a point: the camera must see it. */
  addPoint(x: number, y: number, z: number): void {
    if (this.count >= LIFTER_MAX_POINTS) return;
    const i = this.count * 3;
    this.points[i] = x;
    this.points[i + 1] = y;
    this.points[i + 2] = z;
    this.count++;
  }

  /** Watch the eight corners of a box (a Prop, for example). */
  addBox(b: RoomBox): void {
    for (let i = 0; i < 8; i++) this.addPoint(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
  }

  /** The hidden walls (sorted ids) for the camera at (ex, ey, ez); the same array while the set does not change. */
  compute(room: StageRoomId, aspect: number, ex: number, ey: number, ez: number): readonly LiftableWallId[] {
    const key = `${room}@${aspect}`;
    if (key !== this.baseKey) {
      this.baseKey = key;
      this.baseMask.fill(0);
      const base = cutawayForRooms([room], aspect);
      LIFTABLE_WALLS.forEach((wall, i) => {
        if (base.includes(wall.id)) this.baseMask[i] = 1;
      });
      this.ownFloor = LIFTABLE_WALLS.findIndex((w) => w.id === floorWallId(room));
    }
    this.mask.set(this.baseMask);
    for (let w = 0; w < LIFTABLE_WALLS.length; w++) {
      if (this.mask[w] === 1) continue;
      const box = (LIFTABLE_WALLS[w] as (typeof LIFTABLE_WALLS)[number]).box;
      for (let p = 0; p < this.count; p++) {
        const i = p * 3;
        if (segmentCrossesBoxXYZ(ex, ey, ez, this.points[i] as number, this.points[i + 1] as number, this.points[i + 2] as number, box)) {
          this.mask[w] = 1;
          break;
        }
      }
    }
    if (this.ownFloor >= 0) this.mask[this.ownFloor] = 0;
    for (const k of this.keep) this.mask[k] = 0;
    let changed = false;
    for (let w = 0; w < this.mask.length; w++) {
      if (this.mask[w] !== this.last[w]) {
        changed = true;
        break;
      }
    }
    if (changed) {
      this.last.set(this.mask);
      this.ids = this.order.filter((i) => this.mask[i] === 1).map((i) => (LIFTABLE_WALLS[i] as (typeof LIFTABLE_WALLS)[number]).id);
    }
    return this.ids;
  }
}

// ---- The continuous follow (game camera step): no zone snaps ----

/** The yaw swing of the follow camera across a room, degrees: +edge at the room's left edge, -edge at its right edge. */
export const FOLLOW_YAW_EDGE_DEG = 35;
/** Critical-damping smooth time of the camera target, seconds (Requirement: about 0.3 to 0.4 s). */
export const FOLLOW_TARGET_SMOOTH_S = 0.3;
/** Smooth time of the yaw swing and the distance, seconds. */
export const FOLLOW_YAW_SMOOTH_S = 0.4;
/** The framed window slides along the room; it is never wider than this (two zones used to cover wide rooms). */
export const FOLLOW_WINDOW_WIDTH = TWO_ZONE_MIN_WIDTH;

const smoothstep = (t: number): number => t * t * (3 - 2 * t);

/**
 * The yaw of the follow camera for a Player at `x` in `room`, degrees: +FOLLOW_YAW_EDGE_DEG at the
 * left edge of the room, 0 in the middle, -FOLLOW_YAW_EDGE_DEG at the right edge, eased in between.
 */
export function followYawDeg(room: StageRoomId, x: number): number {
  const b = ROOM_BOXES[room];
  const t = Math.min(1, Math.max(0, (x - b.min.x) / (b.max.x - b.min.x || 1)));
  return FOLLOW_YAW_EDGE_DEG * (1 - 2 * smoothstep(t));
}

/** Where the follow camera wants to be, as numbers (so a frame allocates nothing): look-at point, yaw and distance. */
export interface FollowGoal {
  tx: number;
  ty: number;
  tz: number;
  yawDeg: number;
  distance: number;
}

export const newFollowGoal = (): FollowGoal => ({ tx: 0, ty: 0, tz: 0, yawDeg: 0, distance: 0 });

/**
 * The follow goal for a Player at `x` in `room` (writes `out`, returns it). The look-at point is the
 * center of a window of the room that slides with the Player; the yaw swings with the Player's place
 * in the room (plus the manual nudge); the distance is the smallest that keeps the window in view.
 */
export function followGoalInto(out: FollowGoal, room: StageRoomId, x: number, aspect: number, nudgeDeg = 0): FollowGoal {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const b = ROOM_BOXES[room];
  const w = Math.min(FOLLOW_WINDOW_WIDTH, b.max.x - b.min.x);
  const x0 = Math.min(Math.max(x - w / 2, b.min.x), b.max.x - w);
  const x1 = x0 + w;
  const z1 = Math.min(b.max.z, 0.3);
  const y1 = b.min.y + ZONE_HEIGHT;
  out.tx = (x0 + x1) / 2;
  out.ty = b.min.y + ZONE_HEIGHT * 0.4;
  out.tz = (b.min.z + z1) / 2;
  out.yawDeg = followYawDeg(room, x) + nudgeDeg;
  const yaw = out.yawDeg * RAD;
  const pitch = WALK_PITCH_DEG * RAD;
  // Unit vector toward the camera (cx, cy, cz); the view looks along its opposite (fx, fy, fz).
  const cx = Math.sin(yaw) * Math.cos(pitch);
  const cy = Math.sin(pitch);
  const cz = Math.cos(yaw) * Math.cos(pitch);
  const fx = -cx;
  const fy = -cy;
  const fz = -cz;
  const rl = Math.hypot(fz, fx) || 1;
  const rx = -fz / rl;
  const rz = fx / rl;
  const ux = -rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy;
  const tanV = Math.tan((CAMERA_FOV_DEG * RAD) / 2);
  const tanH = tanV * a;
  let distance = 0;
  for (let i = 0; i < 8; i++) {
    const dx = (i & 1 ? x1 : x0) - out.tx;
    const dy = (i & 2 ? y1 : b.min.y) - out.ty;
    const dz = (i & 4 ? z1 : b.min.z) - out.tz;
    const depth = dx * fx + dy * fy + dz * fz;
    const fit = Math.max((Math.abs(dx * rx + dz * rz) * ZONE_FRAME_MARGIN) / tanH, (Math.abs(dx * ux + dy * uy + dz * uz) * ZONE_FRAME_MARGIN) / tanV);
    distance = Math.max(distance, fit - depth, MIN_CLEARANCE - depth);
  }
  out.distance = distance;
  return out;
}

/** The camera position of a follow state (writes `out`, returns it). */
export function followEyeInto(out: { x: number; y: number; z: number }, tx: number, ty: number, tz: number, yawDeg: number, distance: number): { x: number; y: number; z: number } {
  const yaw = yawDeg * RAD;
  const pitch = WALK_PITCH_DEG * RAD;
  out.x = tx + Math.sin(yaw) * Math.cos(pitch) * distance;
  out.y = ty + Math.sin(pitch) * distance;
  out.z = tz + Math.cos(yaw) * Math.cos(pitch) * distance;
  return out;
}

/** A critically damped follower (the SmoothDamp spring): arrives in about `smoothTimeS` without overshoot. */
export class SmoothValue {
  value: number;
  velocity = 0;
  constructor(value = 0) {
    this.value = value;
  }

  /** Move toward `goal` over `dtMs`; returns the new value. */
  step(goal: number, smoothTimeS: number, dtMs: number): number {
    const dt = Math.max(0, dtMs) / 1000;
    if (dt === 0) return this.value;
    const omega = 2 / Math.max(1e-4, smoothTimeS);
    const x = omega * dt;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = this.value - goal;
    const temp = (this.velocity + omega * change) * dt;
    this.velocity = (this.velocity - omega * temp) * decay;
    this.value = goal + (change + temp) * decay;
    return this.value;
  }

  /** Jump to `value` and stop. */
  set(value: number): void {
    this.value = value;
    this.velocity = 0;
  }

  /** True when the value is within `eps` of `goal` and nearly still. */
  settledAt(goal: number, eps: number): boolean {
    return Math.abs(this.value - goal) < eps && Math.abs(this.velocity) < eps;
  }
}
// ---- Exits: the doorway walls of a room (last round) ----

/** How close to a doorway the Player keeps its wall and door frame shown, world units. */
export const EXIT_NEAR_RADIUS = 1.5;
/** The depth of the doorway's middle, where the floor marker and the distance are measured. */
const EXIT_Z = -0.9;
/** The marker lies this far inside the room from the doorway wall. */
const EXIT_MARKER_INSET = 0.55;

export interface RoomExit {
  /** The partition that holds the doorway. */
  readonly wall: LiftableWallId;
  /** The doorway's middle on the floor. */
  readonly doorX: number;
  readonly doorZ: number;
  /** Where the glowing floor marker lies, inside the room. */
  readonly markerX: number;
  readonly markerZ: number;
}

/** The doorways out of a room, to its left and right neighbours on the same floor. */
export function roomExits(room: StageRoomId): readonly RoomExit[] {
  const level = levelOfRoom(room);
  const b = ROOM_BOXES[room];
  const out: RoomExit[] = [];
  for (const wall of LIFTABLE_WALLS) {
    if (wall.kind !== "partition" || wall.ownerRoom === null) continue;
    const owner = ROOM_BOXES[wall.ownerRoom];
    const x = owner.min.x;
    if (!doorwayXs(level).includes(x)) continue;
    if (wall.ownerRoom === room) out.push({ wall: wall.id, doorX: x, doorZ: EXIT_Z, markerX: x + EXIT_MARKER_INSET, markerZ: EXIT_Z });
    else if (Math.abs(b.max.x - x) < 1e-6 && owner.min.y === b.min.y) out.push({ wall: wall.id, doorX: x, doorZ: EXIT_Z, markerX: x - EXIT_MARKER_INSET, markerZ: EXIT_Z });
  }
  return out;
}

/** The doorway walls within `radius` of a floor point of `room`: they stay shown so the way out can be seen. */
export function nearbyExitWalls(room: StageRoomId, x: number, z: number, radius: number = EXIT_NEAR_RADIUS): readonly LiftableWallId[] {
  return roomExits(room)
    .filter((e) => Math.hypot(e.doorX - x, e.doorZ - z) <= radius)
    .map((e) => e.wall);
}
