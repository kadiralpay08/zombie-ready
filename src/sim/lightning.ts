// Lightning rules: the seeded Lightning_Event scheduler and the whole-scene lightning math.
// Pure, deterministic, no DOM and no three (Requirements 13.6, 13.7, 13.14, 13.15, 16.3, 44.11).
// src/sim/weather.ts re-exports the scheduler, so older imports keep working. Lane A folds the
// whole-scene math (sky mix, ambient gain, flash light) into `lightingState` of src/sim/lighting.ts
// as the input `lightning` (showtime task 3.41).
import { xorshift32 } from "./seed.ts";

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
/**
 * Flash counts are chosen in aligned blocks of this many events, and each block holds at least one
 * event of 1 flash and one of 2. Any 20 consecutive events cover a whole block, so both counts
 * occur in every 20 consecutive events (Requirement 13.14).
 */
export const LIGHTNING_COUNT_BLOCK = 10;

/** Flash count of a Lightning_Event: a pure function of the Seed and the event index (Requirement 13.14). */
export function lightningFlashCount(seed: number, eventIndex: number): 1 | 2 {
  const index = Number.isFinite(eventIndex) ? Math.max(0, Math.floor(eventIndex)) : 0;
  const block = Math.floor(index / LIGHTNING_COUNT_BLOCK);
  const position = index % LIGHTNING_COUNT_BLOCK;
  const blockHash = xorshift32(xorshift32(((seed >>> 0) ^ Math.imul((block % 0x7fffffff) + 1, 0x9e3779b1)) >>> 0));
  const single = blockHash % LIGHTNING_COUNT_BLOCK;
  const double = (single + 1 + (xorshift32(blockHash) % (LIGHTNING_COUNT_BLOCK - 1))) % LIGHTNING_COUNT_BLOCK;
  if (position === single) return 1;
  if (position === double) return 2;
  return xorshift32((blockHash ^ Math.imul(position + 1, 0x85ebca6b)) >>> 0) % 2 === 0 ? 1 : 2;
}

export interface LightningState {
  /** The Seed the flash counts come from. */
  readonly seed: number;
  /** Index of this scheduler's first event in the Seed's sequence of events. */
  readonly firstEventIndex: number;
  /** xorshift32 state, for the timings. */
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
  /** Index of the lightning event the flash belongs to, counted from 0 in this scheduler. */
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
  /** Index of the first event in the Seed's sequence (default 0), for a scheduler that continues a storm. */
  readonly firstEventIndex?: number;
}

export function createLightning(options: LightningOptions): LightningState {
  const seed = options.seed >>> 0;
  const firstEventIndex = Math.max(0, Math.floor(options.firstEventIndex ?? 0)) || 0;
  return {
    seed,
    firstEventIndex,
    rng: xorshift32((seed ^ Math.imul(firstEventIndex, 0x27d4eb2d)) >>> 0 || 1),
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
    const r2 = xorshift32(s.rng);
    const r3 = xorshift32(r2);
    const count = lightningFlashCount(s.seed, s.firstEventIndex + s.events);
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

// ---- Whole-scene lightning (Requirements 13.7, 13.15, 44.11) ----

/** Ambient (hemisphere) gain at full lightning: the intensity is multiplied by this at level 1. */
export const LIGHTNING_AMBIENT_GAIN = 2.5;
/** Requirement 13.7: the flash raises the ambient to at most 3 times its value before the flash. */
export const LIGHTNING_AMBIENT_GAIN_LIMIT = 3;
/** Intensity of the one flash directional light at lightning level 1 (it is 0 otherwise). */
export const LIGHTNING_FLASH_INTENSITY = 2.4;

/** The lightning level actually shown: clamped to [0, 1], 0 for a value that is not a number, 0 under reduced motion. */
export function effectiveLightning(level: number, reduced: boolean): number {
  if (reduced || !Number.isFinite(level)) return 0;
  return Math.min(1, Math.max(0, level));
}

/** What a lightning level does to the scene, applied on top of the current Lighting_State. */
export interface LightningLook {
  /** How far the sky color mixes from the current sky toward `--scene-sky-flash` (0 to 1). */
  readonly skyMix: number;
  /** Hemisphere/ambient intensity: the current value times the ambient gain of the level. */
  readonly ambient: number;
  /** Intensity of the flash directional light. */
  readonly flashLight: number;
}

/** The scene without lightning, for an ambient intensity: no sky mix and the flash light off. */
export function withoutLightning(ambient: number): LightningLook {
  return { skyMix: 0, ambient, flashLight: 0 };
}

/**
 * The whole-scene Lightning_Flash at level `l` for the current ambient intensity: the sky mixes
 * toward `--scene-sky-flash` by `l`, the ambient is multiplied by `1 + (LIGHTNING_AMBIENT_GAIN - 1) * l`
 * and the flash light gets `LIGHTNING_FLASH_INTENSITY * l`. At `l = 0`, and for every `l` under
 * reduced motion, the result equals `withoutLightning(ambient)`, so an ended event returns exactly
 * to the current Lighting_State (Requirement 13.15).
 */
export function lightningLook(ambient: number, level: number, reduced: boolean): LightningLook {
  const l = effectiveLightning(level, reduced);
  if (l === 0) return withoutLightning(ambient);
  return { skyMix: l, ambient: ambient * (1 + (LIGHTNING_AMBIENT_GAIN - 1) * l), flashLight: LIGHTNING_FLASH_INTENSITY * l };
}
