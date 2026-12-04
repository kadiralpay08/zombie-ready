// Small pure helpers for the art pass: seeded scatter, string-light sag, candle flicker, cloud
// drift and the paper bats' flight. No DOM and no three, so they are tested in Node.
import type { Vec3 } from "../../../sim/house-layout.ts";
import { xorshift32 } from "../../../sim/seed.ts";
import { rectsOverlap } from "./footprints.ts";
import type { Rect } from "./ao.ts";

const TAU = Math.PI * 2;

/** A deterministic stream of numbers in [0, 1). */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = xorshift32(s);
    return s / 4294967296;
  };
}

export interface ScatterPoint {
  readonly x: number;
  readonly z: number;
  /** Size factor in [0.7, 1.3). */
  readonly scale: number;
  /** Turn around y in [0, 2 pi). */
  readonly turn: number;
}

/**
 * Up to `count` seeded points inside `area`, none inside any `avoid` rectangle (grown by
 * `margin`). The same seed always gives the same points.
 */
export function scatter(count: number, seed: number, area: Rect, avoid: readonly Rect[] = [], margin = 0): readonly ScatterPoint[] {
  const rand = seededRandom(seed);
  const out: ScatterPoint[] = [];
  const grown = avoid.map((r) => ({ x0: r.x0 - margin, z0: r.z0 - margin, x1: r.x1 + margin, z1: r.z1 + margin }));
  for (let tries = 0; out.length < count && tries < count * 20; tries++) {
    const x = area.x0 + rand() * (area.x1 - area.x0);
    const z = area.z0 + rand() * (area.z1 - area.z0);
    const scale = 0.7 + rand() * 0.6;
    const turn = rand() * TAU;
    const dot: Rect = { x0: x - 0.001, z0: z - 0.001, x1: x + 0.001, z1: z + 0.001 };
    if (grown.some((r) => rectsOverlap(dot, r))) continue;
    out.push({ x, z, scale, turn });
  }
  return out;
}

/** `n` points (n >= 2) on a hanging line from `a` to `b` that sags by `sag` in the middle. */
export function sagPoints(a: Vec3, b: Vec3, n: number, sag: number): readonly Vec3[] {
  const count = Math.max(2, Math.floor(n));
  const out: Vec3[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), z: a.z + (b.z - a.z) * t });
  }
  return out;
}

/** Lowest and highest candle flicker level (art-pass Requirement 10.5: at most 25 percent change, no flash). */
export const FLICKER_MIN = 0.8;
export const FLICKER_MAX = 1;

/** A smooth candle flicker level in [FLICKER_MIN, FLICKER_MAX] at a time in milliseconds. */
export function flicker(timeMs: number, seed = 0): number {
  const t = Number.isFinite(timeMs) ? timeMs : 0;
  const p = (seed % 997) * 0.37;
  const wave = 0.5 * Math.sin((TAU * t) / 640 + p) + 0.3 * Math.sin((TAU * t) / 1130 + 2.1 * p) + 0.2 * Math.sin((TAU * t) / 370 + 0.7 * p);
  // wave is in [-1, 1].
  return FLICKER_MIN + ((wave + 1) / 2) * (FLICKER_MAX - FLICKER_MIN);
}

/** The x offset of a drifting cloud: it moves right at `speed` world units per second and wraps within `span`. */
export function cloudOffset(index: number, timeMs: number, speed: number, span: number): number {
  if (!(span > 0)) return 0;
  const start = ((index * 0.618034) % 1) * span;
  const moved = start + (Math.max(0, timeMs) / 1000) * speed;
  return (moved % span) - span / 2;
}

export interface BatPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Heading around y, in radians. */
  readonly heading: number;
  /** Wing flap factor in [0.55, 1]: 1 is wings spread, lower is a gentle fold. */
  readonly flap: number;
}

/** Centre and size of the bats' lazy loops above the roof. */
export const BAT_LOOP = { x: 7.5, y: 8.4, z: -3.2, radius: 2.6, spread: 0.7, periodMs: 16000, flapMs: 520 } as const;

/** The pose of paper bat `i` at a time in milliseconds: slow ellipses above the roof, a gentle flap. */
export function batPose(i: number, timeMs: number): BatPose {
  const t = Math.max(0, Number.isFinite(timeMs) ? timeMs : 0);
  const period = BAT_LOOP.periodMs + i * 2300;
  const phase = i * 2.4 + (TAU * t) / period;
  const r = BAT_LOOP.radius + i * BAT_LOOP.spread;
  const x = BAT_LOOP.x + i * 1.6 + Math.cos(phase) * r * 1.4;
  const z = BAT_LOOP.z + Math.sin(phase) * r * 0.6;
  const y = BAT_LOOP.y + (i % 2) * 0.9 + Math.sin(phase * 2) * 0.25;
  // Heading along the direction of travel (the derivative of the ellipse).
  const heading = Math.atan2(Math.cos(phase) * r * 0.6, -Math.sin(phase) * r * 1.4);
  const flap = 0.775 + 0.225 * Math.sin((TAU * t) / (BAT_LOOP.flapMs + i * 40) + i);
  return { x, y, z, heading, flap };
}
