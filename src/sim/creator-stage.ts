// The Creator_Stage rules (game mode, lane C): where the family stands on the front lawn in front of the
// front door, where the character-select camera looks, and the paths a member takes when they walk out of
// the door or off to the gate. Pure: no DOM, no three.js, so Vitest can check it in Node.
// Axes follow src/sim/house-layout.ts: x along the front, y up, z toward the original viewer. The street side
// of the house (its door, porch and lawn) is at negative z; figures there face the street camera.
import { HOUSE_DEPTH, WALL_THICKNESS } from "./house-layout.ts";
import { CAMERA_FOV_DEG } from "./camera.ts";

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** The outer face of the street-side wall: the front door is in it. */
export const FACADE_Z = -(HOUSE_DEPTH + WALL_THICKNESS);
/** Door center x and the walk to the gate (the same x as src/ui/three/art/exterior.ts and street.ts). */
export const DOOR_X = 9.8;
/** Top of the porch deck and of the lawn (exterior.ts: PORCH.top and LAWN_Y). */
export const PORCH_Y = 0;
export const LAWN_Y = -0.45;
/** The porch's street-side edge and the two steps below it (0.25 deep each). */
export const PORCH_EDGE_Z = -6.35;
export const STEP_DEPTH = 0.25;
/** The picket fence and its gate: the street side of the lawn. */
export const GATE_Z = -8.8;
/** The row of members stands on the lawn at this z. */
export const ROW_Z = -7.55;
/** Space between two members of the row (world units), and the least space a crowded row keeps. */
export const ROW_SPACING = 0.8;
export const ROW_SPACING_MIN = 0.55;
/** A row is at most this wide (spacing shrinks to fit). */
export const ROW_MAX_WIDTH = 6.4;
/** Where a pet stands relative to the row: a little closer to the camera. */
export const PET_Z_OFFSET = -0.25;

/** Walking speed in world units per second, and the longest walk (ms): a walk never takes longer. */
export const WALK_SPEED = 4.2;
export const WALK_MAX_MS = 1400;
/** The pan of the character-select camera between two members (600 ms or less, Art_Addendum). */
export const SELECT_PAN_MS = 520;

export interface SlotPlace {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * The places of `count` members on the lawn, left to right as seen from the street, centered in front of the
 * door. `kinds` says which members are pets (they stand a little forward).
 */
export function rowSlots(kinds: readonly ("survivor" | "pet")[]): SlotPlace[] {
  const n = kinds.length;
  const spacing = n <= 1 ? 0 : Math.max(ROW_SPACING_MIN, Math.min(ROW_SPACING, ROW_MAX_WIDTH / (n - 1)));
  // Seen from the street (looking toward +z) screen-right is world -x, so slot 0 is the largest x.
  return kinds.map((kind, i) => ({
    x: DOOR_X + ((n - 1) / 2 - i) * spacing,
    y: LAWN_Y,
    z: ROW_Z + (kind === "pet" ? PET_Z_OFFSET : 0),
  }));
}

/** The path of a member who walks out of the front door and down the steps to `to` on the lawn. */
export function walkOutPath(to: SlotPlace): Vec3[] {
  return [
    { x: DOOR_X, y: PORCH_Y, z: FACADE_Z - 0.15 },
    { x: DOOR_X, y: PORCH_Y, z: PORCH_EDGE_Z + 0.05 },
    { x: DOOR_X, y: PORCH_Y - 0.15, z: PORCH_EDGE_Z - STEP_DEPTH },
    { x: DOOR_X, y: LAWN_Y, z: PORCH_EDGE_Z - 2 * STEP_DEPTH - 0.1 },
    { x: to.x, y: to.y, z: to.z },
  ];
}

/** The path of a member who walks off to the gate on the street side and leaves. */
export function walkOffPath(from: Vec3): Vec3[] {
  return [from, { x: DOOR_X, y: LAWN_Y, z: from.z }, { x: DOOR_X, y: LAWN_Y, z: GATE_Z - 0.4 }];
}

export function pathLength(path: readonly Vec3[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] as Vec3;
    const b = path[i] as Vec3;
    total += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  return total;
}

/** How long a walk along `path` takes: at the walking speed, never more than WALK_MAX_MS. */
export function walkDuration(path: readonly Vec3[]): number {
  return Math.min(WALK_MAX_MS, (pathLength(path) / WALK_SPEED) * 1000);
}

export interface PathPoint {
  readonly at: Vec3;
  /** Heading along the path in radians (0 faces +z), for the figure's turn while walking. */
  readonly heading: number;
  readonly done: boolean;
}

/** The point `elapsedMs` into a walk of `durationMs` along `path` (constant speed, so a capped walk is a faster walk). */
export function pathAt(path: readonly Vec3[], elapsedMs: number, durationMs: number): PathPoint {
  const first = path[0] as Vec3;
  const last = path[path.length - 1] as Vec3;
  const total = pathLength(path);
  if (total <= 0 || durationMs <= 0 || elapsedMs >= durationMs) return { at: last, heading: headingOf(path, path.length - 2), done: true };
  let left = (Math.max(0, elapsedMs) / durationMs) * total;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] as Vec3;
    const b = path[i] as Vec3;
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (left <= len || i === path.length - 1) {
      const k = len === 0 ? 1 : Math.min(1, left / len);
      return {
        at: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k },
        heading: headingOf(path, i - 1),
        done: false,
      };
    }
    left -= len;
  }
  return { at: first, heading: 0, done: false };
}

