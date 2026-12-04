// Material cache keyed by kind and token, so repeated props share one material (Requirement 47.1).
// Lit surfaces are flat-shaded MeshLambertMaterial (Requirement 42.3, design Resolved decision 1).
import { AdditiveBlending, BackSide, Color, DoubleSide, MeshBasicMaterial, MeshLambertMaterial } from "three";
import type { Material } from "three";
import { GHOST_GLOW_EMISSIVE, RAIN_OPACITY, WARM_EMISSIVE, WINDOW_EMISSIVE } from "./constants.ts";
import { BULB_GLOW, BULB_OFF, CLOUD_OPACITY, EMBER_GLOW, HALO_STRENGTH, POOL_STRENGTH } from "./art/art-constants.ts";
import type { TokenName } from "./palette.ts";
import type { Palette } from "./tokens.ts";

/**
 * - `vertex`: flat Lambert with per-vertex token colors (merged props; the token is unused).
 * - `lambert`: flat Lambert in one token color.
 * - `glow`: flat Lambert that also glows softly in its own color (Wick, ghosts).
 * - `window`: house window panes; lit (warm glow) or dark, switched by `setWindowsLit`.
 * - `warm`: lamp shades; glow while the house lights are on.
 * - `flame`: candle flames; drawn only while the house lights are on.
 * - `unlit`: a plain color that ignores lights (moon, lantern glass).
 * - `farWindow`: the windows of the far houses; lit unless `setFarWindowsLit(false)`.
 * - `sky`: the inside of the sky dome, no fog.
 * - `star`: stars on the sky dome, no fog.
 * - `rain`: translucent rain drops.
 * - `outline`: the back-face outline shell (Requirement 2.13), always in `scene-outline`.
 *
 * Art pass (.kiro/specs/art-pass, Requirements 6.5, 7.2, 7.3):
 * - `bulb`: string-light bulbs, unlit with their token colors as vertex colors; dim after lights out.
 * - `ember`: jack-o'-lantern faces, unlit candle amber; dark after lights out.
 * - `pool`: warm Light_Pools on the ground, additive soft discs; hidden after lights out.
 * - `soft`: soft translucent discs in one token (Ground_Fog, Blob_Shadows), per-vertex alpha.
 * - `halo`: additive soft discs in one token with no fog (the moon halo).
 * - `cloud`: translucent flat-shaded clouds with no fog.
 */
export type MaterialKind = "vertex" | "lambert" | "glow" | "window" | "warm" | "flame" | "unlit" | "farWindow" | "sky" | "star" | "rain" | "outline" | "bulb" | "ember" | "pool" | "soft" | "halo" | "cloud";

export const OUTLINE_TOKEN: TokenName = "scene-outline";
const WINDOW_GLASS: TokenName = "scene-window-dark";
const WARM: TokenName = "candle-amber";
/** Kinds whose color is fixed by this module, not by the caller's token. */
const FIXED_COLOR_KINDS: ReadonlySet<MaterialKind> = new Set<MaterialKind>(["vertex", "window", "warm", "flame", "farWindow", "outline", "bulb", "ember", "pool"]);
const EMBER_OFF: TokenName = "art-ember-off";

export class MaterialCache {
  private readonly palette: Palette;
  private readonly cache = new Map<string, Material>();
  private warmOn = true;

  constructor(palette: Palette) {
    this.palette = palette;
  }

