import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DirectionalLight, HemisphereLight, InstancedMesh, Light, Mesh, MeshBasicMaterial, MeshLambertMaterial, PointLight, SpotLight } from "three";
import type { BufferGeometry, Material, Object3D } from "three";
import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import type { SurvivorLook } from "../../../src/model/look.ts";
import { floorWallId } from "../../../src/sim/house-layout.ts";
import { ROOM_PROPS } from "../../../src/sim/room-props.ts";
import { PARTICLE_BUDGET } from "../../../src/sim/weather.ts";
import { NO_CUTAWAY_DRAW_CALL_BUDGET } from "../../../src/ui/three/art/art-constants.ts";
import { familyClearZone, rectsOverlap } from "../../../src/ui/three/art/footprints.ts";
import { DRAW_CALL_BUDGET, MAX_POINT_LIGHTS, TRIANGLE_BUDGET } from "../../../src/ui/three/constants.ts";
import { createHouseScene } from "../../../src/ui/three/house-scene.ts";
import type { HouseScene } from "../../../src/ui/three/house-scene.ts";
import type { TokenSource } from "../../../src/ui/three/tokens.ts";
import { ROOT, stripCssComments } from "../helpers/source-files.ts";

// Art-pass scene checks in Node (Requirements 1.3, 12.1, 12.3, 12.4, 14.1): the dressed House_3D
// keeps its Props and lights, and stays within the showtime scene budgets in the worst case.
const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const values = new Map([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
const tokens: TokenSource = (name) => values.get(name) ?? "";
const SAMPLE: SurvivorLook = { skinTone: "skin-6", hairStyle: "curly", hairColor: "black", outfitColor: "outfit-3", accessory: "glasses", mobilityAid: "wheelchair" };
export const makeArtScene = (viewportWidth = 1280): HouseScene => createHouseScene({ tokens, look: SAMPLE, room: "kitchen", viewportWidth, seed: 7 });

const materialsOf = (mesh: Mesh): Material[] => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]);
const drawn = (mesh: Mesh): boolean => mesh.visible && materialsOf(mesh).some((m) => m.visible) && !(mesh instanceof InstancedMesh && mesh.count === 0);
const triangles = (g: BufferGeometry): number => (g.getIndex()?.count ?? g.getAttribute("position").count) / 3;

/** Upper bound of one frame with no frustum culling: every drawn mesh once, plus every shadow caster in the shadow pass. */
export function frameCost(root: Object3D): { drawCalls: number; triangles: number } {
  let drawCalls = 0;
  let tris = 0;
  root.traverseVisible((o) => {
    if (!(o instanceof Mesh) || !drawn(o)) return;
    const copies = o instanceof InstancedMesh ? o.count : 1;
    const passes = o.castShadow ? 2 : 1;
    drawCalls += passes;
    tris += passes * copies * triangles(o.geometry);
  });
  return { drawCalls, triangles: tris };
}

