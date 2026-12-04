// Adaptive quality (Requirement 56): the Quality_Levels, the step-down rule over one
// Warm_Up_Window of Frame_Samples, the settings each level applies to House_3D, the warm-up
// sampler and the test-only Quality_Hold. Pure: no DOM, no three, deterministic.
//
// This module is the only place that decides the Quality_Level (lanes.md rule 10). The UI side,
// src/ui/three/quality-controller.ts, feeds it rendered frames and applies its settings; the art
// pass's Post_Pipeline reads the level it picks and never measures frames itself.
//
// The Quality_Level is session-only (Requirement 56.12): nothing here or in the controller writes
// it to Storage or a State_Export, so a reload starts at `high`.
import { NARROW_MAX_WIDTH, dprCap } from "./camera.ts";

export type QualityLevel = "high" | "medium" | "low" | "simple";
/** A level House_3D renders at; `simple` means the Simple_Stage instead. */
export type ThreeQualityLevel = Exclude<QualityLevel, "simple">;

/** Highest to lowest (Requirement 56.1). */
export const QUALITY_ORDER: readonly QualityLevel[] = ["high", "medium", "low", "simple"];

/** high -> medium and medium -> low when the 95th percentile is above this (Requirement 56.3). */
export const STEP_P95_MS = 25;
/** low -> simple when the 95th percentile is above this (Requirement 56.3). */
export const SIMPLE_P95_MS = 40;
/** Summed sample time that closes a Warm_Up_Window (Requirement 56.7). */
export const WARM_UP_MS = 3000;
/** Fewest Frame_Samples a Warm_Up_Window needs before it may close (Requirements 56.3, 56.7). */
export const MIN_SAMPLES = 20;

/** Shadow map of the moonlight at `high` (Requirement 47.3): 2048 above 480 CSS px, 1024 at or below. */
export const QUALITY_SHADOW_MAP_WIDE = 2048;
export const QUALITY_SHADOW_MAP_NARROW = 1024;
/** Largest shadow map at `medium` (Requirement 56.4). */
export const QUALITY_SHADOW_MAP_REDUCED = 1024;
/** Largest device pixel ratio at `medium` and `low` (Requirement 56.4). */
export const QUALITY_REDUCED_DPR = 1;
/** Particle_Budget_3D at `high` (Requirements 44.10, 47.5): 600 above 480 CSS px, 250 at or below. */
export const QUALITY_PARTICLES_WIDE = 600;
export const QUALITY_PARTICLES_NARROW = 250;

/** The sessionStorage key of the Quality_Hold (Requirement 56.13). */
export const QUALITY_HOLD_KEY = "zr-quality-test";
/** Range of a valid Quality_Hold `frameMs`, in milliseconds. */
export const HOLD_FRAME_MS_MIN = 1;
export const HOLD_FRAME_MS_MAX = 1000;

export function isQualityLevel(value: unknown): value is QualityLevel {
  return value === "high" || value === "medium" || value === "low" || value === "simple";
}

/** Position in QUALITY_ORDER: 0 for `high`, 3 for `simple`. */
export function qualityRank(level: QualityLevel): number {
  return QUALITY_ORDER.indexOf(level);
}

/** Nearest-rank 95th percentile: the smallest sample with at least 95 percent of samples at or below it. 0 when empty. */
export function p95(samples: readonly number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = Math.ceil(0.95 * sorted.length);
  return sorted[Math.max(0, rank - 1)] ?? 0;
}

/** Requirement 56.3: the next Quality_Level for one window of Frame_Samples. Never steps up; deterministic. */
export function nextQualityLevel(samples: readonly number[], level: QualityLevel): QualityLevel {
  if (level === "simple" || samples.length < MIN_SAMPLES) return level;
  const p = p95(samples);
  if (level === "low") return p > SIMPLE_P95_MS ? "simple" : "low";
  return p > STEP_P95_MS ? (level === "high" ? "medium" : "low") : level;
}

export interface QualitySettings {
  /** Device pixel ratio of the drawing buffer. */
  readonly dpr: number;
  /** Moonlight shadow map edge in pixels; 0 when no light casts a shadow. */
  readonly shadowMap: 0 | 1024 | 2048;
  /** Whether the one shadow-casting light (the moonlight) casts its shadow. */
  readonly shadows: boolean;
  /** Most weather Particle instances drawn, all effects together. */
  readonly particleBudget: number;
  /** Point lights and the spotlight never cast a shadow, at any level (Requirements 47.3, 56.4). */
  readonly pointLightShadows: false;
}

