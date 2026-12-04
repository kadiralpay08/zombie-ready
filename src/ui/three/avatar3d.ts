// A chibi Survivor for House_3D built from a Survivor_Look (Showtime Requirements 43.1, 43.2, 43.8,
// 43.9). The figures live in ./characters/ (third-person spec): expressive faces, 8 hair shapes,
// clothing details, accessories, Survivor_Type proportions, the wheelchair with turning wheels and
// the cane, pets, and a Character_Rig for procedural animation. This module keeps the Showtime API
// stable: `buildSurvivor(look, kit, name)` and `SurvivorFigure`, plus the new exports.
import type { SurvivorLook } from "../../model/look.ts";
import type { Kit } from "./primitives.ts";
import { buildCharacter } from "./characters/survivor.ts";
import type { CharacterFigure } from "./characters/survivor.ts";

export type { CharacterFigure, CharacterOptions, SurvivorFigure } from "./characters/survivor.ts";
export { buildCharacter } from "./characters/survivor.ts";
export { buildPet, patternToken } from "./characters/pet.ts";
export type { PetFigure } from "./characters/pet.ts";
export { CharacterRig } from "./characters/rig.ts";
export { COSTUMES, PET_COSTUMES, applyCostume, applyPetCostume, costumeOfLook, isCostumeId, isPetCostumeId, petCostumeOfLook } from "./characters/costumes.ts";
export type { CostumeId, PetCostumeId } from "./characters/costumes.ts";

/** Build one adult Survivor (the Showtime signature). The result also carries its Character_Rig. */
export function buildSurvivor(look: SurvivorLook, kit: Kit, name = "survivor"): CharacterFigure {
  return buildCharacter(look, kit, { name, type: "adult" });
}
