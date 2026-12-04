// Flashlight_Moment rules, pure (game-feel Requirement 9). No DOM: the arena is a fixed
// coordinate space, so the beam, the kit and the covers-kit test can be checked without a browser.

/** The arena's coordinate space, in units. The UI scales it to the screen. */
export const ARENA = { width: 100, height: 60 } as const;
/** The Kit_Beam is a circle of this radius (Requirement 9.3). */
export const BEAM_RADIUS = 12;
/** One arrow key press moves the beam by this fixed step (Requirement 9.3). */
export const BEAM_STEP = 6;
/** The kit is a small box of this radius. It counts as found when it lies fully inside the beam. */
export const KIT_RADIUS = 3;
/** Requirement 9.4: the moment ends after 8 seconds. */
export const MOMENT_MS = 8000;
/** The longest single step a tick may take off the clock, so a frozen timer cannot drain it at once. */
export const MAX_TICK_MS = 500;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The beam starts in the middle of the room. */
export const BEAM_START: Point = { x: ARENA.width / 2, y: ARENA.height / 2 };

export const ARROW_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] as const;
export type ArrowKey = (typeof ARROW_KEYS)[number];

export function isArrowKey(key: string): key is ArrowKey {
  return (ARROW_KEYS as readonly string[]).includes(key);
}

/** Keep a point inside the arena. Non-finite values fall back to the middle of the room. */
export function clampBeam(point: Point): Point {
  const fit = (value: number, max: number, fallback: number): number => (Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : fallback);
  return { x: fit(point.x, ARENA.width, BEAM_START.x), y: fit(point.y, ARENA.height, BEAM_START.y) };
}

/** Move the beam one fixed step for an arrow key, clamped to the arena (Requirement 9.3). */
export function stepBeam(point: Point, key: ArrowKey): Point {
  const dx = key === "ArrowLeft" ? -BEAM_STEP : key === "ArrowRight" ? BEAM_STEP : 0;
  const dy = key === "ArrowUp" ? -BEAM_STEP : key === "ArrowDown" ? BEAM_STEP : 0;
  return clampBeam({ x: point.x + dx, y: point.y + dy });
}

/** Requirement 9.4: the beam covers the kit when the whole kit lies inside the beam circle. */
export function coversKit(beam: Point, kit: Point): boolean {
  return Math.hypot(beam.x - kit.x, beam.y - kit.y) <= BEAM_RADIUS - KIT_RADIUS;
}

export const KIT_SPOT_IDS = ["sofa", "shelf", "plant", "window", "lamp"] as const;
export type KitSpotId = (typeof KIT_SPOT_IDS)[number];

export interface KitSpot {
  readonly id: KitSpotId;
  readonly at: Point;
}

/**
 * Where the kit can be hidden. Every spot is out of the beam's reach at the start, and no
 * closer than the margin to an arena edge, so a few arrow presses always reach it.
 */
export const KIT_SPOTS: readonly KitSpot[] = [
  { id: "sofa", at: { x: 16, y: 42 } },
  { id: "shelf", at: { x: 84, y: 14 } },
  { id: "plant", at: { x: 86, y: 46 } },
  { id: "window", at: { x: 18, y: 12 } },
  { id: "lamp", at: { x: 50, y: 52 } },
];

/** The same seed always hides the kit in the same spot. */
export function kitSpotFor(seed: number | undefined): KitSpot {
  const n = seed === undefined || !Number.isFinite(seed) ? 0 : Math.abs(Math.trunc(seed));
  return KIT_SPOTS[n % KIT_SPOTS.length] as KitSpot;
}

/** Requirement 9.1: at least as many flashlights as Survivors. */
export function hasEnoughFlashlights(flashlights: number, survivors: number): boolean {
  return flashlights >= survivors;
}

/**
 * Time left after one tick. While the document is hidden the clock does not move. A single step is
 * capped, so a stalled timer cannot end the moment at once.
 */
export function momentStep(remainingMs: number, deltaMs: number, hidden: boolean): number {
  if (hidden) return remainingMs;
  return Math.max(0, remainingMs - Math.min(Math.max(0, deltaMs), MAX_TICK_MS));
}

/**
 * What a finished moment leaves behind (Requirements 9.4, 9.5, 9.7). "picked" is the still version's
 * Still_Kit_Choice (showtime Requirement 21.3); "continued" is the still version's Next.
 */
export type MomentEnd = "found" | "picked" | "timeout" | "skipped" | "continued";

/**
 * The found-kit result for the Beam_Finder Badge: true when the kit was found, by the Kit_Beam
 * ("found") or by the Still_Kit_Choice ("picked") (game-feel 9.5, showtime 21.3, 21.7).
 */
export function foundKit(end: MomentEnd): boolean {
  return end === "found" || end === "picked";
}
