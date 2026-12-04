// The chibi Survivor (third-person Requirements 1 to 3; Showtime Requirements 43.1, 43.2, 43.8, 43.9):
// a rounded torso with a collar and buttons, trousers and rounded shoes, sleeves with cuffs, a sphere
// head with ears, a nose, cheeks, the face of face.ts, one of 8 hair shapes, the accessory and the
// mobility aid, in the proportions of the Survivor_Type. Every skin tone gets the same parts and
// detail. A Survivor in a wheelchair has the same face, size and reactions as everyone else; the
// chair is sturdy and tidy, with rear wheels that turn. At most 16 meshes per figure.
import { Group } from "three";
import type { SurvivorType } from "../../../model/household.ts";
import type { Accessory, HairStyle, MobilityAid, SurvivorLook } from "../../../model/look.ts";
import { hairToken, outfitToken, skinToken } from "../palette.ts";
import type { TokenName } from "../palette.ts";
import { PartSet, box, capsule, cylinder, sphere } from "../primitives.ts";
import type { Kit, Shape } from "../primitives.ts";
import {
  ARM_R,
  ARM_SPREAD,
  BODY_PLANS,
  CASTER_R,
  HAND_R,
  LEG_R,
  SEATED_ARM_SWING,
  SEAT_TOP,
  WHEEL_AXLE_Y,
  WHEEL_AXLE_Z,
  WHEEL_R,
  WHEEL_RING_SEGMENTS,
  WHEEL_X,
} from "./constants.ts";
import type { BodyPlan } from "./constants.ts";
import { bodyCostume, buildDrape, costumeEyeZ, headCostume, legBones, seatedLegBones, sheetEyeHoles, sleeveBones } from "./costume-parts.ts";
import { COSTUME_PLANS, HAIR_LIFT, SHEET_HEAD_SCALE, costumeOfLook } from "./costumes.ts";
import type { CostumeId, CostumePlan } from "./costumes.ts";
import { buildFace } from "./face.ts";
import { CharacterRig, pivot } from "./rig.ts";

const HALF_PI = Math.PI / 2;

/** The Showtime figure fields (kept stable for lanes A and B). */
export interface SurvivorFigure {
  readonly group: Group;
  readonly armLeft: Group;
  readonly armRight: Group;
  /** Top of the head above the floor. */
  readonly height: number;
}

/** A Survivor with its Character_Rig. */
export interface CharacterFigure extends SurvivorFigure {
  readonly rig: CharacterRig;
  readonly type: SurvivorType;
  readonly seated: boolean;
  /** Radius of the rear wheels (the wheel turn is distance / wheelRadius), 0 without a wheelchair. */
  readonly wheelRadius: number;
  /** The Halloween costume worn (`none` for the round 1 figure). */
  readonly costume: CostumeId;
}

export interface CharacterOptions {
  readonly name?: string;
  readonly type?: SurvivorType;
  /** A Halloween costume; without it the `costume` field of the look is read, and otherwise `none`. */
  readonly costume?: CostumeId;
}

/** Layout of one body plan, in the figure's own units (before the overall scale). */
interface Layout {
  readonly plan: BodyPlan;
  readonly hipY: number;
  readonly bodyY: number;
  readonly torsoTop: number;
  /** Neck pivot of the head group, and the head center above it. */
  readonly neckY: number;
  readonly headUp: number;
  readonly shoulderX: number;
  readonly shoulderY: number;
}

function layoutOf(plan: BodyPlan): Layout {
  const hipY = 2 * LEG_R + plan.legLen;
  const bodyY = hipY - 0.02 + plan.bodyLen / 2 + plan.bodyR;
  const torsoTop = bodyY + plan.bodyLen / 2 + plan.bodyR;
  const neckY = torsoTop - 0.04;
  return { plan, hipY, bodyY, torsoTop, neckY, headUp: plan.headR * 0.78 + 0.04, shoulderX: plan.bodyR + 0.03, shoulderY: torsoTop - plan.bodyR * 0.75 };
}

