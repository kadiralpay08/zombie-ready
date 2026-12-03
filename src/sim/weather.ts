// Weather rules, first part: the Particle_Budget and the lightning scheduler.
// Pure, deterministic, no DOM and no three (Requirements 13.6, 13.7, 16.1, 16.3, 15.3).
import { xorshift32 } from "./seed.ts";

/** Particle_Budget: 60 Particles above 480 CSS pixels, 30 at 480 or less. */
export const PARTICLE_BUDGET = (width: number): number => (width > 480 ? 60 : 30);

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
