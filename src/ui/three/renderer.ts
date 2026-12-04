// The one WebGLRenderer and its 3D_Canvas (Requirements 42.7 to 42.9, 46.7, 49): antialias on, no
// post-processing, pixel ratio from the pure DPR_Cap, resized to its panel, moonlight shadows
// enabled, and webglcontextlost / webglcontextrestored hooks. The canvas is decorative:
// aria-hidden, role presentation, no tabindex and no fallback content (Requirement 53.1).
import { PCFShadowMap, WebGLRenderer } from "three";
import { dprCap } from "../../sim/camera.ts";

export interface RendererHandle {
  readonly renderer: WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  /**
   * Size the canvas to its panel and apply the DPR_Cap. Returns the CSS size. `maxRatio` lowers the
   * pixel ratio further for the adaptive Quality_Levels (Requirement 56.4); without it only the cap applies.
   */
  fit(maxRatio?: number): { width: number; height: number };
  /** Move the one canvas to another Scene_Panel without a second WebGL context (Requirement 42.7). */
  moveTo(next: HTMLElement): void;
  dispose(): void;
}

export interface RendererHooks {
  readonly onContextLost?: () => void;
  readonly onContextRestored?: () => void;
}

export const CANVAS_CLASS = "house3d-canvas";

export function createRenderer(first: HTMLElement, hooks: RendererHooks = {}): RendererHandle {
  let parent = first;
  const canvas = document.createElement("canvas");
  canvas.className = CANVAS_CLASS;
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("role", "presentation");
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  // Art pass: the Post_Pipeline draws several passes per frame, so House_3D resets the info counters itself
  // and they report the whole frame (art-pass Requirement 8.7).
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  parent.append(canvas);

  const lost = (event: Event): void => {
    // Let the browser try to restore; the App still stays on Simple (Requirement 49.4).
    event.preventDefault();
    hooks.onContextLost?.();
  };
  const restored = (): void => hooks.onContextRestored?.();
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);

  const fit = (maxRatio?: number): { width: number; height: number } => {
    const width = Math.max(1, Math.round(parent.clientWidth));
    const height = Math.max(1, Math.round(parent.clientHeight));
    const cap = dprCap(window.devicePixelRatio, window.innerWidth);
    const ratio = maxRatio !== undefined && maxRatio > 0 ? Math.min(cap, maxRatio) : cap;
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    return { width, height };
  };

  return {
    renderer,
    canvas,
    fit,
    moveTo(next) {
      parent = next;
      next.append(canvas);
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      renderer.dispose();
      canvas.remove();
    },
  };
}
