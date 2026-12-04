// Wick, the Ghost_Guide, as a soft glowing ghost (third-person Requirement 5; Showtime 43.4): a
// translucent round ghost-green body with an emissive glow and a faint additive aura, a wobbly hem,
// big kind eyes, rosy cheeks and a small mouth, a stubby free arm and a stubby arm that holds a little
// lantern with warm amber glass and a small warm light. Original design. At most 12 meshes (10).
import { AdditiveBlending, BackSide, Mesh, MeshBasicMaterial, MeshLambertMaterial, PointLight, SphereGeometry } from "three";
import type { Group, Material } from "three";
import type { Pose } from "../../../sim/animation.ts";
import { LANTERN_LIGHT_DISTANCE, LANTERN_LIGHT_INTENSITY, WARM_LIGHT_DECAY } from "../constants.ts";
import type { MaterialCache } from "../materials.ts";
import { PartSet, capsule, cylinder, sphere } from "../primitives.ts";
import type { Kit } from "../primitives.ts";
import type { Palette } from "../tokens.ts";
import { GHOST_AURA_OPACITY, GHOST_AURA_SCALE, GHOST_BODY_R, GHOST_BODY_Y, GHOST_EMISSIVE, GHOST_OPACITY } from "./constants.ts";
import { CharacterRig, pivot } from "./rig.ts";

const BODY_TOKEN = "ghost-green";
const GLOW_TOKEN = "scene-ghost-glow";

/** The Showtime Wick fields (kept stable for lanes A and B). */
export interface WickFigure {
  readonly group: Group;
  readonly lanternArm: Group;
  readonly lanternLight: PointLight;
}

export interface GhostFigure extends WickFigure {
  readonly rig: CharacterRig;
  readonly freeArm: Group;
  readonly hem: Group;
}

interface GhostMaterials {
  readonly body: MeshLambertMaterial;
  readonly aura: MeshBasicMaterial;
}
const SHARED = new WeakMap<MaterialCache, GhostMaterials>();

/** The translucent glowing body and the aura, shared by every Wick built with the same kit. */
function ghostMaterials(palette: Palette, cache: MaterialCache): GhostMaterials {
  const hit = SHARED.get(cache);
  if (hit) return hit;
  const body = new MeshLambertMaterial({
    color: palette.color(BODY_TOKEN).clone(),
    emissive: palette.color(GLOW_TOKEN).clone(),
    emissiveIntensity: GHOST_EMISSIVE,
    transparent: true,
    opacity: GHOST_OPACITY,
    flatShading: true,
  });
  body.name = "ghost:body";
  const aura = new MeshBasicMaterial({ color: palette.color(GLOW_TOKEN).clone(), transparent: true, opacity: GHOST_AURA_OPACITY, side: BackSide, depthWrite: false, blending: AdditiveBlending });
  aura.name = "ghost:aura";
  const made = { body, aura };
  SHARED.set(cache, made);
  return made;
}

/** The ghost materials of a kit, so a caller that disposes the kit can dispose them too. */
export function ghostMaterialsOf(kit: Kit): readonly Material[] {
  const m = SHARED.get(kit.materials);
  return m ? [m.body, m.aura] : [];
}

