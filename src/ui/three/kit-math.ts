// Small pure helpers for the 3D kit: easing, the family's stage marks, rain drop placement and
// star directions. No DOM and no three, so they are unit-tested in Node.
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { roomBox } from "../../sim/house-layout.ts";
import type { Vec3 } from "../../sim/house-layout.ts";
import { xorshift32 } from "../../sim/seed.ts";
import { FAMILY_FRONT_OFFSET } from "./constants.ts";

export const clamp01 = (t: number): number => (Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1);

/** Ease-in-out (cubic) on [0, 1]: 0 at 0, 1 at 1, nondecreasing. */
export function easeInOut(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** Progress of a tween that started at `start` and lasts `duration` ms; an empty duration is done at once. */
export function tweenProgress(start: number, now: number, duration: number): number {
  if (!(duration > 0)) return 1;
  return clamp01((now - start) / duration);
}

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const lerpVec = (a: Vec3, b: Vec3, t: number): Vec3 => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });

/** Where the family stands in a room: centered left to right, on the floor, near the open front. */
export function stageMark(room: StageRoomId): Vec3 {
  const b = roomBox(room);
  return { x: (b.min.x + b.max.x) / 2, y: b.min.y, z: Math.min(b.max.z, 0) - FAMILY_FRONT_OFFSET };
}

/**
 * The family's position during a Camera_Pan at eased progress t. Between rooms on the same floor
 * level the family walks along with the camera (through the doorways); between floors it moves
 * at the halfway point, while the camera is in motion.
 */
export function familyPosition(from: StageRoomId, to: StageRoomId, t: number): Vec3 {
  const a = stageMark(from);
  const b = stageMark(to);
  const p = clamp01(t);
  if (a.y === b.y) return lerpVec(a, b, p);
  return p < 0.5 ? a : b;
}

const unit = (state: number): number => state / 4294967296;

/** Fixed per-drop offsets in [0, 1): across, depth and fall phase. */
export function rainDropSeed(index: number, seed: number): { readonly u: number; readonly w: number; readonly phase: number } {
  const s1 = xorshift32((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
  const s2 = xorshift32(s1);
  const s3 = xorshift32(s2);
  return { u: unit(s1), w: unit(s2), phase: unit(s3) };
}

/** Height of a falling drop above the bottom of the rain volume, in [0, height). */
export function rainDropHeight(phase: number, timeMs: number, speed: number, height: number): number {
  if (!(height > 0)) return 0;
  const fallen = (phase * height + (Math.max(0, timeMs) / 1000) * speed) % height;
  const y = height - fallen;
  return y >= height ? 0 : y;
}

/** `count` deterministic unit vectors spread over the sky dome, for the stars. */
export function domeDirections(count: number, seed: number): readonly Vec3[] {
  const out: Vec3[] = [];
  let s = seed >>> 0 || 1;
  for (let i = 0; i < count; i++) {
    s = xorshift32(s);
    const yaw = unit(s) * Math.PI * 2;
    s = xorshift32(s);
    const y = unit(s) * 2 - 1;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    out.push({ x: Math.cos(yaw) * r, y, z: Math.sin(yaw) * r });
  }
  return out;
}

/** The sky token: the Lightning_Flash color while a flash is lit, the stormy sky while it rains, else night. */
export function skyToken(stormy: boolean, lightningLevel: number): "scene-lightning" | "scene-sky-storm" | "scene-sky-night" {
  if (lightningLevel > 0) return "scene-lightning";
  return stormy ? "scene-sky-storm" : "scene-sky-night";
}
