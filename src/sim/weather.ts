// Weather rules, first part: the Particle_Budget and the lightning scheduler.
// Pure, deterministic, no DOM and no three (Requirements 13.6, 13.7, 16.1, 16.3, 15.3, 11.11).
// The lightning scheduler lives in src/sim/lightning.ts (showtime task 3.31) and is re-exported
// here, so existing imports keep working.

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

export {
  createLightning,
  LIGHTNING_FIRST_DELAY_MS,
  LIGHTNING_FLASH_MS,
  LIGHTNING_FLASH_SPACING_JITTER_MS,
  LIGHTNING_FLASH_SPACING_MS,
  LIGHTNING_GAP_JITTER_MS,
  LIGHTNING_MAX_FLASHES,
  LIGHTNING_MIN_GAP_MS,
  lightningFlashCount,
  lightningTick,
} from "./lightning.ts";
export type { LightningFlash, LightningOptions, LightningState, LightningTick } from "./lightning.ts";