function translucent(parts: PartSet, kit: Kit, material: Material, name: string): Mesh {
  const mesh = new Mesh(parts.bodyGeometry(kit.palette), material);
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/** Wick's arms move less than a Survivor's: a stubby wave, never the lantern upside down. */
export function ghostPose(pose: Pose): Pose {
  const limb = (l: Pose["armLeft"], k: number): Pose["armLeft"] => ({ swing: l.swing * 0.3, raise: l.raise * k });
  // The lantern arm (armLeft) lifts less than the free arm, so the lantern stays nearly upright.
  return { ...pose, armLeft: limb(pose.armLeft, 0.18), armRight: limb(pose.armRight, 0.35), legLeft: 0, legRight: 0, lean: pose.lean * 0.5 };
}

export function buildGhost(kit: Kit, name = "wick"): GhostFigure {
  const mats = ghostMaterials(kit.palette, kit.materials);
  const group = pivot(name, 0, 0, 0);
  const figure = pivot(`${name}:figure`, 0, 0.15, 0);
  group.add(figure);
  const y = GHOST_BODY_Y - 0.15;

  figure.add(translucent(new PartSet().add(sphere(GHOST_BODY_R), BODY_TOKEN, { at: [0, y, 0], scale: [1, 1.12, 0.95] }), kit, mats.body, `${name}:core`));
  // A smooth sphere for the aura, so the soft halo has no hard facets.
  const aura = new Mesh(new SphereGeometry(GHOST_BODY_R * GHOST_AURA_SCALE, 24, 16), mats.aura);
  aura.name = `${name}:aura`;
  aura.position.set(0, y + 0.02, 0);
  aura.scale.set(1, 1.12, 1);
  aura.renderOrder = 2;
  figure.add(aura);

  // Wobbly hem: a ring of soft bumps at slightly different heights.
  const hem = pivot(`${name}:hem`, 0, 0.1, 0);
  const hemParts = new PartSet();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    hemParts.add(sphere(0.085), BODY_TOKEN, { at: [Math.sin(a) * 0.19, (i % 2) * 0.03 - 0.02, Math.cos(a) * 0.17] });
  }
  hem.add(translucent(hemParts, kit, mats.body, `${name}:hem-mesh`));
  figure.add(hem);

  // The face turns a little across the body for the glance.
  const face = pivot(`${name}:face`, 0, y, 0);
  const cheeks = new PartSet();
  for (const s of [1, -1]) cheeks.add(sphere(0.05), "scene-blush", { at: [s * 0.19, -0.02, 0.26], scale: [1, 0.6, 0.3] }, { shell: false });
  face.add(cheeks.build(kit, `${name}:cheeks`, { castShadow: false, receiveShadow: false }));
  const eyes = pivot(`${name}:eyes`, 0, 0.08, 0.29);
  const eyeParts = new PartSet();
  for (const s of [1, -1]) {
    eyeParts.add(sphere(0.068), "scene-outline", { at: [s * 0.11, 0, 0], scale: [1, 1.35, 0.5] }, { shell: false });
    eyeParts.add(sphere(0.024), "color-white", { at: [s * 0.11 - 0.018, 0.04, 0.03] }, { shell: false });
    eyeParts.add(sphere(0.01), "color-white", { at: [s * 0.11 + 0.02, -0.03, 0.03] }, { shell: false });
  }
  eyes.add(eyeParts.build(kit, `${name}:eyes-mesh`, { castShadow: false, receiveShadow: false }));
  const mouth = pivot(`${name}:mouth`, 0, -0.055, 0.305);
  mouth.add(new PartSet().add(sphere(0.052, 0.5), "scene-mouth", { rot: [Math.PI, 0, 0], scale: [1, 1, 0.45] }, { shell: false }).build(kit, `${name}:mouth-mesh`, { castShadow: false, receiveShadow: false }));
  face.add(eyes, mouth);
  figure.add(face);

  // The free arm on the left of the picture (the figure's right side).
  const freeArm = pivot(`${name}:free-arm`, -0.31, y - 0.04, 0.02);
  freeArm.add(translucent(new PartSet().add(capsule(0.06, 0.08), BODY_TOKEN, { at: [-0.04, -0.03, 0], rot: [0, 0, -1.0] }), kit, mats.body, `${name}:free-arm-mesh`));
  figure.add(freeArm);

  // The lantern arm: a stubby arm holding a small lantern with a warm glass and a light.
  const lanternArm = pivot(`${name}:lantern`, 0.3, y - 0.02, 0.04);
  lanternArm.add(translucent(new PartSet().add(capsule(0.06, 0.1), BODY_TOKEN, { at: [0.05, -0.02, 0], rot: [0, 0, 1.0] }), kit, mats.body, `${name}:lantern-arm`));
  lanternArm.add(
    new PartSet()
      .add(capsule(0.012, 0.08), "scene-metal-dark", { at: [0.16, -0.06, 0], rot: [0, 0, 0.3] }, { shell: false })
      .add(cylinder(0.06, 0.07, 0.03), "scene-metal-dark", { at: [0.17, -0.12, 0] }, { shell: false })
      .add(sphere(0.02), "scene-metal-dark", { at: [0.17, -0.1, 0] }, { shell: false })
      .add(cylinder(0.07, 0.06, 0.03), "scene-metal-dark", { at: [0.17, -0.25, 0] }, { shell: false })
      .add(capsule(0.008, 0.1), "scene-metal-dark", { at: [0.225, -0.185, 0] }, { shell: false })
      .add(capsule(0.008, 0.1), "scene-metal-dark", { at: [0.115, -0.185, 0] }, { shell: false })
      .build(kit, `${name}:lantern-frame`, { castShadow: false, receiveShadow: false }),
  );
  const glass = new Mesh(new PartSet().add(cylinder(0.05, 0.05, 0.1), "candle-amber", { at: [0.17, -0.185, 0] }).bodyGeometry(kit.palette), kit.materials.get("unlit", "candle-amber"));
  glass.name = `${name}:lantern-glass`;
  lanternArm.add(glass);
  const lanternLight = new PointLight(kit.palette.color("candle-amber").clone(), LANTERN_LIGHT_INTENSITY, LANTERN_LIGHT_DISTANCE, WARM_LIGHT_DECAY);
  lanternLight.name = `${name}:lantern-light`;
  lanternLight.position.set(0.17, -0.185, 0.05);
  lanternLight.castShadow = false;
  lanternArm.add(lanternLight);
  figure.add(lanternArm);

  const rig = new CharacterRig({ figure, head: face, eyes, mouth, armLeft: lanternArm, armRight: freeArm, hem });
  return { group, lanternArm, lanternLight, rig, freeArm, hem };
}
