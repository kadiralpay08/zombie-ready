// The Lighting_State: what the lights of the house do at a moment of the night (Requirement 44).
// Pure and DOM-free; both renderers draw from it. This first version (showtime task 3.27) holds
// the lights-out numbers of the Checkpoint_Fix: after "Lights out" the hemisphere light drops to
// 30 percent, every warm house light goes to 0, the windows go dark, the moonlight stays, and the
// flashlight with its Flashlight_Beam comes on when the Inventory holds a flashlight
// (Requirements 44.3 to 44.5, 44.14 to 44.16). Dawn_Mix (task 3.5), the full state (task 7.6) and
// the whole-scene lightning gain (Lane C's task 3.31, folded in at task 3.41) build on it.
// Light intensities are plain numbers (Requirement 53.4); every color is a Design_Token name.
import type { ThreatId } from "../model/threat.ts";

/** Hemisphere (ambient) light intensity while the house lights are on. */
export const AMBIENT_ON = 1.6;
/** Intensity of each warm point light (lamps and candles) while the house lights are on. */
export const WARM_ON = 4;
/** The cool moonlight; "Lights out" leaves it unchanged so the yard and silhouettes still read. */
export const MOONLIGHT_ON = 0.6;
/** After "Lights out" the ambient is AMBIENT_ON times this factor. Must stay at or below 0.35 (Requirement 44.14). */
export const LIGHTS_OUT_AMBIENT_FACTOR = 0.3;
/** Opacity of the Flashlight_Beam cone. Must stay in (0, 0.5] (Requirement 44.16). */
export const BEAM_OPACITY = 0.25;

export type LightToken = "scene-moonlight" | "scene-hemi-sky" | "candle-amber" | "flashlight-yellow";

export interface LightingInput {
  /** Hour of the night, 0 to 72. */
  readonly hour: number;
  /** True once the "Lights out" Event has been presented. */
  readonly lightsOutPresented: boolean;
  /** Flashlights in the Inventory. */
  readonly flashlights: number;
  readonly threat: ThreatId;
  /** The Fall_Hour when the family was zombified, else null. */
  readonly fallHour: number | null;
  readonly reduced: boolean;
  /** Lightning level in [0, 1]; 0 until the lightning gain is folded in (task 3.41). */
  readonly lightning: number;
  /** Number of warm house lights (lamps and candles) the renderer built. */
  readonly warmLightCount: number;
}

export interface LightingState {
  readonly moonlight: { readonly color: LightToken; readonly intensity: number };
  readonly ambient: { readonly color: LightToken; readonly intensity: number };
  /** Intensity of each warm house light, in the renderer's order. */
  readonly warmLights: readonly number[];
  /** Derived: lamps, candles and lit windows are on. */
  readonly warmLightsOn: boolean;
  /** The flashlight SpotLight is on. */
  readonly flashlightOn: boolean;
  /** The Flashlight_Beam cone mesh is shown (Requirement 44.16). */
  readonly flashlightBeam: boolean;
  readonly windows: "lit" | "dark";
  readonly lightningLevel: number;
}

const count = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export function lightingState(input: LightingInput): LightingState {
  const out = input.lightsOutPresented;
  const flashlight = out && count(input.flashlights) >= 1;
  const warm = out ? 0 : WARM_ON;
  return {
    moonlight: { color: "scene-moonlight", intensity: MOONLIGHT_ON },
    ambient: { color: "scene-hemi-sky", intensity: out ? AMBIENT_ON * LIGHTS_OUT_AMBIENT_FACTOR : AMBIENT_ON },
    warmLights: Array.from({ length: count(input.warmLightCount) }, () => warm),
    warmLightsOn: !out,
    flashlightOn: flashlight,
    flashlightBeam: flashlight,
    windows: out ? "dark" : "lit",
    lightningLevel: input.reduced ? 0 : Math.min(1, Math.max(0, Number.isFinite(input.lightning) ? input.lightning : 0)),
  };
}
