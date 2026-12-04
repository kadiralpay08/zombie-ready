// The Hero_Camera for the Title_Screen (art-pass Requirement 11). Pure: no DOM, no three.
// A slow sway around the street-side front of the house (HERO_SWAY_DEG either side of the still yaw,
// one cycle per HERO_SWAY_MS) with a gentle crane between HERO_PITCH_MIN_DEG and HERO_PITCH_MAX_DEG,
// at one distance per aspect ratio that keeps the whole plot in view at every yaw of the sway. The
// house is seen closed, from the street: facade, porch, door, wreath and lit windows. Under the
// Reduced_Motion_Preference it returns one fixed still frame: the street-side three-quarter view,
// with the moon in the sky behind the house.
//
// Lane B: call heroCameraAt(performance.now() - start, width / height, reduced) each frame and set
// your PerspectiveCamera (CAMERA_FOV_DEG) to `position`, looking at `target`. Or use
// House3D.setView("hero"), which does this for you.
import { CAMERA_FOV_DEG, viewDirection } from "../../../sim/camera.ts";
import type { CameraTarget } from "../../../sim/camera.ts";
import { boxCenter, boxCorners } from "../../../sim/house-layout.ts";
import type { RoomBox, Vec3 } from "../../../sim/house-layout.ts";

/** One full sway cycle (left, back, right, back) takes seventy seconds. */
export const HERO_SWAY_MS = 70_000;
/** The sway starts from rest: its clock runs at zero speed and reaches full speed after this long. */
export const HERO_EASE_IN_MS = 1500;
/** Input freezes the sway; it carries on after this long without input. */
export const HERO_RESUME_MS = 4000;
/** The sway reaches this many degrees of yaw to either side of the still frame. */
export const HERO_SWAY_DEG = 26;
/** One crane cycle (pitch up and down). */
export const HERO_CRANE_MS = 41_000;
export const HERO_PITCH_MIN_DEG = 13;
export const HERO_PITCH_MAX_DEG = 19;
/**
 * The reduced-motion still: from the street side (yaw 180 is straight over the street, looking at
 * the facade), turned 32 degrees toward +x so the porch, the door and the moon share the frame.
 */
export const HERO_STILL_YAW_DEG = 148;
export const HERO_STILL_PITCH_DEG = 15;
/** Extra room around the plot: it fills at most 1 / HERO_MARGIN of the view. */
export const HERO_MARGIN = 1.06;
const SWAY_SAMPLES = 24;

/**
 * The house plot: the house with its roof and chimney, the basement and soil base, the yard, the
 * porch and the rear lawn down to the street (world units, axes of src/sim/house-layout.ts).
 */
export const PLOT_BOX: RoomBox = { min: { x: -0.8, y: -2.8, z: -8.8 }, max: { x: 22.4, y: 7.4, z: 1.3 } };
/** The point the hero camera looks at: the plot center, lowered a little toward the main floor. */
export const HERO_TARGET: Vec3 = { ...boxCenter(PLOT_BOX), y: 1.6 };

const RAD = Math.PI / 180;
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const scale = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const norm = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(a.x, a.y, a.z));

/** The camera basis for a view direction (from the target toward the camera). */
export function cameraBasis(toCamera: Vec3): { forward: Vec3; right: Vec3; up: Vec3 } {
  const forward = scale(norm(toCamera), -1);
  const right = norm(cross(forward, { x: 0, y: 1, z: 0 }));
  const up = cross(right, forward);
  return { forward, right, up };
}

/** The smallest distance that keeps every corner of `box` in view from (yaw, pitch) around `target`. */
export function fitDistance(box: RoomBox, target: Vec3, yawDeg: number, pitchDeg: number, aspect: number, margin = HERO_MARGIN): number {
  return fitDistanceAlong(box, target, viewDirection(yawDeg, pitchDeg), aspect, margin);
}

/** The same fit for a view direction (a unit vector from the target toward the camera). */
export function fitDistanceAlong(box: RoomBox, target: Vec3, toCamera: Vec3, aspect: number, margin = HERO_MARGIN): number {
  const { forward, right, up } = cameraBasis(toCamera);
  const tanV = Math.tan((CAMERA_FOV_DEG * RAD) / 2);
  const tanH = tanV * aspect;
  let d = 0;
  for (const corner of boxCorners(box)) {
    const rel = sub(corner, target);
    const depth = dot(rel, forward);
    d = Math.max(d, (Math.abs(dot(rel, right)) * margin) / tanH - depth, (Math.abs(dot(rel, up)) * margin) / tanV - depth);
  }
  return d;
}