function headingOf(path: readonly Vec3[], i: number): number {
  const a = path[Math.max(0, i)] as Vec3;
  const b = path[Math.min(path.length - 1, Math.max(0, i) + 1)] as Vec3;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  return dx === 0 && dz === 0 ? 0 : Math.atan2(dx, dz);
}

/** Yaw (radians, 0 faces +z) that turns a figure at (x, z) toward a camera at (cx, cz), then a little toward the door's middle for a three-quarter look. */
export function facingYaw(x: number, z: number, cx: number, cz: number): number {
  const toCamera = Math.atan2(cx - x, cz - z);
  const toDoor = Math.atan2(DOOR_X - x, FACADE_Z - z);
  const turn = Math.atan2(Math.sin(toDoor - toCamera), Math.cos(toDoor - toCamera));
  return toCamera + Math.max(-0.35, Math.min(0.35, turn * 0.25));
}

// ---- camera ---------------------------------------------------------------------------------------------

export interface CameraGoal {
  readonly position: Vec3;
  readonly target: Vec3;
}

/** Yaw (away from straight on, toward the porch lamp side) and pitch of the low three-quarter select view, in degrees. */
export const SELECT_YAW_DEG = 24;
export const SELECT_PITCH_DEG = 19;
/** Height of the point the camera looks at above the member's feet. */
export const SELECT_LOOK_HEIGHT = 0.62;
/** How much of the view width the camera wants around the selected member: about three members. */
export const SELECT_VIEW_WIDTH = 5;
/** On a tall, narrow view (a phone) the camera wants fewer members across. */
export const SELECT_VIEW_WIDTH_NARROW = 2.8;
export const SELECT_MIN_DISTANCE = 7;
export const SELECT_MAX_DISTANCE = 15;
/** The height a member and their glow need in the view (world units). */
export const SELECT_FIT_HEIGHT = 1.6;

export interface HudInset {
  /** Fraction of the view width a side panel covers (0 on phones). */
  readonly side: number;
  /** Fraction of the view height a bottom sheet and the member row cover. */
  readonly bottom: number;
  /** Fraction of the view height the top bar covers (0 when absent). */
  readonly top?: number;
}

/** What the HUD covers at this viewport: a side panel on desktop (900 px and wider), a bottom sheet on phones. */
export function hudInsetFor(width: number): HudInset {
  return width >= 900 ? { side: 0.3, bottom: 0.16 } : { side: 0, bottom: 0.55 };
}

const RAD = Math.PI / 180;

/**
 * The character-select camera for a member standing at `focus`. It looks at the member from the street side,
 * a little to the right (yaw), a little above (pitch). The look-at point is shifted so the member sits in the
 * middle of the part of the view that the HUD leaves free.
 */