describe("art-pass House_3D", () => {
  it("keeps every room's Clutter out of the family's clear zone (Requirement 1.5)", () => {
    const view = makeArtScene();
    const clutter = view.house.art?.clutter;
    expect(clutter?.size).toBe(STAGE_ROOM_IDS.length);
    for (const room of STAGE_ROOM_IDS) {
      const items = clutter?.get(room) ?? [];
      expect(items.length, room).toBeGreaterThan(0);
      const zone = familyClearZone(room);
      for (const item of items) expect(rectsOverlap(item, zone), `${room} ${JSON.stringify(item)}`).toBe(false);
    }
    view.dispose();
  });

  it("gives every room one Decor_Set mesh that casts no shadow and hides with the Cutaway (Requirements 1.4, 3.5)", () => {
    const view = makeArtScene();
    for (const room of STAGE_ROOM_IDS) {
      const decor = view.scene.getObjectByName(`${room === "yard" ? "yard:structure" : floorWallId(room)}:decor`);
      expect(decor, room).toBeInstanceOf(Mesh);
      expect((decor as Mesh).castShadow).toBe(false);
    }
    view.setCutaway(["kitchen"]);
    expect(view.house.walls.get("floor:bedroom")?.visible).toBe(false);
    view.dispose();
  });

  it("draws the Exterior, Neighborhood and Sky_Set with the showtime names kept (Requirements 5, 6)", () => {
    const view = makeArtScene();
    const windows = view.scene.getObjectByName("far-houses:windows");
    expect(windows).toBeInstanceOf(Mesh);
    expect((windows as Mesh).material).toBe(view.kit.materials.get("farWindow"));
    const stars = view.scene.getObjectByName("sky:stars");
    expect(stars).toBeInstanceOf(InstancedMesh);
    expect((stars as InstancedMesh).count).toBeGreaterThanOrEqual(150);
    for (const name of ["art:plot", "art:trees:body", "art:grass", "art:hills", "art:fog:back", "art:fog:front", "sky:moon:body", "sky:moon:halo", "sky:clouds:body"]) {
      expect(view.scene.getObjectByName(name), name).toBeDefined();
    }
    expect(view.scene.getObjectByName("art:grass")).toBeInstanceOf(InstancedMesh);
    expect(view.scene.getObjectByName("art:trees:body")).toBeInstanceOf(InstancedMesh);
    view.dispose();
  });

  it("keeps every Prop as a named group with at least one mesh (Requirement 1.3)", () => {
    const view = makeArtScene();
    expect(view.describe().rooms.map((r) => r.props)).toEqual(STAGE_ROOM_IDS.map((r) => [...ROOM_PROPS[r]]));
    view.dispose();
  });

  it("stays within 150 draw calls (200 when no wall is lifted) and 150,000 triangles for every focus, rain on (Requirement 12.1)", () => {
    const view = makeArtScene();
    view.rain.setCount(PARTICLE_BUDGET(1280), 1280);
    const report: string[] = [];
    for (const focus of [[], ...STAGE_ROOM_IDS.map((r) => [r])]) {
      view.setCutaway(focus);
      const cost = frameCost(view.scene);
      report.push(`${focus.join("") || "none"}: ${cost.drawCalls} / ${cost.triangles}`);
      expect(cost.drawCalls, report.join(", ")).toBeLessThanOrEqual(view.liftedWalls.length === 0 ? NO_CUTAWAY_DRAW_CALL_BUDGET : DRAW_CALL_BUDGET);
      expect(cost.triangles, report.join(", ")).toBeLessThanOrEqual(TRIANGLE_BUDGET);
    }
    view.dispose();
  });

  it("keeps the light limits and adds no light (Requirements 7.1, 12.4)", () => {
    const view = makeArtScene();
    const lights: Light[] = [];
    view.scene.traverse((o) => {
      if (o instanceof Light) lights.push(o);
    });
    expect(lights.filter((l) => l.castShadow)).toHaveLength(1);
    expect(lights.filter((l) => l instanceof PointLight).length).toBeLessThanOrEqual(MAX_POINT_LIGHTS);
    expect(lights.filter((l) => l instanceof SpotLight)).toHaveLength(1);
    // The moonlight, plus the one Lightning_Flash light of lane C's lightning (showtime task 3.31); the art pass adds none.
    expect(lights.filter((l) => l instanceof DirectionalLight)).toHaveLength(2);
    expect(lights.filter((l) => l instanceof HemisphereLight)).toHaveLength(1);
    view.dispose();
  });

  it("uses flat-shaded Lambert or Basic materials with no texture (showtime Requirement 42.3)", () => {
    const view = makeArtScene();
    view.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      for (const m of materialsOf(o)) {
        expect(m instanceof MeshLambertMaterial || m instanceof MeshBasicMaterial, m.name).toBe(true);
        if (m instanceof MeshLambertMaterial) expect(m.flatShading, m.name).toBe(true);
        if (m instanceof MeshLambertMaterial || m instanceof MeshBasicMaterial) expect(m.map, m.name).toBeNull();
      }
    });
    view.dispose();
  });
});
