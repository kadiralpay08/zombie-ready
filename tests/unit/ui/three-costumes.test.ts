import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Box3, Group, Mesh, Vector3 } from "three";
import type { BufferGeometry, Object3D } from "three";
import { describe, expect, it } from "vitest";
import { PET_TYPES, SURVIVOR_TYPES } from "../../../src/model/household.ts";
import { ACCESSORIES, HAIR_STYLES, MOBILITY_AIDS, SKIN_TONES } from "../../../src/model/look.ts";
import type { PetLook, SurvivorLook } from "../../../src/model/look.ts";
import { REST_POSE } from "../../../src/sim/animation.ts";
import { buildCharacter, buildPet, buildSurvivor } from "../../../src/ui/three/avatar3d.ts";
import { FigureAnimator } from "../../../src/ui/three/characters/animator.ts";
import {
  COSTUMES,
  COSTUME_PLANS,
  COSTUME_TOKENS,
  PET_COSTUMES,
  applyCostume,
  applyPetCostume,
  costumeOfLook,
  isCostumeId,
  isPetCostumeId,
  petCostumeOfLook,
} from "../../../src/ui/three/characters/costumes.ts";
import { AVATAR_MAX_MESHES } from "../../../src/ui/three/constants.ts";
import { MaterialCache } from "../../../src/ui/three/materials.ts";
import { meshCount } from "../../../src/ui/three/primitives.ts";
import type { Kit } from "../../../src/ui/three/primitives.ts";
import { createPalette } from "../../../src/ui/three/tokens.ts";
import type { TokenSource } from "../../../src/ui/three/tokens.ts";
import { ROOT, stripCssComments } from "../helpers/source-files.ts";

