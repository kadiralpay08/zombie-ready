import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Frustum, InstancedMesh, Matrix4, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { PET_TYPES, SURVIVOR_TYPES } from "../../../src/model/household.ts";
import { defaultPetLook, defaultSurvivorLook } from "../../../src/model/look.ts";
import type { SceneAvatar } from "../../../src/sim/scene.ts";
import { AVATAR_MAX_MESHES, DRAW_CALL_BUDGET } from "../../../src/ui/three/constants.ts";
import { createCameraRig } from "../../../src/ui/three/camera-rig.ts";
import { createFamily3D, slotPosition } from "../../../src/ui/three/family3d.ts";
import { createHouseScene } from "../../../src/ui/three/house-scene.ts";
import { meshCount } from "../../../src/ui/three/primitives.ts";
import type { TokenSource } from "../../../src/ui/three/tokens.ts";
import { ROOT, stripCssComments } from "../helpers/source-files.ts";

const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const values = new Map([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
const tokens: TokenSource = (name) => values.get(name) ?? "";

const roster = (reaction: SceneAvatar["reaction"] = "idle", aid: "none" | "wheelchair" = "none"): SceneAvatar[] => [
  ...SURVIVOR_TYPES.map((type, i): SceneAvatar => ({ memberId: `s${i}`, type, reaction, look: { ...defaultSurvivorLook(`s${i}`, type), mobilityAid: i === 0 ? aid : "none" } })),
  ...PET_TYPES.map((type, i): SceneAvatar => ({ memberId: `p${i}`, type, reaction, look: defaultPetLook(`p${i}`, type) })),
];

function setup() {
  const view = createHouseScene({ tokens, look: defaultSurvivorLook("s0", "adult"), room: "livingRoom", viewportWidth: 1280, seed: 1 });
  const family = createFamily3D({ kit: view.kit, parent: view.family, wick: view.wick, onPrimary: (f) => view.replaceAvatar(f) });
  return { view, family };
}

/** Draw calls of the frame the Camera_Rig sees: visible drawn meshes inside the view frustum, shadow casters twice. */
const drawCalls = (root: import("three").Object3D, room: "livingRoom" = "livingRoom"): number => {
  const camera = createCameraRig(room, 1280 / 800).camera;
  camera.updateMatrixWorld(true);
  const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let n = 0;
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (!(o instanceof Mesh) || (o instanceof InstancedMesh && o.count === 0)) return;
    if (o.frustumCulled && !(o instanceof InstancedMesh) && !frustum.intersectsObject(o)) return;
    n += o.castShadow ? 2 : 1;
  });
  return n;
};

describe("House_3D family figures (task 3.12)", () => {
  it("builds one figure per member of every Survivor_Type and Pet type, within the mesh budget", () => {
    const { view, family } = setup();
    const out = family.sync(roster("celebrate", "wheelchair"), "cheer", 0);
    expect(out.rebuilt).toHaveLength(8);
    expect(family.count).toBe(8);
    for (const child of view.family.children) {
      if (child.name.startsWith("survivor:") || child.name.startsWith("pet:")) expect(meshCount(child)).toBeLessThanOrEqual(AVATAR_MAX_MESHES);
    }
    expect(view.avatar).toBe(family.primary);
  });

  it("rebuilds only the member whose look changed and disposes the old figure", () => {
    const { view, family } = setup();
    const avatars = roster();
    family.sync(avatars, "neutral", 0);
    const before = view.family.children.filter((c) => c.name.startsWith("survivor:") || c.name.startsWith("pet:"));
    const changed = avatars.map((a, i): SceneAvatar => (i === 2 && a.type === "child" ? { ...a, look: { ...defaultSurvivorLook("s2", "child"), hairColor: "gray" } } : a));
    const out = family.sync(changed, "neutral", 10);
    expect(out.rebuilt).toEqual(["s2"]);
    const after = view.family.children.filter((c) => c.name.startsWith("survivor:") || c.name.startsWith("pet:"));
    expect(after).toHaveLength(8);
    expect(before.filter((c) => !after.includes(c))).toHaveLength(1);
  });

  it("starts a reaction only when it changes and reports it", () => {
    const { family } = setup();
    expect(family.sync(roster("idle"), "neutral", 0).reacting).toBe(true);
    expect(family.sync(roster("idle"), "neutral", 5).reacting).toBe(false);
    expect(family.sync(roster("wince"), "wince", 9).reacting).toBe(true);
  });

  it("keeps the whole household of eight under the draw call budget in the focused view", () => {
    const { view, family } = setup();
    family.sync(roster("idle", "wheelchair"), "neutral", 0);
    expect(drawCalls(view.scene)).toBeLessThanOrEqual(DRAW_CALL_BUDGET);
  });

  it("gives each slot its own place", () => {
    const keys = new Set(Array.from({ length: 10 }, (_, i) => `${slotPosition(i).x}:${slotPosition(i).z}`));
    expect(keys.size).toBe(10);
  });
});
