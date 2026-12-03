// Active_Renderer resolution. Pure (Requirements 48.4, 48.7, 49.1).

export type RendererChoice = "3d" | "simple";
export type ActiveRenderer = "3d" | "simple";

export const RENDERER_CHOICES: readonly RendererChoice[] = ["3d", "simple"];

export function isRendererChoice(value: unknown): value is RendererChoice {
  return value === "3d" || value === "simple";
}

/** Simple whenever WebGL2 is unavailable or a Context_Loss happened; otherwise the saved choice, 3D by default. */
export function activeRenderer(choice: RendererChoice | undefined, webgl2: boolean, contextLost: boolean): ActiveRenderer {
  if (!webgl2 || contextLost) return "simple";
  if (choice === "simple") return "simple";
  return "3d";
}
