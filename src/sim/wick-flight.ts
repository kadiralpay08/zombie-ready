// Wick's flight in Walk_Mode (third-person round 3, Requirement 26): a bobbing float beside the Player
// and, every few seconds, one maneuver: a swoop around the Player, a figure-eight, a loop-the-loop or a
// peek from behind the Player; a spin when the Player finds an item. Pure functions of time and seed,
// no DOM, no three. Offsets are in the screen frame of the walk camera: `r` to the right of the
// picture, `f` away from the camera, `u` up.
import { xorshift32 } from "./seed.ts";

export const MANEUVERS = ["swoop", "figureEight", "loop", "peek"] as const;
export type Maneuver = (typeof MANEUVERS)[number];

/** Where Wick rests beside the Player (the values of Requirement 10.5). */
export const REST_OFFSET: FlightOffset = { r: 0.8, f: 0.3, u: 0.8 };
/** Gap between two maneuvers, seconds: BASE plus up to SPREAD, seeded. */
export const MANEUVER_GAP_MIN_S = 4;
export const MANEUVER_GAP_SPREAD_S = 3;
/** Duration of each maneuver, milliseconds. All are 2.5 s or less (Requirement 26.4). */
export const MANEUVER_MS: Readonly<Record<Maneuver, number>> = { swoop: 2400, figureEight: 2400, loop: 1800, peek: 2000 };
export const SPIN_MS = 700;
/** The farthest Wick ever is from the Player, in world units, in any maneuver. */
export const MAX_FLIGHT_RADIUS = 2.1;
/** How long Wick faces the Player after he talks. */
export const TALK_MS = 1800;
/** Moving faster than this (units per second) makes Wick face where he goes. */
export const TRAVEL_FACING_SPEED = 0.35;

export interface FlightOffset {
  readonly r: number;
  readonly f: number;
  readonly u: number;
}

const TAU = Math.PI * 2;

function hash01(seed: number, index: number): number {
  return xorshift32(xorshift32(((seed >>> 0) ^ Math.imul(index + 0x2f6e2b1, 0x9e3779b1)) >>> 0)) / 4294967296;
}

/** The kind of the k-th maneuver of a seed; never the same twice in a row. */
export function maneuverKind(seed: number, k: number): Maneuver {
  const prev = k > 0 ? maneuverKind(seed, k - 1) : null;
  let i = Math.floor(hash01(seed, k * 2 + 1) * MANEUVERS.length) % MANEUVERS.length;
  if (MANEUVERS[i] === prev) i = (i + 1) % MANEUVERS.length;
  return MANEUVERS[i] as Maneuver;
}

/** Gap before the k-th maneuver, milliseconds. */
function gapMs(seed: number, k: number): number {
  return (MANEUVER_GAP_MIN_S + hash01(seed, k * 2 + 2) * MANEUVER_GAP_SPREAD_S) * 1000;
}

export interface ActiveManeuver {
  readonly kind: Maneuver;
  readonly index: number;
  /** 0 to 1 through the maneuver. */
  readonly progress: number;
}

/** The maneuver under way at `timeMs`, or null while Wick just floats. Deterministic per seed. */
export function maneuverAt(timeMs: number, seed: number): ActiveManeuver | null {
  if (!Number.isFinite(timeMs) || timeMs < 0) return null;
  let start = 0;
  for (let k = 0; k < 4096; k++) {
    start += gapMs(seed, k);
    const kind = maneuverKind(seed, k);
    const length = MANEUVER_MS[kind];
    if (timeMs < start) return null;
    if (timeMs < start + length) return { kind, index: k, progress: (timeMs - start) / length };
    start += length;
  }
  return null;
}

const smooth = (x: number): number => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const mix = (a: FlightOffset, b: FlightOffset, t: number): FlightOffset => ({ r: lerp(a.r, b.r, t), f: lerp(a.f, b.f, t), u: lerp(a.u, b.u, t) });