/** Hair around a head centered at (0, cy, 0) of radius r. `bald` has no hair. Each style has its own silhouette. */
function hair(p: PartSet, style: HairStyle, token: TokenName, cy: number, r: number): void {
  const k = r / 0.3;
  const cap = (frac: number, tilt: number, grow = 0.018): void => {
    p.add(sphere(r + grow * k, frac), token, { at: [0, cy, 0], rot: [tilt, 0, 0] });
  };
  switch (style) {
    case "bald":
      return;
    case "short-crop":
      // A neat cap with a small swept fringe.
      cap(0.42, -0.4);
      p.add(sphere(0.09 * k), token, { at: [0.08 * k, cy + 0.24 * k, 0.16 * k], scale: [1.6, 0.6, 0.9], rot: [0, 0, -0.3] });
      return;
    case "curly": {
      cap(0.4, -0.3);
      const ring = (polar: number, azimuths: readonly number[], rr: number): void => {
        for (const a of azimuths) {
          const x = Math.sin(polar) * Math.sin(a);
          const y = Math.cos(polar);
          const z = Math.sin(polar) * Math.cos(a) - 0.25 * Math.sin(polar);
          p.add(sphere(rr * k), token, { at: [x * (r + 0.01 * k), cy + y * (r + 0.01 * k), z * (r + 0.01 * k)] });
        }
      };
      ring(1.05, [0.9, 1.5, 2.1, 2.7, 3.14, 3.6, 4.2, 4.8, 5.4], 0.085);
      ring(0.45, [0, 2.1, 4.2], 0.09);
      return;
    }
    case "long":
      // A side part and long hair down the back to the shoulders.
      cap(0.47, -0.22);
      p.add(box(0.58 * k, 0.56 * k, 0.16 * k, 0.07 * k), token, { at: [0, cy - 0.22 * k, -0.19 * k] });
      for (const s of [1, -1]) p.add(capsule(0.07 * k, 0.32 * k), token, { at: [s * 0.27 * k, cy - 0.17 * k, 0], rot: [0.1, 0, s * 0.08] });
      return;
    case "ponytail":
      cap(0.42, -0.35);
      p.add(sphere(0.05 * k), "scene-fabric-3", { at: [0, cy + 0.1 * k, -0.31 * k] }, { shell: false });
      p.add(capsule(0.075 * k, 0.3 * k), token, { at: [0, cy - 0.06 * k, -0.42 * k], rot: [0.55, 0, 0] });
      p.add(sphere(0.08 * k), token, { at: [0, cy - 0.24 * k, -0.5 * k] });
      return;
    case "bun":
      cap(0.42, -0.35);
      p.add(sphere(0.14 * k), token, { at: [0, cy + 0.32 * k, -0.06 * k] });
      p.add(cylinder(0.1 * k, 0.12 * k, 0.04 * k), "scene-fabric-2", { at: [0, cy + 0.22 * k, -0.04 * k] }, { shell: false });
      return;
    case "braids":
      cap(0.45, -0.3);
      for (const s of [1, -1]) {
        for (let i = 0; i < 3; i++) p.add(sphere(0.065 * k), token, { at: [s * 0.27 * k, cy - (0.12 + i * 0.12) * k, -0.03 * k] });
        p.add(sphere(0.045 * k), "scene-fabric-3", { at: [s * 0.27 * k, cy - 0.5 * k, -0.03 * k] }, { shell: false });
      }
      return;
    case "coily":
      // A big round crown of coils, wider than the head.
      p.add(sphere(0.4 * k, 0.55), token, { at: [0, cy + 0.06 * k, -0.1 * k], scale: [1.1, 1, 1.05], rot: [-0.55, 0, 0] });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.4;
        p.add(sphere(0.12 * k), token, { at: [Math.sin(a) * 0.32 * k, cy + 0.27 * k, Math.cos(a) * 0.27 * k - 0.12 * k] });
      }
      p.add(sphere(0.14 * k), token, { at: [0, cy + 0.38 * k, -0.06 * k] });
      return;
  }
}