const cleanAspect = (aspect: number): number => (Number.isFinite(aspect) && aspect > 0 ? aspect : 1);
const distanceCache = new Map<number, number>();

/** One distance per aspect ratio: the largest fit over every yaw of the sway and both crane ends. */
export function heroDistance(aspect: number): number {
  const a = cleanAspect(aspect);
  const key = Math.round(a * 1000);
  const hit = distanceCache.get(key);
  if (hit !== undefined) return hit;
  let d = fitDistance(PLOT_BOX, HERO_TARGET, HERO_STILL_YAW_DEG, HERO_STILL_PITCH_DEG, a);
  for (let i = 0; i <= SWAY_SAMPLES; i++) {
    const yaw = HERO_STILL_YAW_DEG - HERO_SWAY_DEG + (2 * HERO_SWAY_DEG * i) / SWAY_SAMPLES;
    for (const pitch of [HERO_PITCH_MIN_DEG, HERO_PITCH_MAX_DEG]) d = Math.max(d, fitDistance(PLOT_BOX, HERO_TARGET, yaw, pitch, a));
  }
  // The yaw samples are a couple of degrees apart; a small extra keeps the in-between angles inside too.
  const out = d * 1.03;
  if (distanceCache.size > 256) distanceCache.clear();
  distanceCache.set(key, out);
  return out;
}

/**
 * The sway clock for the time since the sway began: the speed grows from 0 to 1 over HERO_EASE_IN_MS
 * (so the camera does not jump into its drift), then the clock runs at full speed with no step.
 */
export function heroClock(sinceMs: number): number {
  const t = Number.isFinite(sinceMs) ? Math.max(0, sinceMs) : 0;
  if (t >= HERO_EASE_IN_MS) return HERO_EASE_IN_MS / 2 + (t - HERO_EASE_IN_MS);
  return (t * t) / (2 * HERO_EASE_IN_MS);
}

/** Yaw and pitch of the hero camera at a time (degrees). */
export function heroAngles(timeMs: number, reduced: boolean): { yaw: number; pitch: number } {
  if (reduced) return { yaw: HERO_STILL_YAW_DEG, pitch: HERO_STILL_PITCH_DEG };
  const t = Number.isFinite(timeMs) ? Math.max(0, timeMs) : 0;
  // Starts at the still yaw and sways gently to both sides.
  const yaw = HERO_STILL_YAW_DEG + HERO_SWAY_DEG * Math.sin((2 * Math.PI * t) / HERO_SWAY_MS);
  // Starts at the still pitch and cranes gently between the two limits.
  const mid = (HERO_PITCH_MIN_DEG + HERO_PITCH_MAX_DEG) / 2;
  const amp = (HERO_PITCH_MAX_DEG - HERO_PITCH_MIN_DEG) / 2;
  const start = Math.asin((HERO_STILL_PITCH_DEG - mid) / amp);
  const pitch = mid + amp * Math.sin(start + (2 * Math.PI * t) / HERO_CRANE_MS);
  return { yaw, pitch };
}

/** The hero camera position and target at a time in milliseconds (Requirements 11.1 to 11.3). */
export function heroCameraAt(timeMs: number, aspect: number, reduced: boolean): CameraTarget {
  const { yaw, pitch } = heroAngles(timeMs, reduced);
  const d = heroDistance(aspect);
  const dir = viewDirection(yaw, pitch);
  return { target: HERO_TARGET, position: { x: HERO_TARGET.x + dir.x * d, y: HERO_TARGET.y + dir.y * d, z: HERO_TARGET.z + dir.z * d } };
}

/**
 * The street-side view of the Art_Gallery's "Exterior" button: from the far side of the street,
 * between two neighbor houses, looking up at the porch and the front door.
 */
export const EXTERIOR_VIEW: CameraTarget = { position: { x: 13.6, y: 6.2, z: -18.2 }, target: { x: 9.2, y: 1.8, z: -6.0 } };

/**
 * The Exterior view for an aspect ratio: the same direction as EXTERIOR_VIEW, pulled back along that
 * direction just far enough to keep the whole plot in view. Wide aspects keep the authored distance.
 */
export function exteriorCameraAt(aspect: number): CameraTarget {
  const { target, position } = EXTERIOR_VIEW;
  const offset = sub(position, target);
  const base = Math.hypot(offset.x, offset.y, offset.z);
  const toCamera = scale(offset, 1 / base);
  const d = Math.max(base, fitDistanceAlong(PLOT_BOX, target, toCamera, cleanAspect(aspect)));
  return { target, position: { x: target.x + toCamera.x * d, y: target.y + toCamera.y * d, z: target.z + toCamera.z * d } };
}