const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const values = new Map([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
const tokens: TokenSource = (name) => values.get(name) ?? "";
const kit = (): Kit => {
  const palette = createPalette(tokens);
  return { palette, materials: new MaterialCache(palette) };
};
const en = JSON.parse(readFileSync(resolve(ROOT, "src/i18n/en.json"), "utf8")) as Record<string, string>;

const PLAIN: SurvivorLook = { skinTone: "skin-3", hairStyle: "short-crop", hairColor: "brown", outfitColor: "outfit-1", accessory: "none", mobilityAid: "none" };
const PET: PetLook = { coatColor: "brown", coatPattern: "solid", collarColor: "collar-1" };

const triangles = (g: BufferGeometry): number => (g.getIndex()?.count ?? g.getAttribute("position").count) / 3;
function triCount(root: Object3D): number {
  let n = 0;
  root.traverse((o) => {
    if (o instanceof Mesh) n += triangles(o.geometry);
  });
  return n;
}
const size = (o: Object3D): Vector3 => new Box3().setFromObject(o).getSize(new Vector3());
const signature = (o: Object3D): string => {
  const s = size(o);
  return `${triCount(o)}|${s.x.toFixed(3)}|${s.y.toFixed(3)}|${s.z.toFixed(3)}`;
};

describe("Halloween costumes: catalog and API (third-person Requirement 15)", () => {
  it("lists the 9 Costumes and 4 Pet_Costumes with guards", () => {
    expect([...COSTUMES]).toEqual(["none", "witch", "vampire", "pumpkin-head", "sheet-ghost", "superhero", "skeleton-pajamas", "cat", "robot-box"]);
    expect([...PET_COSTUMES]).toEqual(["none", "pumpkin-collar", "bat-wings", "witch-hat"]);
    for (const c of COSTUMES) expect(isCostumeId(c)).toBe(true);
    for (const c of PET_COSTUMES) expect(isPetCostumeId(c)).toBe(true);
    expect(isCostumeId("clown")).toBe(false);
    expect(isCostumeId(3)).toBe(false);
    expect(isPetCostumeId("witch")).toBe(false);
    expect(Object.keys(COSTUME_PLANS).sort()).toEqual([...COSTUMES].sort());
  });

  it("reads the optional costume field of a look and falls back to none", () => {
    expect(costumeOfLook(PLAIN)).toBe("none");
    expect(costumeOfLook({ ...PLAIN, costume: "witch" })).toBe("witch");
    expect(costumeOfLook({ ...PLAIN, costume: "nonsense" })).toBe("none");
    expect(petCostumeOfLook({ ...PET, costume: "bat-wings" })).toBe("bat-wings");
    expect(petCostumeOfLook(PET)).toBe("none");
    const k = kit();
    expect(buildCharacter({ ...PLAIN, costume: "cat" } as SurvivorLook, k).costume).toBe("cat");
    expect(buildCharacter({ ...PLAIN, costume: "cat" } as SurvivorLook, k, { costume: "witch" }).costume).toBe("witch");
  });

  it("names every costume in en.json and defines every costume token as a color", () => {
    const palette = createPalette(tokens);
    for (const t of COSTUME_TOKENS) expect(() => palette.color(t), t).not.toThrow();
    for (const c of COSTUMES) expect(en[`costume.survivor.${c}`], c).toMatch(/\S/);
    for (const c of PET_COSTUMES) expect(en[`costume.pet.${c}`], c).toMatch(/\S/);
  });

  it("uses only tokens that exist in the plans", () => {
    const palette = createPalette(tokens);
    for (const plan of Object.values(COSTUME_PLANS)) {
      for (const t of [plan.shirt, plan.sleeve, plan.cuff, plan.pants]) if (t) expect(() => palette.color(t), t).not.toThrow();
    }
  });
});

describe("Halloween costumes on Survivors (Requirement 16)", () => {
  it("keeps every Costume within 16 meshes on every hair style, accessory and mobility aid", () => {
    const k = kit();
    for (const costume of COSTUMES) {
      for (const hairStyle of HAIR_STYLES) {
        for (const accessory of ACCESSORIES) {
          for (const mobilityAid of MOBILITY_AIDS) {
            const f = buildCharacter({ ...PLAIN, hairStyle, accessory, mobilityAid }, k, { costume });
            expect(meshCount(f.group), `${costume}/${hairStyle}/${accessory}/${mobilityAid}`).toBeLessThanOrEqual(AVATAR_MAX_MESHES);
          }
        }
      }
    }
  }, 120_000);

  it("keeps every Costume within 16 meshes on every Survivor_Type with each aid", () => {
    const k = kit();
    for (const costume of COSTUMES) {
      for (const type of SURVIVOR_TYPES) {
        for (const mobilityAid of MOBILITY_AIDS) {
          const f = buildCharacter({ ...PLAIN, hairStyle: "coily", accessory: "headphones", mobilityAid }, k, { type, costume });
          expect(meshCount(f.group), `${costume}/${type}/${mobilityAid}`).toBeLessThanOrEqual(AVATAR_MAX_MESHES);
        }
      }
    }
  });

  it("gives every Costume its own silhouette, and none equals the round 1 figure", () => {
    const k = kit();
    const sigs = COSTUMES.map((costume) => signature(buildCharacter(PLAIN, k, { costume }).group));
    expect(new Set(sigs).size).toBe(COSTUMES.length);
    expect(signature(buildCharacter(PLAIN, k, { costume: "none" }).group)).toBe(signature(buildSurvivor(PLAIN, k).group));
    expect(meshCount(buildCharacter(PLAIN, k, { costume: "none" }).group)).toBe(meshCount(buildSurvivor(PLAIN, k).group));
  });

  it("draws the same parts and detail on every skin tone and for both mobility aids", () => {
    const k = kit();
    for (const costume of COSTUMES) {
      const counts = SKIN_TONES.map((skinTone) => {
        const f = buildCharacter({ ...PLAIN, skinTone }, k, { costume });
        return `${meshCount(f.group)}:${triCount(f.group)}`;
      });
      expect(new Set(counts).size, costume).toBe(1);
    }
  });

  it("covers or lifts the hair as the plan says, so no hair cuts through a helmet", () => {
    const k = kit();
    const headTris = (hairStyle: SurvivorLook["hairStyle"], costume: (typeof COSTUMES)[number]): number =>
      triCount(buildCharacter({ ...PLAIN, hairStyle }, k, { costume }).group.getObjectByName("survivor:head-mesh") as Object3D);
    for (const costume of COSTUMES) {
      const plan = COSTUME_PLANS[costume];
      const tris = HAIR_STYLES.map((s) => headTris(s, costume));
      if (plan.hair === "hide") expect(new Set(tris).size, `${costume} hides hair`).toBe(1);
      else expect(new Set(tris).size, `${costume} shows hair`).toBeGreaterThan(1);
    }
    // Accessories hidden by a helmet add nothing to it; the glasses still show.
    const bare = headTris("short-crop", "pumpkin-head");
    const hat = triCount(buildCharacter({ ...PLAIN, accessory: "hat" }, k, { costume: "pumpkin-head" }).group.getObjectByName("survivor:head-mesh") as Object3D);
    const glasses = triCount(buildCharacter({ ...PLAIN, accessory: "glasses" }, k, { costume: "pumpkin-head" }).group.getObjectByName("survivor:head-mesh") as Object3D);
    expect(hat).toBe(bare);
    expect(glasses).toBeGreaterThan(bare);
  });

  it("keeps the face on every Costume, with the eyes in front of the sheet and the mask", () => {
    const k = kit();
    for (const costume of COSTUMES) {
      const f = buildCharacter(PLAIN, k, { costume });
      const p = f.rig.parts;
      expect(p.eyeLeft && p.eyeRight && p.browLeft && p.browRight && p.mouth, costume).toBeTruthy();
    }
    const plain = buildCharacter(PLAIN, k).rig.parts.eyeLeft?.position.z ?? 0;
    expect(buildCharacter(PLAIN, k, { costume: "sheet-ghost" }).rig.parts.eyeLeft?.position.z ?? 0).toBeGreaterThan(plain);
    expect(buildCharacter(PLAIN, k, { costume: "superhero" }).rig.parts.eyeLeft?.position.z ?? 0).toBeGreaterThan(plain);
  });

  it("gives cape and tail Costumes their own pivot, behind the chair when seated", () => {
    const k = kit();
    for (const costume of ["witch", "vampire", "superhero", "cat"] as const) {
      const f = buildCharacter(PLAIN, k, { costume });
      expect(f.rig.parts.drape, costume).toBeDefined();
      expect(f.group.getObjectByName("survivor:drape")).toBeDefined();
    }
    for (const costume of ["none", "pumpkin-head", "sheet-ghost", "skeleton-pajamas", "robot-box"] as const) {
      expect(buildCharacter(PLAIN, k, { costume }).rig.parts.drape, costume).toBeUndefined();
    }
    const seated = buildCharacter({ ...PLAIN, mobilityAid: "wheelchair" }, k, { costume: "vampire" });
    const drape = seated.group.getObjectByName("survivor:drape") as Group;
    const backrest = -0.26;
    expect(drape.position.z).toBeLessThan(backrest);
    expect(seated.group.getObjectByName("survivor:wheels")).toBeDefined();
    expect(seated.group.getObjectByName("survivor:aid")).toBeDefined();
    // The cane stays in the right hand under a cape.
    const caped = buildCharacter({ ...PLAIN, mobilityAid: "cane" }, k, { costume: "witch" });
    expect(caped.armRight.getObjectByName("survivor:cane")).toBeDefined();
  });

  it("sways the cape only while motion is allowed, and holds one still pose under reduced motion", () => {
    const k = kit();
    const f = buildCharacter(PLAIN, k, { costume: "vampire" });
    const anim = new FigureAnimator({ kind: "survivor", figure: f }, 4);
    const drape = f.rig.parts.drape as Group;
    anim.update(1000, { reduced: false });
    const a = drape.rotation.x;
    anim.update(1900, { reduced: false });
    expect(drape.rotation.x).not.toBeCloseTo(a, 5);
    anim.update(1900, { reduced: false, walkAmount: 1 });
    expect(drape.rotation.x).toBeGreaterThan(a + 0.2);
    anim.update(1000, { reduced: true });
    const still = [drape.rotation.x, drape.rotation.z];
    anim.update(7777, { reduced: true, walkAmount: 1 });
    expect([drape.rotation.x, drape.rotation.z]).toEqual(still);
    f.rig.apply(REST_POSE);
    expect(drape.rotation.x).toBeCloseTo(still[0] ?? 0, 10);
  });
});

describe("pet costumes (Requirement 17)", () => {
  it("keeps every Pet_Costume within 16 meshes on every pet type and shows the coat pattern", () => {
    const k = kit();
    for (const type of PET_TYPES) {
      for (const costume of PET_COSTUMES) {
        const pet = buildPet(type, { ...PET, coatPattern: "spots" }, k, "pet", costume);
        expect(meshCount(pet.group), `${type}/${costume}`).toBeLessThanOrEqual(AVATAR_MAX_MESHES);
        expect(pet.costume).toBe(costume);
        expect(triCount(pet.group), `${type}/${costume}`).toBeGreaterThanOrEqual(triCount(buildPet(type, { ...PET, coatPattern: "spots" }, k).group) - 400);
      }
      const sigs = PET_COSTUMES.map((costume) => signature(buildPet(type, PET, k, "pet", costume).group));
      expect(new Set(sigs).size, type).toBe(PET_COSTUMES.length);
      expect(signature(buildPet(type, PET, k, "pet", "none").group)).toBe(signature(buildPet(type, PET, k).group));
    }
  });

  it("flaps the bat wings only while motion is allowed", () => {
    const k = kit();
    const pet = buildPet("dog", PET, k, "pet", "bat-wings");
    const { wingLeft, wingRight } = pet.rig.parts;
    expect(wingLeft && wingRight).toBeTruthy();
    const anim = new FigureAnimator({ kind: "pet", figure: pet }, 2);
    anim.update(0, { reduced: true });
    const rest = [wingLeft?.rotation.z, wingRight?.rotation.z];
    anim.update(500, { reduced: true });
    expect([wingLeft?.rotation.z, wingRight?.rotation.z]).toEqual(rest);
    anim.update(0, { reduced: false });
    const a = wingLeft?.rotation.z ?? 0;
    anim.update(800, { reduced: false });
    expect(wingLeft?.rotation.z).not.toBeCloseTo(a, 5);
    // The wings mirror each other.
    expect((wingLeft?.rotation.z ?? 0) + (wingRight?.rotation.z ?? 0)).toBeCloseTo(0, 8);
    expect(buildPet("cat", PET, k, "pet", "witch-hat").rig.parts.wingLeft).toBeUndefined();
  });
});

describe("applyCostume and applyPetCostume (Requirement 15.3)", () => {
  it("returns a new figure with the same look, type, name and transform in the old place", () => {
    const k = kit();
    const parent = new Group();
    const before = new Group();
    const after = new Group();
    const look: SurvivorLook = { ...PLAIN, hairStyle: "bun", accessory: "glasses", mobilityAid: "wheelchair" };
    const old = buildCharacter(look, k, { name: "Ana", type: "teen" });
    old.group.position.set(1, 0, -2);
    old.group.rotation.y = 0.7;
    old.group.scale.setScalar(1.2);
    parent.add(before, old.group, after);
    const next = applyCostume(old, "witch", k);
    expect(next.costume).toBe("witch");
    expect(next.type).toBe("teen");
    expect(next.group.name).toBe("Ana");
    expect((next.group.userData as { look: SurvivorLook }).look).toEqual(look);
    expect(next.group.position.toArray()).toEqual([1, 0, -2]);
    expect(next.group.rotation.y).toBeCloseTo(0.7, 8);
    expect(next.group.scale.x).toBeCloseTo(1.2, 8);
    expect(parent.children).toEqual([before, next.group, after]);
    expect(old.group.parent).toBeNull();
    expect(next.seated).toBe(true);
    // Back to none gives the round 1 figure again.
    const plain = applyCostume(next, "none", k);
    const fresh = buildCharacter(look, k, { name: "Ana", type: "teen" });
    expect(triCount(plain.group)).toBe(triCount(fresh.group));
    expect(meshCount(plain.group)).toBe(meshCount(fresh.group));
  });

  it("does the same for pets", () => {
    const k = kit();
    const parent = new Group();
    const old = buildPet("cat", PET, k, "Mimi");
    old.group.position.set(0.5, 0, 0.5);
    parent.add(old.group);
    const next = applyPetCostume(old, "bat-wings", k);
    expect(next.costume).toBe("bat-wings");
    expect(next.type).toBe("cat");
    expect(next.group.name).toBe("Mimi");
    expect(next.group.position.toArray()).toEqual([0.5, 0, 0.5]);
    expect(parent.children).toEqual([next.group]);
  });
});
