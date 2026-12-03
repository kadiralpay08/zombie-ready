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
} from "../../../src/model/look.ts";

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
