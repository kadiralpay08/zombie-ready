// Shared state builders for tests (showtime task 4.4): a member with a Default_Look and the version 1 save.
import { readFileSync } from "node:fs";
import { noFlags } from "../../src/model/household.ts";
import type { Pet, Survivor, SurvivorType, PetType } from "../../src/model/household.ts";
import { defaultPetLook, defaultSurvivorLook } from "../../src/model/look.ts";

/** A Survivor with the Default_Look of its id and type. */
export function survivorWithLook(id: string, type: SurvivorType = "adult", name: string | null = null): Survivor {
  return { id, type, name, flags: noFlags(), look: defaultSurvivorLook(id, type) };
}

/** A Pet with the Default_Look of its id. */
export function petWithLook(id: string, type: PetType = "dog"): Pet {
  return { id, type, look: defaultPetLook(id, type) };
}

/** The version 1 save (no looks, no hunt) as parsed JSON. */
export function stateV1(): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL("./state-v1.json", import.meta.url), "utf8")) as Record<string, unknown>;
}
