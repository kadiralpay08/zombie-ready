import { describe, expect, it } from "vitest";
import { STRINGS, t } from "../../../src/i18n/index.ts";
import { addPet, addSurvivor, EMPTY_HOUSEHOLD, updateSurvivor } from "../../../src/model/household.ts";
import {
  ACCESSORIES, COAT_COLORS, COAT_PATTERNS, COLLAR_COLORS, HAIR_COLORS, HAIR_STYLES, MOBILITY_AIDS, OUTFIT_COLORS, SKIN_TONES,
  defaultSurvivorLook, describeLook, isValidPetLook, isValidSurvivorLook, rollPetLook, rollSurvivorLook,
} from "../../../src/model/look.ts";

describe("Look_Roll (showtime task 4.1)", () => {
  it("is valid and deterministic for a Seed, an id, a type and a roll", () => {
    for (const type of ["adult", "teen", "child", "infant", "olderAdult"] as const) {
      for (let roll = 0; roll < 20; roll++) {
        const a = rollSurvivorLook(7, "s1", type, roll);
        expect(isValidSurvivorLook(a, type)).toBe(true);
        expect(rollSurvivorLook(7, "s1", type, roll)).toEqual(a);
      }
    }
    for (let roll = 0; roll < 20; roll++) expect(isValidPetLook(rollPetLook("seed", "p1", "dog", roll))).toBe(true);
  });

  it("gives an infant no mobility aid and changes the look as the roll counter grows", () => {
    for (let roll = 0; roll < 50; roll++) expect(rollSurvivorLook(1, "s2", "infant", roll).mobilityAid).toBe("none");
    const looks = new Set(Array.from({ length: 20 }, (_, roll) => JSON.stringify(rollSurvivorLook(1, "s1", "adult", roll))));
    expect(looks.size).toBeGreaterThan(10);
  });

  it("reaches every mobility aid for a non-infant", () => {
    const aids = new Set(Array.from({ length: 200 }, (_, roll) => rollSurvivorLook(3, "s1", "adult", roll).mobilityAid));
    expect([...aids].sort()).toEqual([...MOBILITY_AIDS].sort());
  });
});

describe("the look model in the household (showtime task 4.1)", () => {
  it("gives new members their Default_Look", () => {
    let h = addSurvivor(EMPTY_HOUSEHOLD, { type: "adult", name: null });
    h = addSurvivor(h, { type: "infant", name: null });
    h = addPet(h, "cat");
    expect(h.survivors[0]!.look).toEqual(defaultSurvivorLook("s1", "adult"));
    expect(h.survivors[1]!.look.mobilityAid).toBe("none");
    expect(isValidPetLook(h.pets[0]!.look)).toBe(true);
  });

  it("sets the mobility aid to none for an infant, keeps the other fields, and keeps the look on other type changes", () => {
    const look = { ...defaultSurvivorLook("s1", "adult"), mobilityAid: "wheelchair" as const };
    const h = addSurvivor(EMPTY_HOUSEHOLD, { type: "adult", name: null, look });
    const infant = updateSurvivor(h, "s1", { type: "infant" }).survivors[0]!;
    expect(infant.look).toEqual({ ...look, mobilityAid: "none" });
    const teen = updateSurvivor(h, "s1", { type: "teen" }).survivors[0]!;
    expect(teen.look).toEqual(look);
  });
});

describe("describeLook", () => {
  const look = { skinTone: "skin-6", hairStyle: "curly", hairColor: "black", outfitColor: "outfit-3", accessory: "glasses", mobilityAid: "wheelchair" } as const;

  it("returns a capitalized sentence that names every field", () => {
    const text = describeLook("adult 1", look, t);
    expect(text).toBe("Adult 1 has brown skin, black curly hair and a purple outfit, with glasses and a wheelchair.");
    expect(describeLook("dog 1", { coatColor: "brown", coatPattern: "spots", collarColor: "collar-2" }, t)).toBe("Dog 1 has a brown spotted coat and a blue collar.");
  });

  it("leaves out accessory and aid when none, and says no hair for bald", () => {
    expect(describeLook("child 1", { ...look, hairStyle: "bald", accessory: "none", mobilityAid: "none" }, t)).toBe("Child 1 has brown skin, no hair and a purple outfit.");
  });

  it("keeps a typed name as typed apart from the first letter", () => {
    expect(describeLook("mcDonald", { ...look, accessory: "none", mobilityAid: "none" }, t).startsWith("McDonald has")).toBe(true);
  });

  it("has a string for every option of every list", () => {
    const keys = [
      ...SKIN_TONES.map((v) => `look.skin.${v}`), ...HAIR_STYLES.map((v) => `look.hairStyle.${v}`), ...HAIR_COLORS.map((v) => `look.hairColor.${v}`),
      ...OUTFIT_COLORS.map((v) => `look.outfit.${v}`), ...ACCESSORIES.filter((v) => v !== "none").map((v) => `look.accessory.${v}`),
      ...MOBILITY_AIDS.filter((v) => v !== "none").map((v) => `look.mobility.${v}`), ...COAT_COLORS.map((v) => `look.coat.${v}`),
      ...COAT_PATTERNS.map((v) => `look.pattern.${v}`), ...COLLAR_COLORS.map((v) => `look.collar.${v}`),
    ];
    for (const key of keys) expect(STRINGS[key], key).toBeTruthy();
  });
});
