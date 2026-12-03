// A chibi Survivor for House_3D built from a Survivor_Look (Requirements 43.1, 43.2, 43.8, 43.9):
// a rounded capsule body, a sphere head about as wide as the body, short capsule limbs, the skin
// tone on the head and hands, one of 8 hair shapes in the hair color, the outfit color, the
// accessory and the mobility aid. Friendly faces only. A Survivor with a wheelchair or a cane has
// the same size, face and detail as everyone else; the wheelchair is drawn as a sturdy, tidy chair.
import { Group } from "three";
import type { Accessory, HairStyle, MobilityAid, SurvivorLook } from "../../model/look.ts";
import { hairToken, outfitToken, skinToken } from "./palette.ts";
import type { TokenName } from "./palette.ts";
import { PartSet, box, capsule, cylinder, sphere } from "./primitives.ts";
import type { Kit } from "./primitives.ts";

const HALF_PI = Math.PI / 2;
const HEAD_R = 0.3;
const BODY_R = 0.27;
const BODY_LEN = 0.22;
/** Body center and head center when standing; a wheelchair lifts both onto the seat. */
const BODY_Y = 0.66;
const HEAD_Y = 1.3;
const SEAT_LIFT = 0.26;
const SHOULDER_X = 0.3;
const SHOULDER_DROP = 0.2;
const ARM_SPREAD = 0.35;

export interface SurvivorFigure {
  readonly group: Group;
  readonly armLeft: Group;
  readonly armRight: Group;
  /** Top of the head above the floor. */
  readonly height: number;
}

/** Hair shapes around a head centered at (0, hy, 0). `bald` has no hair mesh. */
function hair(p: PartSet, style: HairStyle, token: TokenName, hy: number): void {
  const cap = (frac: number, tilt: number): void => {
    p.add(sphere(HEAD_R + 0.018, frac), token, { at: [0, hy, 0], rot: [tilt, 0, 0] });
  };
  switch (style) {
    case "bald":
      return;
    case "short-crop":
      cap(0.42, -0.35);
      return;
    case "curly": {
      cap(0.4, -0.3);
      const ring = (polar: number, azimuths: readonly number[], r: number): void => {
        for (const a of azimuths) {
          const x = Math.sin(polar) * Math.sin(a);
          const y = Math.cos(polar);
          const z = Math.sin(polar) * Math.cos(a) - 0.25 * Math.sin(polar);
          p.add(sphere(r), token, { at: [x * (HEAD_R + 0.01), hy + y * (HEAD_R + 0.01), z * (HEAD_R + 0.01)] });
        }
      };
      ring(1.05, [0.9, 1.5, 2.1, 2.7, 3.14, 3.6, 4.2, 4.8, 5.4], 0.085);
      ring(0.45, [0, 2.1, 4.2], 0.09);
      return;
    }
    case "long":
      cap(0.45, -0.25);
      p.add(box(0.56, 0.5, 0.14, 0.07), token, { at: [0, hy - 0.2, -0.2] });
      p.add(capsule(0.06, 0.28), token, { at: [0.26, hy - 0.15, -0.02] });
      p.add(capsule(0.06, 0.28), token, { at: [-0.26, hy - 0.15, -0.02] });
      return;
    case "ponytail":
      cap(0.42, -0.35);
      p.add(sphere(0.05), "scene-fabric-3", { at: [0, hy + 0.08, -0.31] }, { shell: false });
      p.add(capsule(0.07, 0.24), token, { at: [0, hy - 0.08, -0.38], rot: [0.35, 0, 0] });
      return;
    case "bun":
      cap(0.42, -0.35);
      p.add(sphere(0.13), token, { at: [0, hy + 0.3, -0.08] });
      return;
    case "braids":
      cap(0.45, -0.3);
      for (const x of [0.25, -0.25]) {
        p.add(capsule(0.055, 0.3), token, { at: [x, hy - 0.25, -0.04] });
        p.add(sphere(0.05), "scene-fabric-3", { at: [x, hy - 0.47, -0.04] }, { shell: false });
      }
      return;
    case "coily":
      p.add(sphere(0.38, 0.6), token, { at: [0, hy + 0.04, -0.05], scale: [1.08, 0.95, 1.02], rot: [-0.3, 0, 0] });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        p.add(sphere(0.12), token, { at: [Math.sin(a) * 0.3, hy + 0.26, Math.cos(a) * 0.28 - 0.08] });
      }
      return;
  }
}

