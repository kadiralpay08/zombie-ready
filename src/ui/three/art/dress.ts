// Runtime art-pass dressing of a House_3D scene (art-pass Requirements 3.4, 7.1, 10): the
// Blob_Shadow under the family, the moonlight aim, and the Ambient_Decor update. house3d.ts calls
// dressScene() once after createHouseScene(); everything here touches only objects the showtime
// scene already exposes, so lights.ts and house-scene.ts stay unchanged.
import type { Mesh } from "three";
import { AVATAR_OFFSET_X, MOONLIGHT_OFFSET, WICK_OFFSET_X } from "../constants.ts";
import type { HouseLights } from "../lights.ts";
import type { HouseScene } from "../house-scene.ts";
import type { Kit } from "../primitives.ts";
import { BLOB_ALPHA, HEMI_GROUND_LIFT, HEMI_SKY_LIFT, MOONLIGHT_LIFT } from "./art-constants.ts";
import { softMesh } from "./soft.ts";
import { moonAzimuth } from "./sky.ts";

/** Elevation of the moonlight: high enough to reach into the open-top upper rooms. */
export const MOONLIGHT_ELEVATION_DEG = 52;

/**
 * Aim the moonlight from the azimuth of the sky moon (Requirement 7.1): it rims the roofs, the
 * trees and the yard from behind, at the showtime distance, with the same target and shadow box.
 */
export function aimMoonlight(lights: HouseLights): void {
  const az = moonAzimuth();
  const dist = Math.hypot(MOONLIGHT_OFFSET.x, MOONLIGHT_OFFSET.y, MOONLIGHT_OFFSET.z);
  const el = (MOONLIGHT_ELEVATION_DEG * Math.PI) / 180;
  const t = lights.moon.target.position;
  lights.moon.position.set(t.x + az.x * Math.cos(el) * dist, t.y + Math.sin(el) * dist, t.z + az.z * Math.cos(el) * dist);
  lights.moon.updateMatrixWorld();
}

/**
 * Lift the fill and the moonlight (Requirement 7.1) by scaling their colors: lights.ts resets only the
 * intensity of the hemisphere light after a Lightning_Flash, so the lift survives it.
 */
export function liftLights(lights: HouseLights): void {
  lights.hemisphere.color.multiplyScalar(HEMI_SKY_LIFT);
  lights.hemisphere.groundColor.multiplyScalar(HEMI_GROUND_LIFT);
  lights.moon.color.multiplyScalar(MOONLIGHT_LIFT);
}

/** Height of the Blob_Shadow above the floor: just over the floor patterns. */
const BLOB_Y = 0.035;

/** Soft dark discs under the Family_Avatar and under Wick (Requirement 3.4). */
export function createFamilyShadow(kit: Kit): Mesh {
  return softMesh(kit, "family:blob-shadow", "soft", "scene-outline", [
    { r: 0.46, at: [AVATAR_OFFSET_X, BLOB_Y, 0], alpha: BLOB_ALPHA, stretch: [1, 0.85] },
    { r: 0.3, at: [WICK_OFFSET_X, BLOB_Y + 0.002, 0], alpha: BLOB_ALPHA * 0.6 },
  ]);
}

export interface ArtDressing {
  /** The Hero_View looks past the row of neighbor houses across the street (they would stand in front of the lawn). */
  setHero(on: boolean): void;
  dispose(): void;
}

/** Add the runtime art to a House_3D scene. */
export function dressScene(view: HouseScene): ArtDressing {
  const blob = createFamilyShadow(view.kit);
  view.family.add(blob);
  aimMoonlight(view.lights);
  liftLights(view.lights);
  const row = view.scene.getObjectByName("far-houses");
  return {
    setHero(on) {
      if (row) row.visible = !on;
    },
    dispose() {
      blob.geometry.dispose();
    },
  };
}
