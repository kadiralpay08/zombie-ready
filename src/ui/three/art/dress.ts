// Runtime art-pass dressing of a House_3D scene (art-pass Requirements 3.4, 7.1, 10): the
// Blob_Shadow under the family, the moonlight aim, and the Ambient_Decor update. house3d.ts calls
// dressScene() once after createHouseScene(); everything here touches only objects the showtime
// scene already exposes, so lights.ts and house-scene.ts stay unchanged.
import type { Mesh } from "three";
import { AVATAR_OFFSET_X, WICK_OFFSET_X } from "../constants.ts";
import type { HouseScene } from "../house-scene.ts";
import type { Kit } from "../primitives.ts";
import { BLOB_ALPHA } from "./art-constants.ts";
import { softMesh } from "./soft.ts";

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
  dispose(): void;
}

/** Add the runtime art to a House_3D scene. */
export function dressScene(view: HouseScene): ArtDressing {
  const blob = createFamilyShadow(view.kit);
  view.family.add(blob);
  return {
    dispose() {
      blob.geometry.dispose();
    },
  };
}