/** The eyes sit in front of the lenses when the Survivor wears glasses. */
function face(p: PartSet, hy: number, eyeZ: number): void {
  for (const s of [1, -1]) {
    p.add(sphere(0.055), "scene-outline", { at: [s * 0.1, hy + 0.03, eyeZ], scale: [1, 1.3, 0.55] }, { shell: false });
    p.add(sphere(0.018), "color-white", { at: [s * 0.085, hy + 0.065, eyeZ + 0.028] }, { shell: false });
    p.add(sphere(0.05), "scene-blush", { at: [s * 0.17, hy - 0.05, 0.24], scale: [1, 0.6, 0.3] }, { shell: false });
    p.add(capsule(0.016, 0.045), "scene-outline", { at: [s * 0.035, hy - 0.095, 0.285], rot: [0, 0, -s * 1.15] }, { shell: false });
  }
}

function accessory(p: PartSet, kind: Accessory, hy: number, outfit: TokenName): void {
  switch (kind) {
    case "none":
      return;
    case "glasses":
      for (const s of [1, -1]) {
        p.add(cylinder(0.09, 0.09, 0.025), "scene-metal-dark", { at: [s * 0.1, hy + 0.03, 0.3], rot: [HALF_PI, 0, 0] });
        p.add(cylinder(0.072, 0.072, 0.03), "scene-glass", { at: [s * 0.1, hy + 0.03, 0.306], rot: [HALF_PI, 0, 0] }, { shell: false });
        p.add(box(0.02, 0.02, 0.3), "scene-metal-dark", { at: [s * 0.24, hy + 0.04, 0.15], rot: [0, -s * 0.32, 0] }, { shell: false });
      }
      p.add(capsule(0.012, 0.04), "scene-metal-dark", { at: [0, hy + 0.05, 0.31], rot: [0, 0, HALF_PI] }, { shell: false });
      return;
    case "hat":
      p.add(cylinder(0.42, 0.42, 0.035), "scene-fabric-1", { at: [0, hy + 0.2, 0], rot: [-0.12, 0, 0] });
      p.add(cylinder(0.25, 0.28, 0.24), "scene-fabric-1", { at: [0, hy + 0.33, -0.02], rot: [-0.12, 0, 0] });
      p.add(cylinder(0.285, 0.285, 0.05), outfit, { at: [0, hy + 0.25, -0.01], rot: [-0.12, 0, 0] }, { shell: false });
      return;
    case "headphones":
      p.add(capsule(0.03, 0.2), "scene-metal-dark", { at: [0, hy + 0.34, 0], rot: [0, 0, HALF_PI] });
      for (const s of [1, -1]) {
        p.add(capsule(0.03, 0.18), "scene-metal-dark", { at: [s * 0.22, hy + 0.21, 0], rot: [0, 0, s * 0.66] });
        p.add(cylinder(0.1, 0.1, 0.08), "scene-fabric-2", { at: [s * 0.32, hy, 0], rot: [0, 0, HALF_PI] });
      }
      return;
    case "bow":
      for (const s of [1, -1]) {
        p.add(sphere(0.085), "scene-fabric-3", { at: [0.12 + s * 0.08, hy + 0.27, 0.12], scale: [1.25, 0.8, 0.5], rot: [0, 0, s * 0.3] });
      }
      p.add(sphere(0.04), "scene-fabric-3", { at: [0.12, hy + 0.27, 0.14] }, { shell: false });
      return;
  }
}

/** Legs: standing, or seated with the feet on the footrest. */
function legs(p: PartSet, outfit: TokenName, seated: boolean): void {
  for (const s of [1, -1]) {
    if (seated) {
      p.add(capsule(0.09, 0.22), outfit, { at: [s * 0.11, 0.62, 0.17], rot: [HALF_PI, 0, 0] });
      p.add(capsule(0.085, 0.14), outfit, { at: [s * 0.11, 0.38, 0.36] });
      p.add(sphere(0.1), "scene-tire", { at: [s * 0.11, 0.22, 0.42], scale: [1, 0.6, 1.3] });
    } else {
      p.add(capsule(0.09, 0.16), outfit, { at: [s * 0.11, 0.17, 0] });
      p.add(sphere(0.1), "scene-tire", { at: [s * 0.11, 0.06, 0.03], scale: [1, 0.6, 1.3] });
    }
  }
}

