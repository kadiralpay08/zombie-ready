// The Post_Pipeline (art-pass Requirement 8): render, threshold bloom (UnrealBloomPass), output
// (sRGB, the renderer's tone mapping, so token colors stay true), one grade-and-vignette pass and
// FXAA. Only modules of the `three` package (Requirement 8.5). How much of it runs is a pure
// function of the showtime Quality_Level (./quality.ts postSettings, lanes.md rule 10): full at
// `high`, a quarter-size softer bloom at `medium`, nothing at `low` and `simple`, where the frame is
// drawn straight to the canvas with its own antialiasing.
import { Color, Vector2 } from "three";
import type { Camera, Scene, WebGLRenderer } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { FXAAPass } from "three/addons/postprocessing/FXAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import type { Palette } from "../tokens.ts";
import { postSettings } from "./quality.ts";
import type { PostSettings, QualityLevel } from "./quality.ts";

// ---- Pipeline constants (exempt from the token rule, like ../constants.ts) ----
/** Linear luminance above which a pixel blooms: above every moonlit or lamp-lit surface, below the lights. */
export const BLOOM_THRESHOLD = 0.7;
export const BLOOM_RADIUS = 0.5;
/** Shadow lift toward the night-blue grade token, and the slight contrast. */
export const GRADE_LIFT = 0.16;
export const GRADE_CONTRAST = 1.06;
/** Edge darkening of the vignette (Requirement 8.4: at most 35 percent). */
export const VIGNETTE_STRENGTH = 0.3;

const GRADE_SHADER = {
  name: "ArtGradeVignette",
  uniforms: {
    tDiffuse: { value: null },
    shadowTint: { value: new Color() },
    lift: { value: GRADE_LIFT },
    contrast: { value: GRADE_CONTRAST },
    vignette: { value: VIGNETTE_STRENGTH },
    aspect: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 shadowTint;
    uniform float lift;
    uniform float contrast;
    uniform float vignette;
    uniform float aspect;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Lift only the shadows, toward night blue; mid-tones and lights keep their token colors.
      col = mix(col, max(col, shadowTint), lift * (1.0 - smoothstep(0.0, 0.35, l)));
      col = (col - 0.5) * contrast + 0.5;
      vec2 d = (vUv - 0.5) * vec2(min(aspect, 1.6), 1.0);
      float r = length(d) / length(vec2(min(aspect, 1.6), 1.0) * 0.5);
      col *= 1.0 - vignette * smoothstep(0.45, 1.0, r);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

export interface PostPipeline {
  /** True when frames go through the passes (`high` and `medium`). */
  readonly active: boolean;
  readonly level: QualityLevel;
  readonly settings: PostSettings;
  /** Draw one frame: through the passes when active, else straight to the canvas. */
  render(): void;
  /** Resize the passes with the canvas (CSS size and pixel ratio), within the same frame. */
  setSize(width: number, height: number, pixelRatio: number, viewportWidth: number): void;
  setLevel(level: QualityLevel, viewportWidth: number): void;
  dispose(): void;
}

/** Build the Post_Pipeline. The composer is made on the first level that needs it. */
export function createPostPipeline(renderer: WebGLRenderer, scene: Scene, camera: Camera, palette: Palette, level: QualityLevel, viewportWidth: number): PostPipeline {
  let current = level;
  let settings = postSettings(level, viewportWidth);
  let size = { width: 1, height: 1, ratio: 1 };
  let parts: { composer: EffectComposer; bloom: UnrealBloomPass; grade: ShaderPass; fxaa: FXAAPass } | null = null;

  const build = (): NonNullable<typeof parts> => {
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new Vector2(256, 256), settings.bloomStrength, BLOOM_RADIUS, BLOOM_THRESHOLD);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const grade = new ShaderPass(GRADE_SHADER);
    const tint = grade.uniforms["shadowTint"];
    if (tint) tint.value = palette.color("art-grade-shadow").clone();
    composer.addPass(grade);
    const fxaa = new FXAAPass();
    composer.addPass(fxaa);
    return { composer, bloom, grade, fxaa };
  };

  const apply = (): void => {
    if (!settings.post) return;
    parts ??= build();
    const { composer, bloom, grade, fxaa } = parts;
    composer.setPixelRatio(size.ratio);
    composer.setSize(size.width, size.height);
    // UnrealBloomPass halves the size it is given; scale it so the bloom runs at bloomScale.
    const w = size.width * size.ratio;
    const h = size.height * size.ratio;
    bloom.setSize(Math.max(2, Math.round(w * settings.bloomScale * 2)), Math.max(2, Math.round(h * settings.bloomScale * 2)));
    bloom.strength = settings.bloomStrength;
    fxaa.enabled = settings.fxaa;
    const aspect = grade.uniforms["aspect"];
    if (aspect) aspect.value = size.width / Math.max(1, size.height);
  };

  return {
    get active() {
      return settings.post;
    },
    get level() {
      return current;
    },
    get settings() {
      return settings;
    },
    render() {
      if (settings.post && parts) parts.composer.render();
      else renderer.render(scene, camera);
    },
    setSize(width, height, pixelRatio, vw) {
      size = { width, height, ratio: pixelRatio };
      settings = postSettings(current, vw);
      apply();
    },
    setLevel(next, vw) {
      current = next;
      settings = postSettings(next, vw);
      apply();
    },
    dispose() {
      if (!parts) return;
      parts.bloom.dispose();
      parts.grade.dispose();
      parts.fxaa.dispose();
      parts.composer.dispose();
      parts = null;
    },
  };
}

/** The GPU name the browser reports (unmasked when the debug extension exists), or "" when unknown. */
export function rendererName(renderer: WebGLRenderer): string {
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const raw: unknown = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  return typeof raw === "string" ? raw : "";
}