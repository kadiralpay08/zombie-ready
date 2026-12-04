// Weather rules, first part: the Particle_Budget and the lightning scheduler.
// Pure, deterministic, no DOM and no three (Requirements 13.6, 13.7, 16.1, 16.3, 15.3).
import { xorshift32 } from "./seed.ts";

/** The renderers a Particle_Budget applies to: House_3D, the Simple_Stage and the Isometric_Track. */
export type BudgetRenderer = "3d" | "simple" | "iso";
/**
 * The Quality_Level of Requirement 56, as `QualityLevel` of src/sim/quality.ts names it. Declared
 * here so the budget needs no import from the quality module; the two unions are the same.
 */
export type BudgetQuality = "high" | "medium" | "low" | "simple";

/** The width class boundary of every budget: "wide" above 480 CSS pixels, "narrow" at 480 or less. */
export const BUDGET_NARROW_MAX_WIDTH = 480;
/** Particle_Budget_3D at the Quality_Level `high` (Requirements 11.11, 44.10, 47.5). */
export const PARTICLE_BUDGET_3D_WIDE = 600;
export const PARTICLE_BUDGET_3D_NARROW = 250;
/** Particle_Budget_Simple, for the Simple_Stage and the Isometric_Track at every Quality_Level. */
export const PARTICLE_BUDGET_SIMPLE_WIDE = 60;
export const PARTICLE_BUDGET_SIMPLE_NARROW = 30;

/**
 * The Particle_Budget of a renderer at a viewport width and Quality_Level: for "3d" 600 above
 * 480 px and 250 at or below, halved (rounded down) below `high` (Requirement 56.4); for "simple"
 * and "iso" 60 above 480 px and 30 at or below, at every level. A width that is not a number counts
 * as narrow, so the budget never grows by mistake.
 */
export function particleBudget(renderer: BudgetRenderer, width: number, quality: BudgetQuality = "high"): number {
  const wide = width > BUDGET_NARROW_MAX_WIDTH;
  if (renderer !== "3d") return wide ? PARTICLE_BUDGET_SIMPLE_WIDE : PARTICLE_BUDGET_SIMPLE_NARROW;
  const full = wide ? PARTICLE_BUDGET_3D_WIDE : PARTICLE_BUDGET_3D_NARROW;
  return quality === "high" ? full : Math.floor(full / 2);
}

/** Particle_Budget_Simple: 60 Particles above 480 CSS pixels, 30 at 480 or less. Kept for old callers until the proof is removed. */
export const PARTICLE_BUDGET = (width: number): number => particleBudget("simple", width);

/** At most one lightning event in any 8 seconds (Requirement 13.6). */
export const LIGHTNING_MIN_GAP_MS = 8000;
/** Extra random wait added to the minimum gap, so storms do not tick like a clock. */
export const LIGHTNING_GAP_JITTER_MS = 6000;
/** At most 2 flashes in one lightning event (Requirement 13.6). */
export const LIGHTNING_MAX_FLASHES = 2;
/** How long one flash keeps the sky bright. */
export const LIGHTNING_FLASH_MS = 120;
/** Time between the starts of the two flashes of one event: base plus up to the jitter. */
export const LIGHTNING_FLASH_SPACING_MS = 260;
export const LIGHTNING_FLASH_SPACING_JITTER_MS = 140;
/** Default wait before the first event of a new scheduler. */
export const LIGHTNING_FIRST_DELAY_MS = 2500;

export interface LightningState {
  /** xorshift32 state. */
  readonly rng: number;
  /** Last time seen, in ms; time never runs backward inside the scheduler. */
  readonly time: number | null;
  /** Earliest time the next event may start. */
  readonly nextEventAt: number;
  /** Start time of the last event, or null before the first. */
  readonly lastEventAt: number | null;
  /** Number of events started so far. */
  readonly events: number;
  /** Stop after this many events (null: no limit). The 3D_Proof uses 1. */
  readonly maxEvents: number | null;
  /** Flash start times of the current event that have not been shown yet. */
  readonly pending: readonly number[];
  /** Flash start times of the current event, for the flash level. */
  readonly current: readonly number[];
}

export interface LightningFlash {
  /** Index of the lightning event the flash belongs to, counted from 0. */
  readonly event: number;
  /** Scheduled start time of the flash, in ms. */
  readonly at: number;
}

export interface LightningTick {
  readonly state: LightningState;
  /** 1 while a flash is lit at this time, else 0. Always 0 under reduced motion. */
  readonly level: 0 | 1;
  /** Flashes that started since the previous tick. Always empty under reduced motion. */
  readonly flashes: readonly LightningFlash[];
}

export interface LightningOptions {
  readonly seed: number;
  readonly now: number;
  readonly firstDelayMs?: number;
  readonly maxEvents?: number | null;
}

export function createLightning(options: LightningOptions): LightningState {
  return {
    rng: xorshift32(options.seed >>> 0 || 1),
    time: null,
    nextEventAt: options.now + Math.max(0, options.firstDelayMs ?? LIGHTNING_FIRST_DELAY_MS),
    lastEventAt: null,
    events: 0,
    maxEvents: options.maxEvents ?? null,
    pending: [],
    current: [],
  };
}

/** Advance the scheduler to `now`. Under reduced motion nothing flashes and the current event is dropped. */
export function lightningTick(state: LightningState, now: number, reduced: boolean): LightningTick {
  if (!Number.isFinite(now)) return { state, level: 0, flashes: [] };
  const t = state.time === null ? now : Math.max(now, state.time);
  if (reduced) return { state: { ...state, time: t, pending: [], current: [] }, level: 0, flashes: [] };

  let s: LightningState = { ...state, time: t };
  const canStart =
    s.pending.length === 0 &&
    t >= s.nextEventAt &&
    (s.maxEvents === null || s.events < s.maxEvents) &&
    (s.lastEventAt === null || t - s.lastEventAt >= LIGHTNING_MIN_GAP_MS);
  if (canStart) {
    const r1 = xorshift32(s.rng);
    const r2 = xorshift32(r1);
    const r3 = xorshift32(r2);
    const count = 1 + (r1 % LIGHTNING_MAX_FLASHES);
    const spacing = LIGHTNING_FLASH_SPACING_MS + (r2 % (LIGHTNING_FLASH_SPACING_JITTER_MS + 1));
    const starts = count === 1 ? [t] : [t, t + spacing];
    s = {
      ...s,
      rng: r3,
      lastEventAt: t,
      nextEventAt: t + LIGHTNING_MIN_GAP_MS + (r3 % (LIGHTNING_GAP_JITTER_MS + 1)),
      events: s.events + 1,
      pending: starts,
      current: starts,
    };
  }

  const due = s.pending.filter((at) => at <= t);
  if (due.length > 0) s = { ...s, pending: s.pending.filter((at) => at > t) };
  const flashes = due.map((at) => ({ event: s.events - 1, at }));
  const level = s.current.some((at) => at <= t && t < at + LIGHTNING_FLASH_MS) ? 1 : 0;
  return { state: s, level, flashes };
}