function mobilityAid(p: PartSet, aid: MobilityAid): void {
  switch (aid) {
    case "none":
      return;
    case "cane":
      p.add(capsule(0.025, 0.46), "scene-wood", { at: [0.45, 0.28, 0.12], rot: [0, 0, -0.06] });
      p.add(capsule(0.03, 0.12), "scene-wood", { at: [0.41, 0.55, 0.12], rot: [0, 0, HALF_PI] });
      p.add(sphere(0.035), "scene-tire", { at: [0.46, 0.03, 0.12] }, { shell: false });
      return;
    case "wheelchair":
      p.add(box(0.6, 0.08, 0.52, 0.03), "scene-fabric-2", { at: [0, 0.5, 0.02] });
      p.add(box(0.6, 0.5, 0.07, 0.03), "scene-fabric-2", { at: [0, 0.82, -0.26] });
      p.add(box(0.44, 0.04, 0.14, 0.02), "scene-metal", { at: [0, 0.16, 0.4] });
      for (const s of [1, -1]) {
        p.add(cylinder(0.34, 0.34, 0.05), "scene-tire", { at: [s * 0.36, 0.34, -0.06], rot: [0, 0, HALF_PI] });
        p.add(cylinder(0.25, 0.25, 0.06), "scene-metal", { at: [s * 0.36, 0.34, -0.06], rot: [0, 0, HALF_PI] }, { shell: false });
        p.add(cylinder(0.06, 0.06, 0.08), "scene-metal-dark", { at: [s * 0.36, 0.34, -0.06], rot: [0, 0, HALF_PI] }, { shell: false });
        p.add(cylinder(0.07, 0.07, 0.04), "scene-tire", { at: [s * 0.24, 0.07, 0.28], rot: [0, 0, HALF_PI] });
        p.add(capsule(0.02, 0.32), "scene-metal", { at: [s * 0.26, 0.28, 0.26] }, { shell: false });
        p.add(capsule(0.018, 0.14), "scene-metal", { at: [s * 0.2, 0.22, 0.33], rot: [0.6, 0, 0] }, { shell: false });
        p.add(capsule(0.02, 0.55), "scene-metal", { at: [s * 0.3, 0.8, -0.3] }, { shell: false });
        p.add(capsule(0.025, 0.12), "scene-tire", { at: [s * 0.3, 1.1, -0.38], rot: [HALF_PI, 0, 0] });
        p.add(capsule(0.025, 0.36), "scene-metal", { at: [s * 0.32, 0.72, -0.02], rot: [HALF_PI, 0, 0] });
      }
      return;
  }
}

function arm(kit: Kit, name: string, side: 1 | -1, skin: TokenName, outfit: TokenName, y: number, seated: boolean): Group {
  const parts = new PartSet()
    .add(capsule(0.075, 0.18), outfit, { at: [0, -0.16, 0] })
    .add(sphere(0.085), skin, { at: [0, -0.36, 0] });
  const group = parts.build(kit, name, { castShadow: true });
  group.position.set(side * SHOULDER_X, y, 0);
  // Arms hang a little outward; seated, they rest forward on the armrests.
  group.rotation.set(seated ? -0.55 : 0, 0, side * ARM_SPREAD);
  return group;
}

/** Build one Survivor. Meshes: core and its outline, two arms with outlines, and the mobility aid. */
export function buildSurvivor(look: SurvivorLook, kit: Kit, name = "survivor"): SurvivorFigure {
  const seated = look.mobilityAid === "wheelchair";
  const lift = seated ? SEAT_LIFT : 0;
  const skin = skinToken(look.skinTone);
  const outfit = outfitToken(look.outfitColor);
  const hy = HEAD_Y + lift;
  const core = new PartSet()
    .add(capsule(BODY_R, BODY_LEN), outfit, { at: [0, BODY_Y + lift, 0], scale: [1, 1, 0.88] })
    .add(sphere(HEAD_R), skin, { at: [0, hy, 0] });
  for (const s of [1, -1]) core.add(sphere(0.06), skin, { at: [s * 0.3, hy, 0], scale: [0.5, 1, 0.8] }, { shell: false });
  legs(core, outfit, seated);
  face(core, hy, look.accessory === "glasses" ? 0.335 : 0.27);
  hair(core, look.hairStyle, hairToken(look.hairColor), hy);
  accessory(core, look.accessory, hy, outfit);

  const group = new Group();
  group.name = name;
  group.userData = { look };
  group.add(core.build(kit, `${name}:core`, { castShadow: true }));
  const shoulderY = BODY_Y + lift + SHOULDER_DROP;
  const armLeft = arm(kit, `${name}:arm-left`, 1, skin, outfit, shoulderY, seated);
  const armRight = arm(kit, `${name}:arm-right`, -1, skin, outfit, shoulderY, seated);
  group.add(armLeft, armRight);
  const aid = new PartSet();
  mobilityAid(aid, look.mobilityAid);
  if (aid.size > 0) group.add(aid.build(kit, `${name}:aid`, { castShadow: true }));
  return { group, armLeft, armRight, height: hy + HEAD_R };
}