export function selectCamera(focus: Vec3, aspect: number, inset: HudInset): CameraGoal {
  const tan = Math.tan((CAMERA_FOV_DEG * RAD) / 2);
  const wanted = aspect >= 1.2 ? SELECT_VIEW_WIDTH : SELECT_VIEW_WIDTH_NARROW;
  const top = inset.top ?? 0;
  const free = Math.max(0.12, 1 - top - inset.bottom);
  // Back off until a member (about 1.6 units tall with the glow) fits in 80 percent of the free height, but never past MAX.
  const forHeight = SELECT_FIT_HEIGHT / (0.8 * free * 2 * tan);
  const distance = Math.min(SELECT_MAX_DISTANCE, Math.max(SELECT_MIN_DISTANCE, wanted / (2 * tan * Math.max(0.3, aspect)), forHeight));
  const yaw = SELECT_YAW_DEG * RAD;
  const pitch = SELECT_PITCH_DEG * RAD;
  const look: Vec3 = { x: focus.x, y: focus.y + SELECT_LOOK_HEIGHT, z: focus.z };
  // Direction from the look-at point to the camera: toward the street (-z), turned by the yaw toward +x.
  const out: Vec3 = { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
  // Camera right (screen right) and up, from forward = -out.
  const forward = { x: -out.x, y: -out.y, z: -out.z };
  const rlen = Math.hypot(forward.z, forward.x) || 1;
  const right = { x: -forward.z / rlen, y: 0, z: forward.x / rlen };
  const up = {
    x: right.y * forward.z - right.z * forward.y,
    y: right.z * forward.x - right.x * forward.z,
    z: right.x * forward.y - right.y * forward.x,
  };
  // Visible size at the target's distance.
  const viewH = 2 * distance * tan;
  const viewW = viewH * Math.max(0.3, aspect);
  // The free area's center is off the view center by half the HUD's share: the member should appear there.
  const dx = (inset.side / 2) * viewW; // the member appears left of center, so the camera looks right of them
  const dy = ((inset.bottom - top) / 2) * viewH; // the free area's center is above (bottom HUD) or below (top bar) the view center
  const shifted: Vec3 = {
    x: look.x + right.x * dx - up.x * dy,
    y: look.y + right.y * dx - up.y * dy,
    z: look.z + right.z * dx - up.z * dy,
  };
  return {
    target: shifted,
    position: { x: shifted.x + out.x * distance, y: shifted.y + out.y * distance, z: shifted.z + out.z * distance },
  };
}

/** Smooth step with an ease-in-out curve on [0, 1]. */
export function easeInOut(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
}

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const lerp3 = (a: Vec3, b: Vec3, k: number): Vec3 => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });

/** The camera `elapsedMs` into a pan from `from` to `to` that lasts `durationMs` (an instant cut when it is 0 or less). */
export function panAt(from: CameraGoal, to: CameraGoal, elapsedMs: number, durationMs: number): CameraGoal {
  if (durationMs <= 0 || elapsedMs >= durationMs) return to;
  const k = easeInOut(elapsedMs / durationMs);
  return { position: lerp3(from.position, to.position, k), target: lerp3(from.target, to.target, k) };
}

// ---- spawn, remove and select motions (feel round 2) -------------------------------------------------------

/** A new member pops in with a scale bounce this long; a removed one shrinks away this long (600 ms or less). */
export const POP_MS = 450;
export const POOF_MS = 280;
/** A selected person waves, a selected pet hops, this long. */
export const GREET_MS = 520;

/** Scale of a figure `ms` into its pop-in: 0, overshoots to about 1.18 (stretch), settles at 1. */
export function popScale(ms: number): number {
  if (ms <= 0) return 0;
  if (ms >= POP_MS) return 1;
  const k = ms / POP_MS;
  // Back-out ease: 1 + c3 (k-1)^3 + c1 (k-1)^2 with c1 = 1.9.
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
}

/** Scale of a figure `ms` into its poof: a small squash-up, then it shrinks to 0. */
export function poofScale(ms: number): number {
  if (ms <= 0) return 1;
  if (ms >= POOF_MS) return 0;
  const k = ms / POOF_MS;
  return k < 0.2 ? 1 + 0.12 * (k / 0.2) : 1.12 * (1 - easeInOut((k - 0.2) / 0.8));
}

/** The greeting at `ms`: a side-to-side tilt in radians for a person (a wave), a height in world units for a pet (two hops). */
export function greetPose(kind: "survivor" | "pet", ms: number): { readonly tilt: number; readonly lift: number } {
  if (ms <= 0 || ms >= GREET_MS) return { tilt: 0, lift: 0 };
  const k = ms / GREET_MS;
  const fade = 1 - k;
  if (kind === "pet") return { tilt: 0, lift: Math.abs(Math.sin(k * Math.PI * 2)) * 0.22 * fade };
  return { tilt: Math.sin(k * Math.PI * 4) * 0.2 * fade, lift: Math.abs(Math.sin(k * Math.PI)) * 0.06 };
}

/** The camera goal moved `amount` (0 to 1) of the way toward a point: a small push-in on the selected member. */
export function nudgeToward(goal: CameraGoal, point: Vec3, amount: number): CameraGoal {
  return { target: goal.target, position: lerp3(goal.position, point, Math.min(0.2, Math.max(0, amount))) };
}
