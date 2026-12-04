// House_3D lights (Requirement 44.2 to 44.7, 47.3, 47.4): one cool moonlight directional light
// (the only shadow caster), one hemisphere light, warm point lights in the lamps and candles, one
// flashlight spotlight (off by default) and a light distance fog. Colors come from the tokens.
// Lights are never added or removed after creation; switching sets the intensity, so no shader
// has to be rebuilt.
import { DirectionalLight, Fog, HemisphereLight, Object3D, PointLight, SpotLight, Vector3 } from "three";
import type { Scene } from "three";
import { lightningLook } from "../../sim/lightning.ts";
import {
  FLASHLIGHT_ANGLE,
  FLASHLIGHT_DECAY,
  FLASHLIGHT_DISTANCE,
  FLASHLIGHT_INTENSITY,
  FLASHLIGHT_PENUMBRA,
  FOG_FAR,
  FOG_NEAR,
  HEMISPHERE_INTENSITY,
  MAX_POINT_LIGHTS,
  MOONLIGHT_INTENSITY,
  MOONLIGHT_OFFSET,
  MOONLIGHT_TARGET,
  SHADOW_BIAS,
  SHADOW_CAMERA_FAR,
  SHADOW_CAMERA_HALF,
  SHADOW_CAMERA_NEAR,
  SHADOW_NORMAL_BIAS,
  SHADOW_RADIUS,
  WARM_LIGHT_DECAY,
  WARM_LIGHT_DISTANCE,
  WARM_LIGHT_INTENSITY,
  shadowMapSize,
} from "./constants.ts";
import type { Palette } from "./tokens.ts";

export interface HouseLights {
  readonly moon: DirectionalLight;
  readonly hemisphere: HemisphereLight;
  readonly warm: readonly PointLight[];
  readonly flashlight: SpotLight;
  /** The one Lightning_Flash directional light: intensity 0 unless a flash is lit, never a shadow caster. */
  readonly flash: DirectionalLight;
  readonly fog: Fog;
  setWarmLightsOn(on: boolean): void;
  /** Aim the flashlight from `from` into `to`, and switch it on or off (Requirement 44.5). */
  setFlashlight(on: boolean, from: Vector3, to: Vector3): void;
  /**
   * Lightning level in [0, 1]: the hemisphere light and the flash light rise together by the pure
   * `lightningLook` of src/sim/lightning.ts (Requirements 13.7, 13.15, 44.11); 0 restores both exactly.
   */
  setLightning(level: number, reduced?: boolean): void;
  setFogColor(token: string): void;
  /** Shadow-map size for the viewport width (Requirement 47.3). */
  setShadowSize(viewportWidth: number): void;
}

/** Where the Lightning_Flash light shines from, relative to the moonlight target: high, in front and to the left. */
const LIGHTNING_FLASH_OFFSET = { x: -8, y: 22, z: 18 } as const;

export function createLights(scene: Scene, palette: Palette, warmAnchors: readonly Vector3[], viewportWidth: number, extraPointLights: number): HouseLights {
  if (warmAnchors.length + extraPointLights > MAX_POINT_LIGHTS) {
    throw new Error(`House_3D: ${warmAnchors.length + extraPointLights} point lights, more than the limit of ${MAX_POINT_LIGHTS}`);
  }
  const color = (token: string) => palette.color(token).clone();

  const moon = new DirectionalLight(color("scene-moonlight"), MOONLIGHT_INTENSITY);
  moon.name = "moonlight";
  const target = new Object3D();
  target.position.set(MOONLIGHT_TARGET.x, MOONLIGHT_TARGET.y, MOONLIGHT_TARGET.z);
  moon.target = target;
  moon.position.set(MOONLIGHT_TARGET.x + MOONLIGHT_OFFSET.x, MOONLIGHT_TARGET.y + MOONLIGHT_OFFSET.y, MOONLIGHT_TARGET.z + MOONLIGHT_OFFSET.z);
  moon.castShadow = true;
  const cam = moon.shadow.camera;
  cam.left = -SHADOW_CAMERA_HALF;
  cam.right = SHADOW_CAMERA_HALF;
  cam.top = SHADOW_CAMERA_HALF;
  cam.bottom = -SHADOW_CAMERA_HALF;
  cam.near = SHADOW_CAMERA_NEAR;
  cam.far = SHADOW_CAMERA_FAR;
  moon.shadow.radius = SHADOW_RADIUS;
  moon.shadow.bias = SHADOW_BIAS;
  moon.shadow.normalBias = SHADOW_NORMAL_BIAS;
  const size = shadowMapSize(viewportWidth);
  moon.shadow.mapSize.set(size, size);

  const hemisphere = new HemisphereLight(color("scene-hemi-sky"), color("scene-hemi-ground"), HEMISPHERE_INTENSITY);
  hemisphere.name = "hemisphere";

  const warm = warmAnchors.map((at, i) => {
    const light = new PointLight(color("candle-amber"), WARM_LIGHT_INTENSITY, WARM_LIGHT_DISTANCE, WARM_LIGHT_DECAY);
    light.name = `warm-light-${i}`;
    light.position.copy(at);
    light.castShadow = false;
    return light;
  });

  const flashlight = new SpotLight(color("flashlight-yellow"), 0, FLASHLIGHT_DISTANCE, FLASHLIGHT_ANGLE, FLASHLIGHT_PENUMBRA, FLASHLIGHT_DECAY);
  flashlight.name = "flashlight";
  flashlight.castShadow = false;
  const flashTarget = new Object3D();
  flashlight.target = flashTarget;

  // The Lightning_Flash light: cool white from high above the street, so the sky, the front of the
  // house and the ground brighten together. Kept in the scene at intensity 0, so no shader is rebuilt.
  const flash = new DirectionalLight(color("scene-lightning"), 0);
  flash.name = "lightning-flash";
  flash.castShadow = false;
  flash.target = target;
  flash.position.set(MOONLIGHT_TARGET.x + LIGHTNING_FLASH_OFFSET.x, MOONLIGHT_TARGET.y + LIGHTNING_FLASH_OFFSET.y, MOONLIGHT_TARGET.z + LIGHTNING_FLASH_OFFSET.z);

  const fog = new Fog(color("scene-fog-night"), FOG_NEAR, FOG_FAR);
  scene.fog = fog;
  scene.add(moon, target, hemisphere, flashlight, flashTarget, flash, ...warm);

  return {
    moon,
    hemisphere,
    warm,
    flashlight,
    flash,
    fog,
    setWarmLightsOn(on) {
      for (const l of warm) l.intensity = on ? WARM_LIGHT_INTENSITY : 0;
    },
    setFlashlight(on, from, to) {
      flashlight.position.copy(from);
      flashTarget.position.copy(to);
      flashTarget.updateMatrixWorld();
      flashlight.intensity = on ? FLASHLIGHT_INTENSITY : 0;
    },
    setLightning(level, reduced = false) {
      const look = lightningLook(HEMISPHERE_INTENSITY, level, reduced);
      hemisphere.intensity = look.ambient;
      flash.intensity = look.flashLight;
    },
    setFogColor(token) {
      fog.color.copy(palette.color(token));
    },
    setShadowSize(width) {
      const s = shadowMapSize(width);
      if (moon.shadow.mapSize.x === s) return;
      moon.shadow.mapSize.set(s, s);
      if (moon.shadow.map) {
        moon.shadow.map.dispose();
        moon.shadow.map = null;
      }
    },
  };
}
