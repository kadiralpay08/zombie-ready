// House_3D lights (Requirement 44.2 to 44.7, 44.14 to 44.17, 47.3, 47.4): one cool moonlight
// directional light (the only shadow caster), one hemisphere light, warm point lights in the lamps
// and candles, one flashlight spotlight with its Flashlight_Beam cone mesh (off by default) and a
// light distance fog. Colors come from the tokens, intensities from the pure Lighting_State
// (src/sim/lighting.ts). Lights are never added or removed after creation; switching sets the
// intensity (and the beam's `visible`), so no shader has to be rebuilt.
import { ConeGeometry, DirectionalLight, Fog, FrontSide, HemisphereLight, Mesh, MeshBasicMaterial, Object3D, PointLight, SpotLight, Vector3 } from "three";
import type { Scene } from "three";
import type { LightingState } from "../../sim/lighting.ts";
import {
  BEAM_OPACITY,
  BEAM_OVERSHOOT,
  BEAM_RADIAL_SEGMENTS,
  FLASHLIGHT_ANGLE,
  FLASHLIGHT_DECAY,
  FLASHLIGHT_DISTANCE,
  FLASHLIGHT_INTENSITY,
  FLASHLIGHT_PENUMBRA,
  FOG_FAR,
  FOG_NEAR,
  HEMISPHERE_INTENSITY,
  LIGHTNING_HEMISPHERE_BOOST,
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
  /** The Flashlight_Beam: one open-ended cone mesh, toggled by `visible` (Requirement 44.16, 44.17). */
  readonly beam: Mesh;
  readonly fog: Fog;
  /** Apply a Lighting_State: hemisphere, moonlight, warm lights, flashlight and beam. */
  apply(state: LightingState): void;
  /** Aim the flashlight and the beam from `from` (the hand) at the target `to` on a floor or wall. */
  aim(from: Vector3, to: Vector3): void;
  /** 1 while a Lightning_Flash is lit: the hemisphere light rises from its current Lighting_State value (Requirement 13.6, 44.11). */
  setLightning(level: number): void;
  setFogColor(token: string): void;
  /** Shadow-map size for the viewport width (Requirement 47.3). */
  setShadowSize(viewportWidth: number): void;
}

const DOWN = new Vector3(0, -1, 0);

/**
 * The beam geometry: a unit-length open cone with the SpotLight's half-angle, apex at the origin,
 * opening along -y. The mesh is scaled uniformly to the aim distance, which keeps the angle.
 */
function beamGeometry(): ConeGeometry {
  const g = new ConeGeometry(Math.tan(FLASHLIGHT_ANGLE), 1, BEAM_RADIAL_SEGMENTS, 1, true);
  g.translate(0, -0.5, 0);
  return g;
}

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

  // One mesh, one material, front faces only (a transparent DoubleSide material would draw twice):
  // exactly one extra draw call while it shows (Requirement 44.17).
  const beamMaterial = new MeshBasicMaterial({ color: color("flashlight-yellow"), transparent: true, opacity: BEAM_OPACITY, depthWrite: false, side: FrontSide });
  beamMaterial.name = "flashlight-beam";
  const beam = new Mesh(beamGeometry(), beamMaterial);
  beam.name = "flashlight-beam";
  beam.castShadow = false;
  beam.receiveShadow = false;
  beam.visible = false;
  beam.userData = { decorative: true };

  const fog = new Fog(color("scene-fog-night"), FOG_NEAR, FOG_FAR);
  scene.fog = fog;
  scene.add(moon, target, hemisphere, flashlight, flashTarget, beam, ...warm);

  let ambient = HEMISPHERE_INTENSITY;
  let lightning = 0;
  const applyHemisphere = (): void => {
    hemisphere.intensity = ambient * (lightning > 0 ? LIGHTNING_HEMISPHERE_BOOST : 1);
  };
  const dir = new Vector3();

  return {
    moon,
    hemisphere,
    warm,
    flashlight,
    beam,
    fog,
    apply(state) {
      ambient = state.ambient.intensity;
      applyHemisphere();
      moon.intensity = state.moonlight.intensity;
      warm.forEach((l, i) => {
        l.intensity = state.warmLights[i] ?? 0;
      });
      flashlight.intensity = state.flashlightOn ? FLASHLIGHT_INTENSITY : 0;
      beam.visible = state.flashlightBeam;
    },
    aim(from, to) {
      flashlight.position.copy(from);
      flashTarget.position.copy(to);
      flashTarget.updateMatrixWorld();
      dir.subVectors(to, from);
      const length = dir.length();
      beam.position.copy(from);
      if (length > 0) beam.quaternion.setFromUnitVectors(DOWN, dir.divideScalar(length));
      beam.scale.setScalar(Math.max(length, 1e-3) * BEAM_OVERSHOOT);
    },
    setLightning(level) {
      lightning = level;
      applyHemisphere();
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