/** Accessories on the head group, so they move with the head. */
function accessory(p: PartSet, kind: Accessory, cy: number, r: number, outfit: TokenName): void {
  const k = r / 0.3;
  switch (kind) {
    case "none":
      return;
    case "glasses":
      for (const s of [1, -1]) {
        p.add(cylinder(0.09 * k, 0.09 * k, 0.025 * k), "scene-metal-dark", { at: [s * 0.105 * k, cy + 0.03 * k, 0.3 * k], rot: [HALF_PI, 0, 0] });
        p.add(cylinder(0.072 * k, 0.072 * k, 0.03 * k), "scene-glass", { at: [s * 0.105 * k, cy + 0.03 * k, 0.306 * k], rot: [HALF_PI, 0, 0] }, { shell: false });
        p.add(box(0.02 * k, 0.02 * k, 0.3 * k), "scene-metal-dark", { at: [s * 0.25 * k, cy + 0.04 * k, 0.15 * k], rot: [0, -s * 0.32, 0] }, { shell: false });
      }
      p.add(capsule(0.012 * k, 0.04 * k), "scene-metal-dark", { at: [0, cy + 0.05 * k, 0.31 * k], rot: [0, 0, HALF_PI] }, { shell: false });
      return;
    case "hat":
      p.add(cylinder(0.42 * k, 0.42 * k, 0.035 * k), "scene-fabric-1", { at: [0, cy + 0.2 * k, 0], rot: [-0.12, 0, 0] });
      p.add(cylinder(0.25 * k, 0.28 * k, 0.24 * k), "scene-fabric-1", { at: [0, cy + 0.33 * k, -0.02 * k], rot: [-0.12, 0, 0] });
      p.add(cylinder(0.285 * k, 0.285 * k, 0.05 * k), outfit, { at: [0, cy + 0.25 * k, -0.01 * k], rot: [-0.12, 0, 0] }, { shell: false });
      return;
    case "headphones":
      p.add(capsule(0.03 * k, 0.2 * k), "scene-metal-dark", { at: [0, cy + 0.34 * k, 0], rot: [0, 0, HALF_PI] });
      for (const s of [1, -1]) {
        p.add(capsule(0.03 * k, 0.18 * k), "scene-metal-dark", { at: [s * 0.22 * k, cy + 0.21 * k, 0], rot: [0, 0, s * 0.66] });
        p.add(cylinder(0.1 * k, 0.1 * k, 0.08 * k), "scene-fabric-2", { at: [s * 0.32 * k, cy, 0], rot: [0, 0, HALF_PI] });
      }
      return;
    case "bow":
      for (const s of [1, -1]) {
        p.add(sphere(0.085 * k), "scene-fabric-3", { at: [(0.12 + s * 0.08) * k, cy + 0.27 * k, 0.12 * k], scale: [1.25, 0.8, 0.5], rot: [0, 0, s * 0.3] });
      }
      p.add(sphere(0.04 * k), "scene-fabric-3", { at: [0.12 * k, cy + 0.27 * k, 0.14 * k] }, { shell: false });
      return;
  }
}

/** The torso: shirt in the outfit color, a round collar, two buttons and the trouser top. */
function torso(p: PartSet, l: Layout, outfit: TokenName, cp: CostumePlan): void {
  const { bodyR, bodyLen } = l.plan;
  p.add(capsule(bodyR, bodyLen), cp.shirt ?? outfit, { at: [0, l.bodyY, 0], scale: [1, 1, 0.88] });
  // Trousers follow the round bottom of the torso, with a belt where the shirt tucks in.
  const low = l.bodyY - bodyLen / 2;
  p.add(sphere(bodyR * 1.015, 0.5), cp.pants ?? "scene-pants", { at: [0, low, 0], rot: [Math.PI, 0, 0], scale: [1, 1, 0.9] });
  if (cp.belt) p.add(cylinder(bodyR * 1.02, bodyR * 1.02, 0.045), "scene-wood-dark", { at: [0, low + 0.005, 0], scale: [1, 1, 0.9] }, { shell: false });
  p.add(cylinder(0.15, 0.2, 0.07), cp.cuff ?? "scene-cuff", { at: [0, l.torsoTop - 0.05, 0.01] });
  if (cp.buttons) for (const dy of [0.05, -0.08]) p.add(sphere(0.026), "scene-cuff", { at: [0, l.bodyY + dy, bodyR * 0.86 + 0.01] }, { shell: false });
}

/** One arm: sleeve, cuff and hand, hanging from the shoulder pivot. `shell` is false while a Drape is worn. */
function armParts(plan: BodyPlan, skin: TokenName, outfit: TokenName, cp: CostumePlan, shell: boolean): PartSet {
  const len = plan.armLen;
  const p = new PartSet()
    .add(capsule(ARM_R, len), cp.sleeve ?? outfit, { at: [0, -(len / 2 + ARM_R * 0.5), 0] }, { shell })
    .add(cylinder(ARM_R * 1.1, ARM_R * 1.1, 0.04), cp.cuff ?? "scene-cuff", { at: [0, -(len + ARM_R * 0.7), 0] }, { shell: false })
    .add(sphere(HAND_R), skin, { at: [0, -(len + ARM_R + HAND_R * 0.55), 0] }, { shell });
  if (cp.bones) sleeveBones(p, len);
  return p;
}