/**
 * Requirement 56.4. `high`: the DPR_Cap, the Requirement 47.3 shadow map and the full
 * Particle_Budget_3D. `medium`: pixel ratio at most 1, shadow map at most 1024, half the budget.
 * `low`: `medium` with no shadow-casting light at all.
 */
export function qualitySettings(level: ThreeQualityLevel, width: number, devicePixelRatio: number): QualitySettings {
  const narrow = width <= NARROW_MAX_WIDTH;
  const cap = dprCap(devicePixelRatio, width);
  const fullBudget = narrow ? QUALITY_PARTICLES_NARROW : QUALITY_PARTICLES_WIDE;
  if (level === "high") {
    return { dpr: cap, shadowMap: narrow ? QUALITY_SHADOW_MAP_NARROW : QUALITY_SHADOW_MAP_WIDE, shadows: true, particleBudget: fullBudget, pointLightShadows: false };
  }
  const reduced = { dpr: Math.min(cap, QUALITY_REDUCED_DPR), particleBudget: Math.floor(fullBudget / 2), pointLightShadows: false } as const;
  return level === "medium" ? { ...reduced, shadowMap: QUALITY_SHADOW_MAP_REDUCED, shadows: true } : { ...reduced, shadowMap: 0, shadows: false };
}

/** The warm-up sampler state: the Frame_Samples of the open Warm_Up_Window (Requirements 56.6, 56.7, 56.16). */
export interface WarmUp {
  readonly samples: readonly number[];
  /** Time of the last rendered, running, visible frame that can start an interval; null after a gap. */
  readonly lastT: number | null;
  /** Sum of the samples. */
  readonly totalMs: number;
}

export type FrameEvent =
  | { readonly kind: "rendered"; readonly t: number; readonly running: boolean; readonly visible: boolean }
  /** Idle, hidden, or a "once" render after idle: breaks the interval chain. */
  | { readonly kind: "gap" };

export const EMPTY_WARM_UP: WarmUp = { samples: [], lastT: null, totalMs: 0 };

/**
 * Add one frame event. Only the interval between two consecutive rendered frames that were both
 * drawn while the Render_Scheduler was `running` and the document was visible becomes a sample;
 * any other event breaks the chain, so no interval spans an idle gap or a hidden period.
 */
export function addFrame(w: WarmUp, e: FrameEvent): WarmUp {
  if (e.kind === "gap" || !e.running || !e.visible || !Number.isFinite(e.t)) {
    return w.lastT === null ? w : { ...w, lastT: null };
  }
  if (w.lastT === null || e.t <= w.lastT) return { ...w, lastT: e.t };
  const dt = e.t - w.lastT;
  return { samples: [...w.samples, dt], lastT: e.t, totalMs: w.totalMs + dt };
}

/** True when the window holds at least 3 seconds of samples and at least 20 of them (Requirement 56.7). */
export function windowReady(w: WarmUp): boolean {
  return w.totalMs >= WARM_UP_MS && w.samples.length >= MIN_SAMPLES;
}

/** Requirement 56.13: the test-only switch. `hold` fixes the level; `frameMs` replaces every sample. */
export interface QualityHold {
  readonly hold?: ThreeQualityLevel;
  readonly frameMs?: number;
}

/**
 * Parse the sessionStorage value of `zr-quality-test`. A JSON object with a valid `hold`
 * (`high`, `medium` or `low`) and/or a valid `frameMs` (a number from 1 to 1000) gives a hold;
 * anything else (missing, not JSON, not an object, an invalid field or no field) gives null.
 */
export function parseQualityHold(raw: string | null): QualityHold | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const hold = record["hold"];
  const frameMs = record["frameMs"];
  if (hold !== undefined && hold !== "high" && hold !== "medium" && hold !== "low") return null;
  if (frameMs !== undefined && (typeof frameMs !== "number" || !Number.isFinite(frameMs) || frameMs < HOLD_FRAME_MS_MIN || frameMs > HOLD_FRAME_MS_MAX)) {
    return null;
  }
  if (hold === undefined && frameMs === undefined) return null;
  return { ...(hold !== undefined ? { hold } : {}), ...(frameMs !== undefined ? { frameMs } : {}) };
}
