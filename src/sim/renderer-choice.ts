// Active_Renderer resolution. Pure (Requirements 48.4, 48.7, 49.1, 56.8).
import type { QualityLevel } from "./quality.ts";

export type RendererChoice = "3d" | "simple";
export type ActiveRenderer = "3d" | "simple";

export const RENDERER_CHOICES: readonly RendererChoice[] = ["3d", "simple"];

export function isRendererChoice(value: unknown): value is RendererChoice {
  return value === "3d" || value === "simple";
}

/**
 * Simple whenever WebGL2 is unavailable, a Context_Loss happened or adaptive quality reached
 * `simple`; otherwise the saved choice, 3D by default.
 */
export function activeRenderer(choice: RendererChoice | undefined, webgl2: boolean, contextLost: boolean, quality: QualityLevel = "high"): ActiveRenderer {
  if (!webgl2 || contextLost || quality === "simple") return "simple";
  if (choice === "simple") return "simple";
  return "3d";
}