/** The offset of one maneuver at progress `p`; it equals REST_OFFSET at p = 0 and p = 1. */
function maneuverOffset(kind: Maneuver, p: number): FlightOffset {
  const rest = REST_OFFSET;
  switch (kind) {
    case "swoop": {
      // A full circle around the Player at radius 1.1, blended in and out so it leaves and returns to the rest slot.
      const a0 = Math.atan2(rest.f, rest.r);
      const a = a0 + TAU * p;
      const orbit = { r: Math.cos(a) * 1.1, f: Math.sin(a) * 1.1, u: rest.u - 0.25 * Math.sin(Math.PI * p) + 0.12 * Math.sin(TAU * p) };
      return mix(rest, orbit, Math.sin(Math.PI * p) ** 0.5);
    }
    case "figureEight": {
      const s = Math.sin(Math.PI * p);
      return { r: rest.r + 0.95 * Math.sin(TAU * p) * s, f: rest.f + 0.7 * Math.sin(2 * TAU * p) * s, u: rest.u + 0.12 * Math.sin(TAU * p) };
    }
    case "loop": {
      // A loop-the-loop in the vertical plane in front of the Player: up and over, back down.
      const a = TAU * p;
      return { r: rest.r, f: rest.f - 0.6 * Math.sin(a), u: rest.u + 0.6 * (1 - Math.cos(a)) };
    }
    case "peek": {
      // Slide behind the Player, hold a beat, then pop out again with a small hop.
      const hide = { r: 0.0, f: 1.0, u: 0.55 };
      const away = smooth(p / 0.35) * (1 - smooth((p - 0.55) / 0.3));
      const pop = Math.sin(Math.PI * smooth((p - 0.8) / 0.2)) * 0.15;
      return { ...mix(rest, hide, away), u: lerp(rest.u, hide.u, away) + pop };
    }
  }
}

/** The bob of the float, in world units: gentle and different per seed. The ghost figure applies its own bob; this one is for hosts that move Wick without a figure animator. */
export function floatBob(timeMs: number, seed: number): number {
  return Number.isFinite(timeMs) ? 0.06 * Math.sin((TAU * timeMs) / 2400 + hash01(seed, 7) * TAU) : 0;
}

/** Extra height and yaw of the spin of a found item, `sinceMs` after the Player found it; null once done. */
export function spinAt(sinceMs: number): { readonly yaw: number; readonly rise: number } | null {
  if (!(sinceMs >= 0) || sinceMs >= SPIN_MS) return null;
  const p = sinceMs / SPIN_MS;
  return { yaw: TAU * smooth(p), rise: 0.3 * Math.sin(Math.PI * p) };
}

/**
 * Wick's offset from the Player at `timeMs`, without the bob (the ghost figure bobs itself). With
 * `reduced` it is the rest slot at every time (no maneuver). The result never farther than MAX_FLIGHT_RADIUS from the Player.
 */
export function wickOffset(timeMs: number, seed: number, reduced: boolean): FlightOffset {
  if (reduced) return REST_OFFSET;
  const m = maneuverAt(timeMs, seed);
  const base = m ? maneuverOffset(m.kind, m.progress) : REST_OFFSET;
  const o = base;
  const d = Math.hypot(o.r, o.f);
  if (d <= MAX_FLIGHT_RADIUS) return o;
  return { r: (o.r / d) * MAX_FLIGHT_RADIUS, f: (o.f / d) * MAX_FLIGHT_RADIUS, u: o.u };
}

export interface Bounds {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Keep a world point inside a room's floor area (Requirement 26.4). */
export function clampToBounds(x: number, z: number, b: Bounds): { readonly x: number; readonly z: number } {
  return { x: Math.min(b.x1, Math.max(b.x0, x)), z: Math.min(b.z1, Math.max(b.z0, z)) };
}

/** Wick's yaw: toward where he goes while he moves, toward the Player when he talks, else `restYaw` (the camera) when given, else toward the Player. */
export function wickYaw(velocityX: number, velocityZ: number, towardPlayerX: number, towardPlayerZ: number, talking: boolean, restYaw?: number): number {
  const speed = Math.hypot(velocityX, velocityZ);
  if (!talking && speed > TRAVEL_FACING_SPEED) return Math.atan2(velocityX, velocityZ);
  if (!talking && restYaw !== undefined) return restYaw;
  return Math.atan2(towardPlayerX, towardPlayerZ);
}
