// Adaptive_Quality for House_3D (art-pass Requirement 9). Pure: no DOM, no three.
// The starting Quality_Level comes from the GPU renderer string and the viewport width; then a
// window of frame intervals, measured only while House_3D renders continuously, steps the level
// down by one when too many frames are slow. The level never rises within a page session.
import { NARROW_MAX_WIDTH } from "../../../sim/camera.ts";

export type QualityLevel = "high" | "medium" | "low";
/** From the best to the cheapest. */
export const QUALITY_LEVELS: readonly QualityLevel[] = ["high", "medium", "low"];

/** Frames slower than this count as slow (the showtime 95th-percentile limit, Requirement 15.6). */
export const SLOW_FRAME_MS = 20;
/** Intervals longer than this are a hitch or a hidden tab, not a measure of the GPU. */
export const IGNORE_FRAME_MS = 250;
/** Number of intervals judged together. */
export const QUALITY_WINDOW = 45;
/** More slow intervals than this in a full window steps the level down. */
export const QUALITY_SLOW_LIMIT = Math.floor(QUALITY_WINDOW / 4);

const SOFTWARE = /swiftshader|llvmpipe|softpipe|microsoft basic render|software/i;

/** True when the WebGL renderer string names a software rasterizer. */
export function isSoftwareGpu(renderer: string): boolean {
  return SOFTWARE.test(renderer);
}

/** The starting Quality_Level (Requirement 9.1). */
export function initialQuality(renderer: string, viewportWidth: number): QualityLevel {
  if (isSoftwareGpu(renderer)) return "low";
  return viewportWidth <= NARROW_MAX_WIDTH ? "medium" : "high";
}

export interface QualityState {
  readonly level: QualityLevel;
  /** The latest intervals, oldest first, at most QUALITY_WINDOW long. */
  readonly window: readonly number[];
}

export function startQuality(level: QualityLevel): QualityState {
  return { level, window: [] };
}

/** One level cheaper, or the same at `low`. */
export function lowerLevel(level: QualityLevel): QualityLevel {
  const i = QUALITY_LEVELS.indexOf(level);
  return QUALITY_LEVELS[Math.min(QUALITY_LEVELS.length - 1, i + 1)] ?? "low";
}

/** Feed one frame interval (Requirement 9.2, 9.3). */
export function observeFrame(state: QualityState, intervalMs: number): QualityState {
  if (!Number.isFinite(intervalMs) || intervalMs <= 0 || intervalMs > IGNORE_FRAME_MS) return state;
  if (state.level === "low") return state.window.length === 0 ? state : { level: "low", window: [] };
  const window = [...state.window, intervalMs].slice(-QUALITY_WINDOW);
  if (window.length < QUALITY_WINDOW) return { level: state.level, window };
  const slow = window.filter((ms) => ms > SLOW_FRAME_MS).length;
  if (slow > QUALITY_SLOW_LIMIT) return { level: lowerLevel(state.level), window: [] };
  return { level: state.level, window };
}

export interface QualitySettings {
  /** Render through the Post_Pipeline. */
  readonly post: boolean;
  /** Bloom resolution as a fraction of the drawing buffer. */
  readonly bloomScale: number;
  readonly bloomStrength: number;
}

/** What each Quality_Level runs (Requirement 8.1 to 8.3). */
export const QUALITY_SETTINGS: Readonly<Record<QualityLevel, QualitySettings>> = {
  high: { post: true, bloomScale: 0.5, bloomStrength: 0.8 },
  medium: { post: true, bloomScale: 0.25, bloomStrength: 0.65 },
  low: { post: false, bloomScale: 0, bloomStrength: 0 },
};

export function isQualityLevel(value: unknown): value is QualityLevel {
  return value === "high" || value === "medium" || value === "low";
}
