// Wick, the Ghost_Guide, for House_3D (Requirement 43.4; art-direction.md "Ghost_Guide: Wick"):
// a small round pale ghost-green body with a wobbly hem of spheres, big kind eyes, a tiny smile,
// rosy cheeks, and a little lantern in one stubby arm with a small warm light inside. Original.
import { Group, PointLight } from "three";
import { LANTERN_LIGHT_DISTANCE, LANTERN_LIGHT_INTENSITY, WARM_LIGHT_DECAY } from "./constants.ts";
import { PartSet, capsule, cylinder, sphere } from "./primitives.ts";
import type { Kit } from "./primitives.ts";

const BODY: string = "ghost-green";
const BODY_Y = 0.5;
const BODY_R = 0.32;

export interface WickFigure {
  readonly group: Group;
  readonly lanternArm: Group;
  readonly lanternLight: PointLight;
}

export function buildWick(kit: Kit, name = "wick"): WickFigure {
  const core = new PartSet()
    .add(sphere(BODY_R), BODY, { at: [0, BODY_Y, 0], scale: [1, 1.12, 0.95] }, { slot: "glow" })
    .add(capsule(0.06, 0.08), BODY, { at: [-0.33, BODY_Y - 0.04, 0.02], rot: [0, 0, -1.0] }, { slot: "glow" });
  // Wobbly hem: a ring of soft bumps at slightly different heights.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    core.add(sphere(0.105), BODY, { at: [Math.sin(a) * 0.22, 0.2 + (i % 2) * 0.03, Math.cos(a) * 0.2] }, { slot: "glow" });
  }
  for (const s of [1, -1]) {
    core.add(sphere(0.065), "scene-outline", { at: [s * 0.11, BODY_Y + 0.08, 0.29], scale: [1, 1.35, 0.5] }, { shell: false });
    core.add(sphere(0.022), "color-white", { at: [s * 0.095, BODY_Y + 0.12, 0.315] }, { shell: false });
    core.add(sphere(0.05), "scene-blush", { at: [s * 0.19, BODY_Y - 0.02, 0.25], scale: [1, 0.6, 0.3] }, { shell: false });
    core.add(capsule(0.014, 0.035), "scene-outline", { at: [s * 0.028, BODY_Y - 0.06, 0.305], rot: [0, 0, -s * 1.15] }, { shell: false });
  }
  const group = new Group();
  group.name = name;
  group.add(core.build(kit, `${name}:core`, { castShadow: true }));

  // The lantern arm: a stubby arm holding a small lantern with a warm glass and a light.
  const lantern = new PartSet()
    .add(capsule(0.06, 0.1), BODY, { at: [0.05, -0.02, 0], rot: [0, 0, 1.0] }, { slot: "glow" })
    .add(capsule(0.012, 0.08), "scene-metal-dark", { at: [0.16, -0.06, 0], rot: [0, 0, 0.3] }, { shell: false })
    .add(cylinder(0.06, 0.07, 0.03), "scene-metal-dark", { at: [0.17, -0.12, 0] })
    .add(cylinder(0.055, 0.055, 0.1), "candle-amber", { at: [0.17, -0.185, 0] }, { slot: "unlit" })
    .add(cylinder(0.07, 0.06, 0.03), "scene-metal-dark", { at: [0.17, -0.25, 0] });
  const lanternArm = lantern.build(kit, `${name}:lantern`, { castShadow: false });
  lanternArm.position.set(0.3, BODY_Y - 0.02, 0.04);
  const lanternLight = new PointLight(kit.palette.color("candle-amber").clone(), LANTERN_LIGHT_INTENSITY, LANTERN_LIGHT_DISTANCE, WARM_LIGHT_DECAY);
  lanternLight.name = `${name}:lantern-light`;
  lanternLight.position.set(0.17, -0.185, 0.05);
  lanternLight.castShadow = false;
  lanternArm.add(lanternLight);
  group.add(lanternArm);
  return { group, lanternArm, lanternLight };
}
