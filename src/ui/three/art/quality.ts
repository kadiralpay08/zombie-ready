// Post_Pipeline settings per Quality_Level (art-pass Requirements 8 and 9). Pure: no DOM, no three.
// Lane A's Quality_Controller (showtime Requirement 56, src/sim/quality.ts) is the only code that
// measures frames and picks the Quality_Level (lanes.md rule 10). This module only says what the
// art pass runs at each level, and which level to assume when no controller has given one yet.
import { NARROW_MAX_WIDTH } from "../../../sim/camera.ts";

/** The showtime Quality_Levels, from the highest to the lowest (showtime Requirement 56.1). */
export type QualityLevel = "high" | "medium" | "low" | "simple";
export const QUALITY_LEVELS: readonly QualityLevel[] = ["high", "medium", "low", "simple"];

const SOFTWARE = /swiftshader|llvmpipe|softpipe|microsoft basic render|software/i;

/** True when the WebGL renderer string names a software rasterizer. */
export function isSoftwareGpu(renderer: string): boolean {
  return SOFTWARE.test(renderer);
}

/**
 * The level House_3D assumes until a Quality_Controller sets one (Requirement 9.1): `low` on a
 * software rasterizer, where a bloom pass would only burn CPU, else `high` (showtime 56.5). This
 * reads no frame time.
 */
export function defaultQuality(renderer: string): QualityLevel {
  return isSoftwareGpu(renderer) ? "low" : "high";
}

export interface PostSettings {
  /** Render through the Post_Pipeline. */
  readonly post: boolean;
  /** Bloom resolution as a fraction of the drawing buffer (0 when off). */
  readonly bloomScale: number;
  readonly bloomStrength: number;
  /** FXAA on the final image. */
  readonly fxaa: boolean;
}

const OFF: PostSettings = { post: false, bloomScale: 0, bloomStrength: 0, fxaa: false };

/** What the Post_Pipeline runs at a Quality_Level and viewport width (Requirement 8.1 to 8.3). */
export function postSettings(level: QualityLevel, viewportWidth: number): PostSettings {
  const narrow = viewportWidth <= NARROW_MAX_WIDTH;
  switch (level) {
    case "high":
      return { post: true, bloomScale: narrow ? 0.35 : 0.5, bloomStrength: 0.55, fxaa: true };
    case "medium":
      return { post: true, bloomScale: 0.25, bloomStrength: 0.42, fxaa: true };
    case "low":
    case "simple":
      return OFF;
  }
}

export function isQualityLevel(value: unknown): value is QualityLevel {
  return value === "high" || value === "medium" || value === "low" || value === "simple";
}
