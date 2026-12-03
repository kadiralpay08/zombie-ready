// Camera_Rig rules for House_3D: per-room camera target, View_Drag clamp and DPR_Cap.
// Pure, deterministic, no DOM and no three (Requirements 45.1, 45.2, 45.5, 46.7, 55.1).
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
import { boxCenter, boxCorners, roomBox } from "./house-layout.ts";
import type { Vec3 } from "./house-layout.ts";

/** Base three-quarter angle: 45 degrees yaw between the front (+z) and the side (+x), 30 degrees pitch down. */
export const BASE_YAW_DEG = 45;
export const BASE_PITCH_DEG = 30;
/** Vertical field of view of the perspective camera, in degrees. */
export const CAMERA_FOV_DEG = 35;
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 200;
/** Extra room around the framed box: the box fills at most 1 / FRAME_MARGIN of the view. */
export const FRAME_MARGIN = 1.08;
/** Smallest distance between the camera and the nearest corner of the framed box. */
const MIN_CLEARANCE = 1;

/** Drag_Limits (Requirement 45.5): either side of the base angle, in degrees. */
export const DRAG_MAX_YAW_DEG = 15;
export const DRAG_MAX_PITCH_DEG = 8;

/** DPR_Cap (Requirement 46.7). */
export const DPR_CAP_WIDE = 2;
export const DPR_CAP_NARROW = 1.5;
export const NARROW_MAX_WIDTH = 480;

export interface CameraTarget {
  readonly target: Vec3;
  readonly position: Vec3;
}

const RAD = Math.PI / 180;
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const normalize = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(a.x, a.y, a.z));

/** Unit vector from the target toward the camera for a yaw and pitch in degrees. */
export function viewDirection(yawDeg: number, pitchDeg: number): Vec3 {
  const yaw = yawDeg * RAD;
  const pitch = pitchDeg * RAD;
  return { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
}

/**
 * Camera target and position for a Stage_Room at the base angle: the target is the room's box
 * center and the distance is the smallest one that keeps all eight box corners inside the view
 * (with FRAME_MARGIN), so the room fills the binding dimension of the Scene_Panel (Requirement 3.5).
 * An aspect that is not a positive finite number is treated as 1.
 */
export function cameraTargetFor(room: StageRoomId, aspect: number): CameraTarget {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const box = roomBox(room);
  const target = boxCenter(box);
  const toCamera = viewDirection(BASE_YAW_DEG, BASE_PITCH_DEG);
  const forward = scale(toCamera, -1);
  const right = normalize(cross(forward, { x: 0, y: 1, z: 0 }));
  const up = cross(right, forward);
  const tanV = Math.tan((CAMERA_FOV_DEG * RAD) / 2);
  const tanH = tanV * a;
  let distance = 0;
  for (const corner of boxCorners(box)) {
    const rel = sub(corner, target);
    const depthOffset = dot(rel, forward);
    const fit = Math.max((Math.abs(dot(rel, right)) * FRAME_MARGIN) / tanH, (Math.abs(dot(rel, up)) * FRAME_MARGIN) / tanV);
    distance = Math.max(distance, fit - depthOffset, MIN_CLEARANCE - depthOffset);
  }
  return { target, position: add(target, scale(toCamera, distance)) };
}

/** A View_Drag offset from the base angle, in degrees. */
export interface Drag {
  readonly yaw: number;
  readonly pitch: number;
}

const clampAxis = (value: number, limit: number): number => {
  if (Number.isNaN(value)) return 0;
  const v = Math.min(limit, Math.max(-limit, value));
  return v === 0 ? 0 : v; // no negative zero, so a zero drag is exactly the base
};

/** Clamp a View_Drag offset to the Drag_Limits. Idempotent; a zero drag stays zero (the base angle). */
export function clampDrag(drag: Drag): Drag {
  return { yaw: clampAxis(drag.yaw, DRAG_MAX_YAW_DEG), pitch: clampAxis(drag.pitch, DRAG_MAX_PITCH_DEG) };
}

/** Absolute camera yaw and pitch for a drag offset: the base angle plus the clamped drag. */
export function dragAngles(drag: Drag): Drag {
  const c = clampDrag(drag);
  return { yaw: BASE_YAW_DEG + c.yaw, pitch: BASE_PITCH_DEG + c.pitch };
}

/**
 * DPR_Cap: min(dpr, 2) above 480 CSS pixels, min(dpr, 1.5) at 480 or less. A device pixel ratio
 * that is not a positive number is treated as 1.
 */
export function dprCap(dpr: number, width: number): number {
  const ratio = dpr > 0 ? dpr : 1;
  return Math.min(ratio, width > NARROW_MAX_WIDTH ? DPR_CAP_WIDE : DPR_CAP_NARROW);
}
