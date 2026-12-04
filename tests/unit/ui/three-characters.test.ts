import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AdditiveBlending, Box3, Mesh, MeshLambertMaterial, Vector3 } from "three";
import type { BufferGeometry, Material, Object3D } from "three";
import { describe, expect, it } from "vitest";
import { PET_TYPES, SURVIVOR_TYPES } from "../../../src/model/household.ts";
import { ACCESSORIES, COAT_COLORS, COAT_PATTERNS, HAIR_STYLES, MOBILITY_AIDS, SKIN_TONES } from "../../../src/model/look.ts";
import type { PetLook, SurvivorLook } from "../../../src/model/look.ts";
import { REST_POSE, heldPose, poseAt } from "../../../src/sim/animation.ts";
import { buildCharacter, buildPet, buildSurvivor, patternToken } from "../../../src/ui/three/avatar3d.ts";
import { CHARACTER_TOKENS } from "../../../src/ui/three/characters/constants.ts";
import { AVATAR_MAX_MESHES, WICK_MAX_MESHES } from "../../../src/ui/three/constants.ts";
import { MaterialCache } from "../../../src/ui/three/materials.ts";
import { meshCount } from "../../../src/ui/three/primitives.ts";
import type { Kit } from "../../../src/ui/three/primitives.ts";
import { createPalette } from "../../../src/ui/three/tokens.ts";
import type { TokenSource } from "../../../src/ui/three/tokens.ts";
import { buildWick, ghostPose } from "../../../src/ui/three/wick3d.ts";
import { ROOT, stripCssComments } from "../helpers/source-files.ts";

const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const values = new Map([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
const tokens: TokenSource = (name) => values.get(name) ?? "";
const kit = (): Kit => {
  const palette = createPalette(tokens);
  return { palette, materials: new MaterialCache(palette) };
};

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
const materialsOf = (mesh: Mesh): Material[] => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]);

