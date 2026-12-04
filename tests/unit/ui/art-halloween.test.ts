import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { dressScene } from "../../../src/ui/three/art/dress.ts";
import { lightingState } from "../../../src/sim/lighting.ts";
import { batPose } from "../../../src/ui/three/art/art-math.ts";
import { familyClearZone, rectsOverlap } from "../../../src/ui/three/art/footprints.ts";
import { BAT_COUNT, LANTERNS, PUMPKIN_PATCH, batMatrix, paperBats, poseBats } from "../../../src/ui/three/art/halloween.ts";
import { ROOM_BOXES } from "../../../src/sim/house-layout.ts";
import { createHouseScene } from "../../../src/ui/three/house-scene.ts";
import { MaterialCache } from "../../../src/ui/three/materials.ts";
import { createPalette } from "../../../src/ui/three/tokens.ts";
import type { TokenSource } from "../../../src/ui/three/tokens.ts";
import { ROOT, stripCssComments } from "../helpers/source-files.ts";

// Halloween_Dressing (art-pass Requirement 4): jack-o'-lanterns where the brief puts them, clear of
// the family, and paper bats that loop slowly above the roof and hold still for a fixed time.
const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const values = new Map([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
const tokens: TokenSource = (name) => values.get(name) ?? "";

describe("art-pass Halloween_Dressing", () => {
  it("puts lit jack-o'-lanterns on the porch and in the yard, clear of the family's stage mark", () => {
    const lit = LANTERNS.filter((l) => l.lit);
    expect(lit.length).toBeGreaterThanOrEqual(4);
    expect(lit.some((l) => l.face === -1)).toBe(true);
    expect(lit.some((l) => l.face === 1)).toBe(true);
    const yard = ROOM_BOXES.yard;
    const zone = familyClearZone("yard");
    expect(rectsOverlap(PUMPKIN_PATCH, zone)).toBe(false);
    for (const l of LANTERNS.filter((p) => p.at[0] >= yard.min.x)) {
      const [x, , z] = l.at;
      const r = l.r * 1.25;
      expect(rectsOverlap({ x0: x - r, z0: z - r, x1: x + r, z1: z + r }, zone)).toBe(false);
    }
  });

  it("flies the paper bats above the roof and poses them the same way for the same time", () => {
    const roofTop = ROOM_BOXES.bedroom.max.y + 1.2;
    for (let i = 0; i < BAT_COUNT; i++) {
      for (const t of [0, 1234, 9000, 45_000]) {
        const p = batPose(i, t);
        expect(p.y).toBeGreaterThan(roofTop);
        const m = batMatrix(p);
        const at = new Vector3().setFromMatrixPosition(m);
        expect(at.distanceTo(new Vector3(p.x, p.y, p.z))).toBeLessThan(1e-9);
      }
    }
    const kit = { palette: createPalette(tokens), materials: new MaterialCache(createPalette(tokens)) };
    const bats = paperBats(kit);
    expect(bats.count).toBe(BAT_COUNT);
    const a = new Matrix4();
    const b = new Matrix4();
    bats.getMatrixAt(0, a);
    poseBats(bats, 5000);
    bats.getMatrixAt(0, b);
    expect(a.equals(b)).toBe(false);
    poseBats(bats, 0);
    bats.getMatrixAt(0, b);
    expect(a.equals(b)).toBe(true);
    bats.geometry.dispose();
    kit.materials.dispose();
  });

  it("builds the dressing into the house and darkens it at lights out (Requirements 4, 7.3)", () => {
    const view = createHouseScene({ tokens, look: { skinTone: "skin-6", hairStyle: "curly", hairColor: "black", outfitColor: "outfit-3", accessory: "glasses", mobilityAid: "wheelchair" }, room: "kitchen", viewportWidth: 1280, seed: 7 });
    const mesh = (name: string): Mesh => {
      const m = view.scene.getObjectByName(name);
      expect(m, name).toBeInstanceOf(Mesh);
      return m as Mesh;
    };
    const faces = mesh("art:plot:ember");
    const porchBulbs = mesh("art:plot:bulb");
    const upperBulbs = mesh("roof:upper:bulb");
    mesh("roof:garage:bulb");
    const pools = mesh("art:light-pools");
    expect(view.scene.getObjectByName("art:bats")).toBeDefined();
    // The porch lamp and the garage strip are lamp shades of the room parts (warm material).
    expect(view.scene.getObjectByName("art:plot:warm")).toBeInstanceOf(Mesh);
    expect(view.scene.getObjectByName("floor:garage:warm")).toBeInstanceOf(Mesh);
    const dark = view.kit.palette.color("art-ember-off").getHex();
    expect((faces.material as MeshBasicMaterial).color.getHex()).not.toBe(dark);
    expect((pools.material as MeshBasicMaterial).visible).toBe(true);
    view.applyLighting(lightingState({ hour: 0, lightsOutPresented: true, flashlights: 0, threat: "hurricane", fallHour: null, reduced: false, lightning: 0, warmLightCount: view.lights.warm.length }));
    expect((faces.material as MeshBasicMaterial).color.getHex()).toBe(dark);
    expect((porchBulbs.material as MeshBasicMaterial).color.r).toBeLessThan(0.3);
    expect((upperBulbs.material as MeshBasicMaterial).color.r).toBeLessThan(0.3);
    expect((pools.material as MeshBasicMaterial).visible).toBe(false);
    view.dispose();
  });

  it("poses the Ambient_Decor over time, and as one still picture under reduced motion (Requirements 10.1, 10.4)", () => {
    const view = createHouseScene({ tokens, look: { skinTone: "skin-6", hairStyle: "curly", hairColor: "black", outfitColor: "outfit-3", accessory: "glasses", mobilityAid: "wheelchair" }, room: "kitchen", viewportWidth: 1280, seed: 7 });
    const art = dressScene(view);
    const bats = view.scene.getObjectByName("art:bats") as InstancedMesh;
    const clouds = view.scene.getObjectByName("sky:clouds");
    const ember = view.kit.materials.get("ember") as MeshBasicMaterial;
    const snapshot = (): string => `${ember.color.getHex()}|${bats.instanceMatrix.array.join(",")}|${clouds?.rotation.y}`;
    art.update(0, true);
    const still = snapshot();
    art.update(7000, false);
    const moving = snapshot();
    expect(moving).not.toBe(still);
    expect(ember.color.r).toBeLessThanOrEqual(view.kit.palette.color("candle-amber").r * 1.25 + 1e-9);
    art.update(91_000, true);
    expect(snapshot()).toBe(still);
    art.dispose();
    view.dispose();
  });
});