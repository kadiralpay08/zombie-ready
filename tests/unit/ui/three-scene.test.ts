import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Box3, Color, ConeGeometry, DirectionalLight, FrontSide, InstancedMesh, Light, Mesh, MeshBasicMaterial, MeshLambertMaterial, PointLight, SpotLight, Vector3 } from "three";
import type { BufferGeometry, Material, Object3D } from "three";
import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { ACCESSORIES, HAIR_STYLES, MOBILITY_AIDS } from "../../../src/model/look.ts";
import type { SurvivorLook } from "../../../src/model/look.ts";
import { LIGHTNING_AMBIENT_GAIN_LIMIT } from "../../../src/sim/lightning.ts";
import { LIFTABLE_WALLS, ROOM_BOXES, cutawayFor } from "../../../src/sim/house-layout.ts";
import { lightingState } from "../../../src/sim/lighting.ts";
import { PROP_BOXES, PROP_IDS, ROOM_PROPS } from "../../../src/sim/room-props.ts";
import { PARTICLE_BUDGET, particleBudget } from "../../../src/sim/weather.ts";
import { buildSurvivor } from "../../../src/ui/three/avatar3d.ts";
import { AVATAR_MAX_MESHES, DRAW_CALL_BUDGET, MAX_POINT_LIGHTS, SHADOW_MAP_NARROW, SHADOW_MAP_WIDE, TRIANGLE_BUDGET, WICK_MAX_MESHES } from "../../../src/ui/three/constants.ts";
import { createHouseScene } from "../../../src/ui/three/house-scene.ts";
import type { HouseScene } from "../../../src/ui/three/house-scene.ts";
import { MaterialCache } from "../../../src/ui/three/materials.ts";
import { meshCount } from "../../../src/ui/three/primitives.ts";
import type { Kit } from "../../../src/ui/three/primitives.ts";
import { createPalette } from "../../../src/ui/three/tokens.ts";
import type { TokenSource } from "../../../src/ui/three/tokens.ts";
import { rainDropCount } from "../../../src/ui/three/weather3d.ts";
import { ROOT, stripCssComments } from "../helpers/source-files.ts";

// The House_3D scene graph is built without a WebGL context, so its structure and budgets are
// checked here in Node. The real renderer counts come from the chromium-3d e2e test (task 1.14).
const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const values = new Map([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
const tokens: TokenSource = (name) => values.get(name) ?? "";

/** The 3D_Proof sample look: differs from the default, with curly hair, glasses and a wheelchair. */
const SAMPLE: SurvivorLook = { skinTone: "skin-6", hairStyle: "curly", hairColor: "black", outfitColor: "outfit-3", accessory: "glasses", mobilityAid: "wheelchair" };

const makeScene = (viewportWidth = 1280) => createHouseScene({ tokens, look: SAMPLE, room: "kitchen", viewportWidth, seed: 7 });

const lighting = (view: HouseScene, lightsOutPresented: boolean, flashlights: number) =>
  lightingState({ hour: 3, lightsOutPresented, flashlights, threat: "hurricane", fallHour: null, reduced: false, lightning: 0, warmLightCount: view.lights.warm.length });

const materialsOf = (mesh: Mesh): Material[] => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]);
const drawn = (mesh: Mesh): boolean => mesh.visible && materialsOf(mesh).some((m) => m.visible) && !(mesh instanceof InstancedMesh && mesh.count === 0);

function triangles(geometry: BufferGeometry): number {
  const index = geometry.getIndex();
  return (index ? index.count : geometry.getAttribute("position").count) / 3;
}