describe("third-person characters", () => {
  it("defines every character token as a color in tokens.css", () => {
    const palette = createPalette(tokens);
    for (const t of CHARACTER_TOKENS) expect(() => palette.color(t), t).not.toThrow();
  });

  it("keeps every Survivor within 16 meshes for every look and Survivor_Type (Requirement 2.5)", () => {
    const k = kit();
    // Every hair style, accessory and mobility aid on the adult ...
    for (const hairStyle of HAIR_STYLES) {
      for (const accessory of ACCESSORIES) {
        for (const mobilityAid of MOBILITY_AIDS) {
          const f = buildCharacter({ ...PLAIN, hairStyle, accessory, mobilityAid }, k);
          expect(meshCount(f.group), `${hairStyle}/${accessory}/${mobilityAid}`).toBeLessThanOrEqual(AVATAR_MAX_MESHES);
        }
      }
    }
    // ... and every Survivor_Type with each mobility aid (the type changes sizes, not the part list).
    for (const type of SURVIVOR_TYPES) {
      for (const mobilityAid of MOBILITY_AIDS) {
        const f = buildCharacter({ ...PLAIN, hairStyle: "coily", accessory: "headphones", mobilityAid }, k, { type });
        expect(meshCount(f.group), `${type}/${mobilityAid}`).toBeLessThanOrEqual(AVATAR_MAX_MESHES);
      }
    }
  }, 30_000);

  it("gives each hair style its own shape (Requirement 2.1)", () => {
    const k = kit();
    const heads = HAIR_STYLES.map((hairStyle) => {
      const head = buildSurvivor({ ...PLAIN, hairStyle }, k).group.getObjectByName("survivor:head-mesh") as Object3D;
      const s = size(head);
      return `${triCount(head)}|${s.x.toFixed(2)}|${s.y.toFixed(2)}|${s.z.toFixed(2)}`;
    });
    expect(new Set(heads).size).toBe(HAIR_STYLES.length);
  });

  it("gives each Survivor_Type its own proportions and keeps buildSurvivor the adult (Requirement 2.4)", () => {
    const k = kit();
    const shapes = SURVIVOR_TYPES.map((type) => {
      const f = buildCharacter(PLAIN, k, { type });
      const s = size(f.group);
      return { type, height: f.height, ratio: s.y / s.x };
    });
    expect(new Set(shapes.map((s) => s.height.toFixed(2))).size).toBe(SURVIVOR_TYPES.length);
    const h = Object.fromEntries(shapes.map((s) => [s.type, s.height]));
    expect(h["infant"]).toBeLessThan(h["child"] ?? 0);
    expect(h["child"]).toBeLessThan(h["teen"] ?? 0);
    expect(buildSurvivor(PLAIN, k).height).toBeCloseTo(buildCharacter(PLAIN, k, { type: "adult" }).height, 10);
  });

  it("draws every skin tone with the same parts and detail (Requirement 2.6)", () => {
    const k = kit();
    const counts = SKIN_TONES.map((skinTone) => {
      const f = buildSurvivor({ ...PLAIN, skinTone }, k);
      return `${meshCount(f.group)}:${triCount(f.group)}`;
    });
    expect(new Set(counts).size).toBe(1);
  });

  it("builds the wheelchair with a turning wheel group and the cane in the right hand (Requirement 3)", () => {
    const k = kit();
    const chair = buildSurvivor({ ...PLAIN, mobilityAid: "wheelchair" }, k);
    const cane = buildSurvivor({ ...PLAIN, mobilityAid: "cane" }, k);
    const plain = buildSurvivor(PLAIN, k);
    expect(chair.seated).toBe(true);
    expect(chair.wheelRadius).toBeGreaterThan(0);
    const wheels = chair.group.getObjectByName("survivor:wheels");
    expect(wheels).toBeDefined();
    expect(chair.group.getObjectByName("survivor:aid")).toBeDefined();
    expect(plain.group.getObjectByName("survivor:wheels")).toBeUndefined();
    expect(cane.armRight.getObjectByName("survivor:cane")).toBeDefined();
    expect(triCount(cane.armRight)).toBeGreaterThan(triCount(plain.armRight));
    chair.rig.apply(REST_POSE, { wheelAngle: 1.2 });
    const turned = wheels?.rotation.x ?? 0;
    chair.rig.apply(REST_POSE, { wheelAngle: 0 });
    expect(turned - (wheels?.rotation.x ?? 0)).toBeCloseTo(1.2, 10);
    // Same face and same head size for everyone (Requirement 3.4).
    const headOf = (f: typeof plain) => size(f.group.getObjectByName("survivor:head-mesh") as Object3D);
    expect(headOf(chair).x).toBeCloseTo(headOf(plain).x, 5);
    expect(chair.group.getObjectByName("survivor:mouth")).toBeDefined();
  });

  it("applies poses by transforms: blink, brows, mouth shapes, arms and the silly eyes (Requirements 1, 6.1)", () => {
    const f = buildSurvivor(PLAIN, kit());
    const p = f.rig.parts;
    f.rig.apply(REST_POSE);
    const eyeY = p.eyeLeft?.scale.y ?? 0;
    const armZ = f.armLeft.rotation.z;
    const browY = p.browLeft?.position.y ?? 0;
    f.rig.apply({ ...REST_POSE, blink: 1 });
    expect(p.eyeLeft?.scale.y).toBeLessThan(eyeY * 0.2);
    f.rig.apply(heldPose("cheer"));
    expect(f.armLeft.rotation.z).toBeGreaterThan(armZ + 1.5);
    expect(f.armRight.rotation.z).toBeLessThan(-armZ - 1.5);
    expect(p.browLeft?.position.y).toBeGreaterThan(browY);
    f.rig.apply(heldPose("wince"));
    expect(p.mouth?.rotation.z).toBeCloseTo(Math.PI, 5);
    expect(p.browLeft?.rotation.z).toBeLessThan(0);
    expect(p.browRight?.rotation.z).toBeGreaterThan(0);
    f.rig.apply(heldPose("zombified"));
    expect(p.eyeLeft?.scale.x).toBeGreaterThan(p.eyeRight?.scale.x ?? 0);
    // Idempotent: the same pose twice gives the same transforms.
    const pose = poseAt({ timeMs: 1234, seed: 3, reaction: "shrug", reactionMs: 200, walkPhase: 1, walkAmount: 1, seated: false, reduced: false });
    f.rig.apply(pose);
    const once = f.group.getObjectByName("survivor:figure")?.matrix.clone();
    f.rig.apply(pose);
    expect(f.group.getObjectByName("survivor:figure")?.matrix.equals(once ?? f.group.matrix)).toBe(true);
  });

  it("builds every pet type and coat pattern within 16 meshes, each pattern with its own shapes (Requirement 4)", () => {
    const k = kit();
    for (const type of PET_TYPES) {
      const sigs = COAT_PATTERNS.map((coatPattern) => {
        const pet = buildPet(type, { ...PET, coatPattern }, k);
        expect(meshCount(pet.group), `${type}/${coatPattern}`).toBeLessThanOrEqual(AVATAR_MAX_MESHES);
        expect(pet.rig.parts.tail, type).toBeDefined();
        expect(pet.rig.parts.eyes, type).toBeDefined();
        return triCount(pet.group);
      });
      expect(new Set(sigs).size, `${type} patterns`).toBe(COAT_PATTERNS.length);
    }
    // The three pet types have different silhouettes.
    const dims = PET_TYPES.map((type) => {
      const s = size(buildPet(type, PET, k).group);
      return `${s.x.toFixed(2)}|${s.y.toFixed(2)}|${s.z.toFixed(2)}`;
    });
    expect(new Set(dims).size).toBe(PET_TYPES.length);
  });

  it("marks light coats dark and dark coats light", () => {
    for (const coat of COAT_COLORS) {
      for (const pattern of COAT_PATTERNS) expect(patternToken(coat, pattern), `${coat}/${pattern}`).not.toBe(`coat-${coat}`);
    }
  });

  it("builds Wick as a translucent glowing ghost within 12 meshes (Requirement 5)", () => {
    const wick = buildWick(kit());
    expect(meshCount(wick.group)).toBeLessThanOrEqual(WICK_MAX_MESHES);
    expect(wick.lanternLight.intensity).toBeGreaterThan(0);
    expect(wick.lanternLight.castShadow).toBe(false);
    const core = wick.group.getObjectByName("wick:core") as Mesh;
    const body = materialsOf(core)[0] as MeshLambertMaterial;
    expect(body.transparent).toBe(true);
    expect(body.opacity).toBeLessThan(1);
    expect(body.emissiveIntensity).toBeGreaterThan(0);
    const aura = wick.group.getObjectByName("wick:aura") as Mesh;
    expect(materialsOf(aura)[0]?.blending).toBe(AdditiveBlending);
    // Cheer hops and lifts the lantern a little; it never turns the lantern upside down.
    const cheer = ghostPose(heldPose("cheer"));
    expect(Math.abs(cheer.armLeft.raise)).toBeLessThan(1);
    wick.rig.apply(cheer);
    expect(wick.rig.parts.mouth).toBeDefined();
  });
});