/** Where the hand sits below the shoulder pivot. */
const handDrop = (plan: BodyPlan): number => plan.armLen + ARM_R + HAND_R * 0.55;

/** The cane in the right hand: a rounded stick to the floor with a curved handle. */
function cane(p: PartSet, plan: BodyPlan, shoulderY: number, shell: boolean): void {
  const hand = handDrop(plan);
  const len = Math.max(0.2, shoulderY - hand - 0.02);
  p.add(capsule(0.025, len), "scene-wood", { at: [0, -hand - len / 2, 0.06] }, { shell });
  p.add(capsule(0.028, 0.08), "scene-wood", { at: [0, -hand + 0.03, 0.02], rot: [HALF_PI, 0, 0] }, { shell });
  p.add(sphere(0.032), "scene-wood", { at: [0, -hand + 0.0, -0.03] }, { shell });
  p.add(sphere(0.035), "scene-tire", { at: [0, -hand - len - 0.02, 0.06] }, { shell: false });
}

/** One standing leg: trouser leg and a rounded shoe, from the hip pivot down. */
function legParts(l: Layout, cp: CostumePlan): PartSet {
  const len = l.plan.legLen;
  const p = new PartSet()
    .add(capsule(LEG_R, len), cp.pants ?? "scene-pants", { at: [0, -(len / 2 + LEG_R) + 0.02, 0] }, { shell: false })
    .add(sphere(0.1), "scene-shoe", { at: [0, -l.hipY + 0.06, 0.04], scale: [1, 0.6, 1.35] }, { shell: false });
  if (cp.bones) legBones(p, len);
  return p;
}

/** Seated legs in the figure's own frame: thighs forward on the seat, shins down to the footrest. */
function seatedLegs(p: PartSet, l: Layout, figureY: number, cp: CostumePlan): void {
  const hipLocal = l.hipY;
  const footY = 0.18 - figureY;
  const pants = cp.pants ?? "scene-pants";
  const shin = Math.max(0.05, hipLocal - footY - 0.12);
  for (const s of [1, -1]) {
    p.add(capsule(LEG_R, 0.2), pants, { at: [s * 0.11, hipLocal + 0.04, 0.17], rot: [HALF_PI, 0, 0] });
    p.add(capsule(LEG_R * 0.95, shin), pants, { at: [s * 0.11, footY + 0.08 + shin / 2, 0.36] });
    p.add(sphere(0.1), "scene-shoe", { at: [s * 0.11, footY + 0.04, 0.42], scale: [1, 0.6, 1.3] });
  }
  if (cp.bones) seatedLegBones(p, hipLocal, footY, shin);
}

/** The wheelchair frame: seat, backrest with push handles, armrests, side tubes, footrests and casters. */
function chairFrame(p: PartSet): void {
  p.add(box(0.6, 0.08, 0.52, 0.035), "scene-fabric-2", { at: [0, SEAT_TOP - 0.04, 0.02] });
  p.add(box(0.58, 0.5, 0.07, 0.035), "scene-fabric-2", { at: [0, SEAT_TOP + 0.3, -0.26], rot: [-0.08, 0, 0] });
  p.add(box(0.44, 0.04, 0.14, 0.02), "scene-metal", { at: [0, 0.16, 0.42] });
  for (const s of [1, -1]) {
    // Side frame and backrest posts with push handles.
    p.add(capsule(0.022, 0.6), "scene-metal", { at: [s * 0.31, SEAT_TOP + 0.22, -0.3], rot: [-0.08, 0, 0] }, { shell: false });
    p.add(capsule(0.03, 0.1), "scene-tire", { at: [s * 0.31, SEAT_TOP + 0.56, -0.38], rot: [HALF_PI, 0, 0] });
    p.add(capsule(0.022, 0.44), "scene-metal", { at: [s * 0.29, SEAT_TOP - 0.12, 0.02], rot: [HALF_PI, 0, 0] }, { shell: false });
    // Armrest with a soft pad.
    p.add(capsule(0.02, 0.18), "scene-metal", { at: [s * 0.31, SEAT_TOP + 0.1, 0.12] }, { shell: false });
    p.add(capsule(0.035, 0.3), "scene-tire", { at: [s * 0.31, SEAT_TOP + 0.21, 0.02], rot: [HALF_PI, 0, 0] });
    // Front legs to the footrest and the caster forks.
    p.add(capsule(0.02, 0.3), "scene-metal", { at: [s * 0.24, 0.3, 0.3], rot: [0.35, 0, 0] }, { shell: false });
    p.add(capsule(0.018, 0.12), "scene-metal", { at: [s * 0.24, 0.1, 0.24] }, { shell: false });
    p.add(cylinder(CASTER_R, CASTER_R, 0.04), "scene-tire", { at: [s * 0.24, CASTER_R, 0.24], rot: [0, 0, HALF_PI] });
    p.add(sphere(0.06), "scene-metal-dark", { at: [s * WHEEL_X, WHEEL_AXLE_Y, WHEEL_AXLE_Z] }, { shell: false });
  }
}