/** Upper bound of one frame with no frustum culling: every drawn mesh once, plus every shadow caster in the shadow pass. */
function frameCost(root: Object3D): { drawCalls: number; triangles: number } {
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

describe("House_3D scene graph", () => {
  it("names one group per Prop of Requirement 2 in each of the eight rooms (Requirements 2.2 to 2.9, 42.5)", () => {
    const view = makeScene();
    const description = view.describe();
    expect(description.rooms.map((r) => r.room)).toEqual([...STAGE_ROOM_IDS]);
    for (const { room, props } of description.rooms) {
      expect(props, room).toEqual([...ROOM_PROPS[room]]);
      const group = view.scene.getObjectByName(room);
      for (const prop of props) {
        const found = group?.getObjectByName(prop);
        expect(found?.userData["prop"], `${room}/${prop}`).toBe(prop);
        expect(meshCount(found as Object3D), `${room}/${prop}`).toBeGreaterThan(0);
      }
    }
    for (const layer of ["sky", "far-houses", "ground", "roof"]) expect(view.scene.getObjectByName(layer), layer).toBeDefined();
    view.dispose();
  });

  it("stays within the draw-call and triangle budgets with rain on (Requirements 47.1, 47.2)", () => {
    const view = makeScene();
    // The full Particle_Budget_3D (600 drops at 1280 px), not only what the rain asks for.
    view.rain.setCount(particleBudget("3d", 1280), 1280);
    // Lights out with the Flashlight_Beam on: the costliest lighting (Requirement 44.17).
    view.applyLighting(lighting(view, true, 1));
    const cost = frameCost(view.scene);
    expect(cost.drawCalls).toBeLessThanOrEqual(DRAW_CALL_BUDGET);
    expect(cost.triangles).toBeLessThanOrEqual(TRIANGLE_BUDGET);
    // The garage view lifts the least, so it is the costliest focus.
    view.setCutaway(["garage"]);
    const garage = frameCost(view.scene);
    expect(garage.drawCalls).toBeLessThanOrEqual(DRAW_CALL_BUDGET);
    expect(garage.triangles).toBeLessThanOrEqual(TRIANGLE_BUDGET);
    view.dispose();
  });

  it("builds one group per Liftable_Wall and hides exactly the Lifted_Walls (Requirements 42.12, 42.15)", () => {
    const view = makeScene();
    expect([...view.house.walls.keys()].sort()).toEqual(LIFTABLE_WALLS.map((w) => w.id).sort());
    for (const [id, group] of view.house.walls) expect(group.name, id).toBe(id);
    for (const room of STAGE_ROOM_IDS) {
      for (const aspect of [0.8, 1.6]) {
        view.setCutaway([room], aspect);
        const lifted = cutawayFor(room, aspect);
        expect(view.liftedWalls).toEqual(lifted);
        for (const [id, group] of view.house.walls) expect(group.visible, `${room} ${id}`).toBe(!lifted.includes(id));
        // Every Prop of the focused room stays drawn.
        view.scene.updateMatrixWorld(true);
        for (const prop of ROOM_PROPS[room]) {
          let shown = true;
          view.scene.getObjectByName(prop)?.traverseAncestors((a) => {
            if (!a.visible) shown = false;
          });
          expect(shown, `${room}/${prop}`).toBe(true);
        }
      }
    }
    view.setCutaway(["garage"], 1.6);
    const garageWall = view.house.walls.get("outer:garage:right");
    expect(garageWall?.visible).toBe(false);
    expect(garageWall?.children.some((c) => c.name.endsWith(":window")), "the garage window lifts with its wall").toBe(true);
    view.dispose();
  });

  it("draws every Prop inside its Prop box (Requirement 42.13)", () => {
    const view = makeScene();
    view.scene.updateMatrixWorld(true);
    for (const prop of PROP_IDS) {
      const built = new Box3();
      view.scene.getObjectByName(prop)?.traverse((o) => {
        if (o instanceof Mesh && !o.name.endsWith(":outline")) built.expandByObject(o, true);
      });
      const b = PROP_BOXES[prop];
      const eps = 1e-6;
      expect(built.isEmpty(), prop).toBe(false);
      expect(built.min.x, prop).toBeGreaterThanOrEqual(b.min.x - eps);
      expect(built.min.y, prop).toBeGreaterThanOrEqual(b.min.y - eps);
      expect(built.min.z, prop).toBeGreaterThanOrEqual(b.min.z - eps);
      expect(built.max.x, prop).toBeLessThanOrEqual(b.max.x + eps);
      expect(built.max.y, prop).toBeLessThanOrEqual(b.max.y + eps);
      expect(built.max.z, prop).toBeLessThanOrEqual(b.max.z + eps);
    }
    view.dispose();
  });

  it("uses flat-shaded Lambert or unlit materials and no textures (Requirement 42.3)", () => {
    const view = makeScene();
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

  it("keeps the light limits: one shadow caster, 8 or fewer point lights, one spotlight (Requirements 44.6, 47.3, 47.4)", () => {
    for (const [width, size] of [[1280, SHADOW_MAP_WIDE], [390, SHADOW_MAP_NARROW]] as const) {
      const view = makeScene(width);
      const lights: Light[] = [];
      view.scene.traverse((o) => {
        if (o instanceof Light) lights.push(o);
      });
      const casters = lights.filter((l) => l.castShadow);
      expect(casters).toHaveLength(1);
      expect(casters[0]).toBeInstanceOf(DirectionalLight);
      expect((casters[0] as DirectionalLight).shadow.mapSize.x).toBe(size);
      expect(lights.filter((l) => l instanceof PointLight).length).toBeLessThanOrEqual(MAX_POINT_LIGHTS);
      expect(lights.filter((l) => l instanceof SpotLight)).toHaveLength(1);
      // The moonlight and the one Lightning_Flash light (Requirement 13.7); only the moonlight casts shadows.
      expect(lights.filter((l) => l instanceof DirectionalLight)).toHaveLength(2);
      expect(view.lights.flash.castShadow).toBe(false);
      expect(view.lights.flash.intensity).toBe(0);
      expect(view.lights.flashlight.intensity).toBe(0);
      expect(view.scene.fog).not.toBeNull();
      view.dispose();
    }
  });

  it("turns off the warm lights, darkens the windows and hides the flames for lights out (Requirements 44.3, 44.4)", () => {
    const view = makeScene();
    const windowMats = new Set<MeshLambertMaterial>();
    const flameMats = new Set<Material>();
    view.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      for (const m of materialsOf(o)) {
        if (m.name.startsWith("window:") && m instanceof MeshLambertMaterial) windowMats.add(m);
        if (m.name.startsWith("flame:")) flameMats.add(m);
      }
    });
    expect(windowMats.size).toBeGreaterThan(0);
    expect(flameMats.size).toBeGreaterThan(0);
    expect(view.lights.warm.length).toBeGreaterThan(0);
    for (const l of view.lights.warm) expect(l.intensity).toBeGreaterThan(0);
    for (const m of windowMats) expect(m.emissiveIntensity).toBeGreaterThan(0);

    const ambientOn = view.lights.hemisphere.intensity;
    const moonOn = view.lights.moon.intensity;
    view.applyLighting(lighting(view, true, 1));
    for (const l of view.lights.warm) expect(l.intensity).toBe(0);
    for (const m of windowMats) {
      expect(m.emissiveIntensity).toBe(0);
      expect(`#${m.color.getHexString()}`).toBe(`#${createPalette(tokens).color("scene-window-dark").getHexString()}`);
    }
    for (const m of flameMats) expect(m.visible).toBe(false);
    expect(view.lights.hemisphere.intensity).toBeLessThanOrEqual(0.35 * ambientOn);
    expect(view.lights.moon.intensity).toBe(moonOn);

    view.aimFlashlight("kitchen");
    expect(view.lights.flashlight.intensity).toBeGreaterThan(0);
    view.applyLighting(lighting(view, false, 1));
    for (const m of windowMats) expect(m.emissiveIntensity).toBeGreaterThan(0);
    expect(view.lights.hemisphere.intensity).toBe(ambientOn);
    expect(view.lights.flashlight.intensity).toBe(0);
    view.dispose();
  });

  it("builds the Flashlight_Beam as one unlit cone mesh aimed with the spotlight, within the draw-call budget (Requirements 44.16, 44.17)", () => {
    const view = makeScene();
    const beams: Mesh[] = [];
    view.scene.traverse((o) => {
      if (o instanceof Mesh && o.name === "flashlight-beam") beams.push(o);
    });
    expect(beams).toHaveLength(1);
    const beam = beams[0] as Mesh;
    expect(beam).toBe(view.lights.beam);
    const mat = beam.material as Material;
    expect(Array.isArray(beam.material)).toBe(false);
    expect(mat).toBeInstanceOf(MeshBasicMaterial);
    expect(mat.transparent).toBe(true);
    expect(mat.opacity).toBeGreaterThan(0);
    expect(mat.opacity).toBeLessThanOrEqual(0.5);
    expect(mat.depthWrite).toBe(false);
    expect(mat.side).toBe(FrontSide);
    expect(`#${(mat as MeshBasicMaterial).color.getHexString()}`).toBe(`#${createPalette(tokens).color("flashlight-yellow").getHexString()}`);
    expect(beam.castShadow).toBe(false);
    expect(beam.geometry).toBeInstanceOf(ConeGeometry);
    expect((beam.geometry as ConeGeometry).parameters.openEnded).toBe(true);
    expect(beam.visible).toBe(false);

    // The cone's half-angle equals the spotlight angle, and its axis runs from the spotlight to its target.
    const cone = (beam.geometry as ConeGeometry).parameters;
    expect(Math.atan(cone.radius / cone.height)).toBeCloseTo(view.lights.flashlight.angle, 10);
    expect(view.lights.flashlight.penumbra).toBeCloseTo(0.5, 1);

    for (const room of ["kitchen", "garage"] as const) {
      view.setCutaway([room]);
      view.aimFlashlight(room);
      // Lights out hides the candle flames too, so compare lights out without and with a flashlight.
      view.applyLighting(lighting(view, true, 0));
      const off = frameCost(view.scene).drawCalls;
      view.applyLighting(lighting(view, true, 1));
      expect(beam.visible).toBe(true);
      const on = frameCost(view.scene).drawCalls;
      expect(on - off, room).toBe(1);
      expect(on, room).toBeLessThanOrEqual(DRAW_CALL_BUDGET);
      view.scene.updateMatrixWorld(true);
      const apex = beam.getWorldPosition(new Vector3());
      expect(apex.distanceTo(view.lights.flashlight.position), room).toBeLessThan(1e-9);
      const axis = new Vector3(0, -1, 0).applyQuaternion(beam.quaternion);
      const toTarget = view.lights.flashlight.target.position.clone().sub(view.lights.flashlight.position).normalize();
      expect(axis.dot(toTarget), room).toBeCloseTo(1, 9);
      // The target lies on the focused room's floor (kitchen) or back wall (garage, where the car hides the floor).
      const aimAt = view.lights.flashlight.target.position;
      if (room === "kitchen") expect(aimAt.y, room).toBe(ROOM_BOXES[room].min.y);
      else expect(aimAt.z, room).toBe(ROOM_BOXES[room].min.z);
      expect(aimAt.x, room).toBeGreaterThan(ROOM_BOXES[room].min.x);
      expect(aimAt.x, room).toBeLessThan(ROOM_BOXES[room].max.x);
      view.applyLighting(lighting(view, true, 0));
      expect(beam.visible, `${room} without a flashlight`).toBe(false);
    }
    view.dispose();
  });

  it("draws rain within the Particle_Budget_3D and none when stopped (Requirements 11.11, 44.10, 47.5)", () => {
    const view = makeScene();
    for (const width of [1280, 390]) {
      view.rain.setCount(1000, width);
      expect(view.rain.count).toBe(particleBudget("3d", width));
      expect(view.rain.mesh.count).toBe(particleBudget("3d", width));
      view.rain.update(1234, view.family.position);
      for (const quality of ["medium", "low"] as const) {
        view.rain.setCount(1000, width, quality);
        expect(view.rain.count, `${width} px at ${quality}`).toBe(particleBudget("3d", width, quality));
      }
      // The proof's rain asks for most of the 3D budget, well above the old Simple budget.
      view.rain.setCount(rainDropCount(width), width);
      expect(view.rain.count).toBe(rainDropCount(width));
      expect(view.rain.count).toBeGreaterThan(PARTICLE_BUDGET(width));
      expect(view.rain.count).toBeLessThanOrEqual(particleBudget("3d", width));
    }
    expect(rainDropCount(1280)).toBe(480);
    view.rain.setCount(0, 1280);
    expect(view.rain.mesh.visible).toBe(false);
    view.dispose();
  });

  it("shows one Lightning_Flash event of 1 or 2 flashes, and none under reduced motion (Requirements 13.6, 13.7, 44.12)", () => {
    const view = makeScene();
    view.lightning.trigger(0, true);
    expect(view.lightning.active).toBe(false);
    expect(view.lightning.flashes).toBe(0);

    view.lightning.trigger(1000, false);
    expect(view.lightning.active).toBe(true);
    let lit = 0;
    for (let t = 1000; t < 4000 && view.lightning.active; t += 16) lit += view.lightning.tick(t, false);
    expect(view.lightning.active).toBe(false);
    expect(view.lightning.flashes).toBeGreaterThanOrEqual(1);
    expect(view.lightning.flashes).toBeLessThanOrEqual(2);
    expect(lit).toBeGreaterThan(0);
    view.dispose();
  });

  it("lights the sky, the house and the ground together and returns exactly (Requirements 13.7, 13.15, 44.11)", () => {
    for (const stormy of [true, false]) {
      const view = makeScene();
      view.setStormy(stormy);
      const sky = (view.scene.background as Color).clone();
      const hemi = view.lights.hemisphere.intensity;
      const moon = view.lights.moon.intensity;
      view.setLightning(1);
      expect(view.lights.hemisphere.intensity).toBeGreaterThan(hemi);
      expect(view.lights.hemisphere.intensity).toBeLessThanOrEqual(hemi * LIGHTNING_AMBIENT_GAIN_LIMIT);
      expect(view.lights.flash.intensity).toBeGreaterThan(0);
      const flashSky = view.scene.background as Color;
      expect(flashSky.getHexString()).toBe(createPalette(tokens).color("scene-sky-flash").getHexString());
      expect(view.lights.moon.intensity).toBe(moon);
      view.setLightning(0.5);
      expect(view.lights.hemisphere.intensity).toBeGreaterThan(hemi);
      view.setLightning(0);
      expect((view.scene.background as Color).equals(sky)).toBe(true);
      expect(view.lights.hemisphere.intensity).toBe(hemi);
      expect(view.lights.flash.intensity).toBe(0);
      view.dispose();
    }
  });
});

describe("House_3D figures", () => {
  const kit = (): Kit => {
    const palette = createPalette(tokens);
    return { palette, materials: new MaterialCache(palette) };
  };

  it("builds every hair style, accessory and mobility aid within 16 meshes (Requirements 43.2, 43.8)", () => {
    const k = kit();
    for (const hairStyle of HAIR_STYLES) {
      for (const accessory of ACCESSORIES) {
        for (const mobilityAid of MOBILITY_AIDS) {
          const figure = buildSurvivor({ ...SAMPLE, hairStyle, accessory, mobilityAid }, k);
          expect(meshCount(figure.group), `${hairStyle}/${accessory}/${mobilityAid}`).toBeLessThanOrEqual(AVATAR_MAX_MESHES);
        }
      }
    }
  });

  it("gives curly hair, glasses and a wheelchair their own shapes, at the same head size (Requirements 43.2, 43.9)", () => {
    const k = kit();
    const triCount = (look: SurvivorLook): number => {
      let n = 0;
      buildSurvivor(look, k).group.traverse((o) => {
        if (o instanceof Mesh) n += triangles(o.geometry);
      });
      return n;
    };
    const plain: SurvivorLook = { ...SAMPLE, hairStyle: "short-crop", accessory: "none", mobilityAid: "none" };
    expect(triCount({ ...plain, hairStyle: "curly" })).not.toBe(triCount(plain));
    expect(triCount({ ...plain, accessory: "glasses" })).toBeGreaterThan(triCount(plain));
    expect(triCount({ ...plain, mobilityAid: "wheelchair" })).toBeGreaterThan(triCount(plain));
    const standing = buildSurvivor(plain, k);
    const seated = buildSurvivor({ ...plain, mobilityAid: "wheelchair" }, k);
    expect(seated.group.getObjectByName("survivor:aid")).toBeDefined();
    expect(standing.group.getObjectByName("survivor:aid")).toBeUndefined();
    expect(Math.abs(seated.height - standing.height)).toBeLessThan(0.5);
  });

  it("builds Wick within 12 meshes, with a warm lantern light (Requirements 43.4, 43.8)", () => {
    const view = makeScene();
    expect(meshCount(view.wick.group)).toBeLessThanOrEqual(WICK_MAX_MESHES);
    expect(view.wick.lanternLight.intensity).toBeGreaterThan(0);
    expect(view.wick.lanternLight.castShadow).toBe(false);
    expect(meshCount(view.avatar.group)).toBeLessThanOrEqual(AVATAR_MAX_MESHES);
    view.dispose();
  });
});