  /**
   * The shared material for a kind and token. Kinds with a fixed color ignore `token`, so every
   * caller gets the one material that the lights-out switches below change.
   */
  get(kind: MaterialKind, token: TokenName = ""): Material {
    const key = `${kind}:${FIXED_COLOR_KINDS.has(kind) ? "" : token}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const made = this.make(kind, token);
    made.name = key;
    this.cache.set(key, made);
    return made;
  }

  private color(token: TokenName): Color {
    return this.palette.color(token).clone();
  }

  private make(kind: MaterialKind, token: TokenName): Material {
    switch (kind) {
      case "vertex":
        return new MeshLambertMaterial({ vertexColors: true, flatShading: true });
      case "lambert":
        return new MeshLambertMaterial({ color: this.color(token), flatShading: true });
      case "glow":
        return new MeshLambertMaterial({ color: this.color(token), emissive: this.color(token), emissiveIntensity: GHOST_GLOW_EMISSIVE, flatShading: true });
      case "window":
        return new MeshLambertMaterial({ color: this.color(WINDOW_GLASS), emissive: this.color(WARM), emissiveIntensity: WINDOW_EMISSIVE, flatShading: true });
      case "warm":
        return new MeshLambertMaterial({ color: this.color(WARM), emissive: this.color(WARM), emissiveIntensity: WARM_EMISSIVE, flatShading: true });
      case "flame":
        return new MeshBasicMaterial({ color: this.color(WARM) });
      case "unlit":
        return new MeshBasicMaterial({ color: this.color(token) });
      case "farWindow":
        return new MeshBasicMaterial({ color: this.color(WARM) });
      case "sky":
        return new MeshBasicMaterial({ color: this.color(token), side: BackSide, fog: false, depthWrite: false });
      case "star":
        return new MeshBasicMaterial({ color: this.color(token), fog: false });
      case "rain":
        return new MeshBasicMaterial({ color: this.color(token), transparent: true, opacity: RAIN_OPACITY, depthWrite: false, side: DoubleSide });
      case "outline":
        return new MeshBasicMaterial({ color: this.color(OUTLINE_TOKEN), side: BackSide });
      case "bulb":
        return new MeshBasicMaterial({ vertexColors: true, color: new Color(1, 1, 1).multiplyScalar(this.warmOn ? BULB_GLOW : BULB_OFF) });
      case "ember":
        return new MeshBasicMaterial({ color: this.warmOn ? this.color(WARM).multiplyScalar(EMBER_GLOW) : this.color(EMBER_OFF) });
      case "pool": {
        const m = new MeshBasicMaterial({ vertexColors: true, color: this.color(WARM).multiplyScalar(POOL_STRENGTH), transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
        m.visible = this.warmOn;
        return m;
      }
      case "soft":
        return new MeshBasicMaterial({ vertexColors: true, color: this.color(token), transparent: true, depthWrite: false, side: DoubleSide });
      case "halo":
        return new MeshBasicMaterial({ vertexColors: true, color: this.color(token).multiplyScalar(HALO_STRENGTH), transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, side: DoubleSide });
      case "cloud":
        return new MeshLambertMaterial({ color: this.color(token), transparent: true, opacity: CLOUD_OPACITY, depthWrite: false, fog: false, flatShading: true });
    }
  }

  /** True until lights out (the warm decor follows the house lights). */
  get warmLightsOn(): boolean {
    return this.warmOn;
  }

  /**
   * Candle flicker of the jack-o'-lantern faces and the warm Light_Pools, about 0.8 to 1 (art-pass
   * Requirement 10.1). Ignored after lights out.
   */
  setEmberLevel(level: number): void {
    if (!this.warmOn) return;
    const ember = this.cache.get("ember:");
    if (ember instanceof MeshBasicMaterial) ember.color.copy(this.palette.color(WARM)).multiplyScalar(EMBER_GLOW * level);
    const pool = this.cache.get("pool:");
    if (pool instanceof MeshBasicMaterial) pool.color.copy(this.palette.color(WARM)).multiplyScalar(POOL_STRENGTH * level);
  }

  /** Lights out darkens every house window; lights on makes them glow warm (Requirements 44.3, 44.4). */
  setWindowsLit(lit: boolean): void {
    const m = this.get("window");
    if (m instanceof MeshLambertMaterial) m.emissiveIntensity = lit ? WINDOW_EMISSIVE : 0;
  }

  /** Lamp shades glow and candle flames show only while the house lights are on. */
  setWarmLightsOn(on: boolean): void {
    const shade = this.get("warm");
    if (shade instanceof MeshLambertMaterial) {
      shade.emissiveIntensity = on ? WARM_EMISSIVE : 0;
      shade.color.copy(on ? this.palette.color(WARM) : this.palette.color("scene-linen"));
    }
    this.get("flame").visible = on;
    // Art-pass warm decor (Requirement 7.3): only the materials already made are touched.
    this.warmOn = on;
    const bulb = this.cache.get("bulb:");
    if (bulb instanceof MeshBasicMaterial) bulb.color.setScalar(on ? BULB_GLOW : BULB_OFF);
    const ember = this.cache.get("ember:");
    if (ember instanceof MeshBasicMaterial) ember.color.copy(on ? this.palette.color(WARM) : this.palette.color(EMBER_OFF)).multiplyScalar(on ? EMBER_GLOW : 1);
    const pool = this.cache.get("pool:");
    if (pool) pool.visible = on;
  }

  /** The far houses keep their windows lit unless a later rule darkens them (power outage). */
  setFarWindowsLit(lit: boolean): void {
    const m = this.get("farWindow");
    if (m instanceof MeshBasicMaterial) m.color.copy(this.palette.color(lit ? WARM : WINDOW_GLASS));
  }

  /** Every material made so far (for tests and counters). */
  all(): readonly Material[] {
    return [...this.cache.values()];
  }

  dispose(): void {
    for (const m of this.cache.values()) m.dispose();
    this.cache.clear();
  }
}