/** A ring of capsules in the y-z plane at x, for the tire and the hand rim. */
function ring(p: PartSet, x: number, r: number, thick: number, token: TokenName, segments: number): void {
  const chord = 2 * r * Math.sin(Math.PI / segments);
  for (let i = 0; i < segments; i++) {
    const a = ((i + 0.5) / segments) * Math.PI * 2;
    const shape: Shape = capsule(thick, Math.max(0.001, chord - thick));
    p.add(shape, token, { at: [x, Math.cos(a) * r, Math.sin(a) * r], rot: [a + HALF_PI, 0, 0] }, { shell: false });
  }
}

/** The two rear wheels on one axle: tire ring, hand rim, hub and spokes, so the turn is visible. */
function wheelParts(): PartSet {
  const p = new PartSet();
  for (const s of [1, -1]) {
    const x = s * WHEEL_X;
    ring(p, x, WHEEL_R - 0.03, 0.035, "scene-tire", WHEEL_RING_SEGMENTS);
    ring(p, x + s * 0.06, WHEEL_R - 0.07, 0.012, "scene-metal", WHEEL_RING_SEGMENTS);
    for (let i = 0; i < 3; i++) p.add(box(0.014, 2 * (WHEEL_R - 0.05), 0.014), "scene-metal", { at: [x, 0, 0], rot: [(i * Math.PI) / 3, 0, 0] }, { shell: false });
    p.add(cylinder(0.05, 0.05, 0.08), "scene-metal-dark", { at: [x, 0, 0], rot: [0, 0, HALF_PI] }, { shell: false });
  }
  return p;
}

/**
 * Build one Survivor with its Character_Rig. Mesh plan: torso 2, head 2, eyes 2, brows 2, mouth 1,
 * arms 4, and either two legs (2) or the wheelchair frame (2) and its wheels (1). A Halloween costume
 * adds its head and body parts to the head and torso meshes; a cape or tail is its own pivot (2
 * meshes) and then the arms are built without their outline shells, so the total stays the same.
 */
