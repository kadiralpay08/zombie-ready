import { describe, expect, it } from "vitest";
import {
  ACCESSORIES,
  COAT_COLORS,
  COAT_PATTERNS,
  COLLAR_COLORS,
  HAIR_COLORS,
  HAIR_STYLES,
  MOBILITY_AIDS,
  OUTFIT_COLORS,
  PET_LOOK_OPTIONS,
  SKIN_TONES,
  SURVIVOR_LOOK_OPTIONS,
  defaultPetLook,
  defaultSurvivorLook,
  isValidPetLook,
  isValidSurvivorLook,
} from "../../../src/model/look.ts";
import { PET_TYPES, SURVIVOR_TYPES } from "../../../src/model/household.ts";

const ids = (prefix: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);

describe("Default_Look (Requirements 34.4, 34.6)", () => {
  it("is deterministic and valid for every type", () => {
    for (const id of ids("s", 50)) {
      for (const type of SURVIVOR_TYPES) {
        const look = defaultSurvivorLook(id, type);
        expect(defaultSurvivorLook(id, type)).toEqual(look);
        expect(isValidSurvivorLook(look, type)).toBe(true);
      }
    }
    for (const id of ids("p", 50)) {
      for (const type of PET_TYPES) {
        const look = defaultPetLook(id, type);
        expect(defaultPetLook(id, type)).toEqual(look);
        expect(isValidPetLook(look)).toBe(true);
      }
    }
  });

  it("gives an infant no mobility aid and keeps the other fields of the id", () => {
    for (const id of ids("s", 100)) {
      const infant = defaultSurvivorLook(id, "infant");
      expect(infant.mobilityAid).toBe("none");
      expect({ ...defaultSurvivorLook(id, "adult"), mobilityAid: "none" }).toEqual(infant);
    }
  });

  it("spreads over every option list", () => {
    const survivors = ids("s", 300).map((id) => defaultSurvivorLook(id, "adult"));
    for (const [field, list] of Object.entries(SURVIVOR_LOOK_OPTIONS)) {
      const seen = new Set(survivors.map((l) => l[field as keyof typeof l]));
      expect(seen.size, field).toBe(list.length);
    }
    const pets = ids("p", 300).map((id) => defaultPetLook(id, "dog"));
    for (const [field, list] of Object.entries(PET_LOOK_OPTIONS)) {
      const seen = new Set(pets.map((l) => l[field as keyof typeof l]));
      expect(seen.size, field).toBe(list.length);
    }
  });

  it("gives the first members of a household different looks", () => {
    const looks = ids("s", 6).map((id) => JSON.stringify(defaultSurvivorLook(id, "adult")));
    expect(new Set(looks).size).toBe(6);
    const pets = ids("p", 4).map((id) => JSON.stringify(defaultPetLook(id, "cat")));
    expect(new Set(pets).size).toBe(4);
  });
});

describe("look validation", () => {
  const survivor = defaultSurvivorLook("s1", "adult");
  const pet = defaultPetLook("p1", "dog");

  it("rejects non-objects, missing fields and values outside the lists", () => {
    for (const bad of [null, undefined, 3, "look", [], {}]) {
      expect(isValidSurvivorLook(bad)).toBe(false);
      expect(isValidPetLook(bad)).toBe(false);
    }
    const { hairStyle: _h, ...noHair } = survivor;
    expect(isValidSurvivorLook(noHair)).toBe(false);
    expect(isValidSurvivorLook({ ...survivor, hairStyle: "mohawk" })).toBe(false);
    expect(isValidSurvivorLook({ ...survivor, skinTone: "#ffffff" })).toBe(false);
    expect(isValidPetLook({ ...pet, coatPattern: "plaid" })).toBe(false);
    expect(isValidPetLook({ ...pet, collarColor: 1 })).toBe(false);
  });

  it("rejects a mobility aid on an infant only when the type is given", () => {
    const withCane = { ...survivor, mobilityAid: "cane" };
    expect(isValidSurvivorLook(withCane)).toBe(true);
    expect(isValidSurvivorLook(withCane, "olderAdult")).toBe(true);
    expect(isValidSurvivorLook(withCane, "infant")).toBe(false);
  });
});

describe("look option lists (Requirements 34.1, 34.2)", () => {
  it("have the exact options of the requirement", () => {
    expect(SKIN_TONES).toEqual(["skin-1", "skin-2", "skin-3", "skin-4", "skin-5", "skin-6", "skin-7", "skin-8"]);
    expect(HAIR_STYLES).toEqual(["short-crop", "curly", "long", "ponytail", "bun", "braids", "coily", "bald"]);
    expect(HAIR_COLORS).toEqual(["black", "dark-brown", "brown", "auburn", "blonde", "gray", "white"]);
    expect(OUTFIT_COLORS).toEqual(["outfit-1", "outfit-2", "outfit-3", "outfit-4", "outfit-5", "outfit-6"]);
    expect(ACCESSORIES).toEqual(["none", "glasses", "hat", "headphones", "bow"]);
    expect(MOBILITY_AIDS).toEqual(["none", "cane", "wheelchair"]);
    expect(COAT_COLORS).toEqual(["cream", "brown", "black", "gray", "orange", "white"]);
    expect(COAT_PATTERNS).toEqual(["solid", "spots", "patches", "stripes", "socks", "tuxedo"]);
    expect(COLLAR_COLORS).toEqual(["collar-1", "collar-2", "collar-3", "collar-4", "collar-5", "collar-6"]);
  });

  it("list every look field once, with distinct options and no hex colors", () => {
    expect(Object.keys(SURVIVOR_LOOK_OPTIONS)).toEqual(["skinTone", "hairStyle", "hairColor", "outfitColor", "accessory", "mobilityAid"]);
    expect(Object.keys(PET_LOOK_OPTIONS)).toEqual(["coatColor", "coatPattern", "collarColor"]);
    for (const list of [...Object.values(SURVIVOR_LOOK_OPTIONS), ...Object.values(PET_LOOK_OPTIONS)]) {
      expect(new Set(list).size).toBe(list.length);
      for (const option of list) expect(option).toMatch(/^[a-z][a-z0-9-]*$/);
    }
  });
});