export function buildCharacter(look: SurvivorLook, kit: Kit, options: CharacterOptions = {}): CharacterFigure {
  const name = options.name ?? "survivor";
  const type = options.type ?? "adult";
  const costume = options.costume ?? costumeOfLook(look);
  const cp = COSTUME_PLANS[costume];
  const plan = BODY_PLANS[type];
  const l = layoutOf(plan);
  const seated = look.mobilityAid === "wheelchair";
  const skin = skinToken(look.skinTone);
  const outfit = outfitToken(look.outfitColor);
  const hairColor = hairToken(look.hairColor);

  const group = new Group();
  group.name = name;
  group.userData = { look, type, costume };
  const body = new Group();
  body.name = `${name}:body`;
  body.scale.setScalar(plan.scale);
  group.add(body);

  // Seated, the figure sinks so the hips rest on the seat.
  const figureY = seated ? SEAT_TOP + 0.02 - l.hipY : 0;
  const figure = pivot(`${name}:figure`, 0, figureY, 0);
  body.add(figure);

  const core = new PartSet();
  torso(core, l, outfit, cp);
  bodyCostume(core, costume, l, seated);
  if (seated) seatedLegs(core, l, figureY, cp);
  figure.add(core.build(kit, `${name}:core`, { castShadow: true }));

  const head = pivot(`${name}:head`, 0, l.neckY, 0);
  const cy = l.headUp;
  const r = plan.headR;
  const k = r / 0.3;
  const headParts = new PartSet().add(sphere(r), skin, { at: [0, cy, 0] });
  for (const s of [1, -1]) headParts.add(sphere(0.06 * k), skin, { at: [s * r, cy, 0], scale: [0.5, 1, 0.8] }, { shell: false });
  headParts.add(sphere(0.035 * k), skin, { at: [0, cy - 0.03 * k, r * 0.97] }, { shell: false });
  for (const s of [1, -1]) headParts.add(sphere(0.05 * k), "scene-blush", { at: [s * 0.17 * k, cy - 0.05 * k, r * 0.8], scale: [1, 0.6, 0.3] }, { shell: false });
  if (cp.hair !== "hide") hair(headParts, look.hairStyle, hairColor, cy, r);
  const accessoryScale = cp.accessory[look.accessory];
  if (accessoryScale !== null) accessory(headParts, look.accessory, cy, r * accessoryScale, outfit);
  headCostume(headParts, costume, { r, cy, lift: cp.hair === "lift" ? HAIR_LIFT[look.hairStyle] : 0 });
  if (costume === "sheet-ghost") sheetEyeHoles(headParts, r, cy);
  head.add(headParts.build(kit, `${name}:head-mesh`, { castShadow: true }));
  const glasses = look.accessory === "glasses" && cp.accessory.glasses !== null;
  const face = buildFace(kit, head, {
    name,
    cy,
    headR: r,
    eyeZ: costumeEyeZ(costume, r, glasses) ?? (glasses ? r * 1.1 : r * 0.9),
    browToken: look.hairStyle === "bald" || cp.hair === "hide" ? "scene-outline" : hairColor,
    surface: costume === "sheet-ghost" ? SHEET_HEAD_SCALE * r : undefined,
  });
  figure.add(head);

  // A cape or tail is its own pivot; the arms then give up their outline shells to stay within 16 meshes.
  const drape = buildDrape(costume, l, seated, figureY);
  const armShell = drape === null;
  const arm = (side: 1 | -1): Group => {
    const parts = armParts(plan, skin, outfit, cp, armShell);
    if (side === -1 && look.mobilityAid === "cane") cane(parts, plan, l.shoulderY + figureY, armShell);
    const g = parts.build(kit, `${name}:arm-${side > 0 ? "left" : "right"}`, { castShadow: true });
    g.position.set(side * l.shoulderX, l.shoulderY, 0);
    g.rotation.set(seated ? -SEATED_ARM_SWING : 0, 0, side * ARM_SPREAD);
    if (side === -1 && look.mobilityAid === "cane") {
      const marker = new Group();
      marker.name = `${name}:cane`;
      marker.userData = { aid: "cane" };
      g.add(marker);
    }
    return g;
  };
  const armLeft = arm(1);
  const armRight = arm(-1);
  figure.add(armLeft, armRight);

  let drapeGroup: Group | undefined;
  if (drape) {
    drapeGroup = drape.parts.build(kit, `${name}:drape`, { castShadow: true });
    drapeGroup.position.set(...drape.at);
    drapeGroup.rotation.x = drape.rest;
    figure.add(drapeGroup);
  }

  let legLeft: Group | undefined;
  let legRight: Group | undefined;
  let wheels: Group | undefined;
  if (seated) {
    const frame = new PartSet();
    chairFrame(frame);
    const aid = frame.build(kit, `${name}:aid`, { castShadow: true });
    aid.userData = { aid: "wheelchair" satisfies MobilityAid };
    body.add(aid);
    wheels = pivot(`${name}:wheels`, 0, WHEEL_AXLE_Y, WHEEL_AXLE_Z);
    wheels.add(wheelParts().build(kit, `${name}:wheel-mesh`, { castShadow: true }));
    body.add(wheels);
  } else {
    const leg = (side: 1 | -1): Group => {
      const g = legParts(l, cp).build(kit, `${name}:leg-${side > 0 ? "left" : "right"}`, { castShadow: true });
      g.position.set(side * 0.11, l.hipY, 0);
      return g;
    };
    legLeft = leg(1);
    legRight = leg(-1);
    figure.add(legLeft, legRight);
  }

  const rig = new CharacterRig({ figure, head, armLeft, armRight, legLeft, legRight, ...face, wheels, drape: drapeGroup }, plan.stoop);
  const height = (figureY + l.neckY + cy + r) * plan.scale;
  return { group, armLeft, armRight, height, rig, type, seated, wheelRadius: seated ? WHEEL_R * plan.scale : 0, costume };
}