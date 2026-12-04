// The Character_Rig (third-person Requirements 1, 3.2, 6.1): named transform groups of one figure and
// their rest transforms. `apply` sets position, rotation and scale from the rest values plus a Pose
// from the pure Pose_Function of src/sim/animation.ts. Transforms only: no skeleton, no morphs.
import { Euler, Group, Vector3 } from "three";
import type { Object3D } from "three";
import type { Pose } from "../../../sim/animation.ts";
import { BROW_LIFT, BROW_TILT, SILLY_EYE_BIG, SILLY_EYE_SMALL, TAIL_WAG } from "./constants.ts";

export interface RigParts {
  /** The figure that leans, sways, hops and squashes (pivot at the feet, or below the seat). */
  readonly figure: Group;
  readonly head: Group;
  readonly armLeft?: Group;
  readonly armRight?: Group;
  /** Survivors: one leg each. Pets: the two diagonal leg pairs. */
  readonly legLeft?: Group;
  readonly legRight?: Group;
  readonly eyeLeft?: Group;
  readonly eyeRight?: Group;
  /** Both eyes in one group (pets and Wick). */
  readonly eyes?: Group;
  readonly browLeft?: Group;
  readonly browRight?: Group;
  readonly mouth?: Group;
  /** The wheelchair's rear wheels on one axle. */
  readonly wheels?: Group;
  readonly tail?: Group;
  /** Wick's hem. */
  readonly hem?: Group;
  /** A costume's cape or tail (turns about its top). */
  readonly drape?: Group;
  /** A pet's bat wings (turn about the back). */
  readonly wingLeft?: Group;
  readonly wingRight?: Group;
}

/** Values that are not in the Pose: the wheel turn, the tail wag and Wick's hem wobble, all radians. */
export interface RigExtras {
  readonly wheelAngle?: number;
  readonly tail?: number;
  readonly hem?: number;
  /** Costume cape or tail sway about x (positive swings back) and z, radians. */
  readonly drapeX?: number;
  readonly drapeZ?: number;
  /** Bat wing flap, radians, up positive. */
  readonly wings?: number;
}

interface Rest {
  readonly position: Vector3;
  readonly rotation: Euler;
  readonly scale: Vector3;
}

const restOf = (o: Object3D): Rest => ({ position: o.position.clone(), rotation: o.rotation.clone(), scale: o.scale.clone() });

/** The mouth shapes of Requirement 1.2: one half-sphere turned and scaled. */
function mouthTransform(pose: Pose): { readonly sx: number; readonly sy: number; readonly rz: number; readonly dx: number } {
  const open = Math.max(0, Math.min(1, pose.mouthOpen));
  switch (pose.mouth) {
    case "smile":
      return { sx: 1, sy: 0.55 + 0.45 * open, rz: 0, dx: 0 };
    case "cheer":
      return { sx: 1.05 + 0.15 * open, sy: 0.7 + 0.6 * open, rz: 0, dx: 0 };
    case "worried":
      // Dome up: a small frown.
      return { sx: 0.72, sy: 0.32 + 0.3 * open, rz: Math.PI, dx: 0 };
    case "silly":
      // The lopsided wide goofy grin.
      return { sx: 1.5, sy: 0.5 + 0.4 * open, rz: 0.26, dx: 0.025 };
  }
}

export class CharacterRig {
  readonly parts: RigParts;
  /** Forward lean at rest (the older adult's stoop). */
  private readonly stoop: number;
  private readonly rest = new Map<Object3D, Rest>();

  constructor(parts: RigParts, stoop = 0) {
    this.parts = parts;
    this.stoop = stoop;
    for (const o of Object.values(parts)) if (o) this.rest.set(o, restOf(o));
    parts.head.rotation.order = "YXZ";
  }

  private r(o: Object3D): Rest {
    const hit = this.rest.get(o);
    if (!hit) throw new Error(`CharacterRig: ${o.name} has no rest transform`);
    return hit;
  }

  /** Apply a Pose (and the extras) to the rig. Idempotent for the same input. */
  apply(pose: Pose, extras: RigExtras = {}): void {
    const p = this.parts;
    const fr = this.r(p.figure);
    const q = Math.max(0.5, pose.squash);
    const side = 1 / Math.sqrt(q);
    p.figure.position.set(fr.position.x, fr.position.y + pose.lift, fr.position.z);
    p.figure.rotation.set(fr.rotation.x + this.stoop + pose.lean, fr.rotation.y, fr.rotation.z + pose.sway);
    p.figure.scale.set(fr.scale.x * side, fr.scale.y * q, fr.scale.z * side);

    const hr = this.r(p.head);
    p.head.rotation.set(hr.rotation.x + pose.headPitch - this.stoop * 0.6, hr.rotation.y + pose.headYaw, hr.rotation.z + pose.headRoll);

    const arm = (g: Group | undefined, side: 1 | -1, limb: Pose["armLeft"]): void => {
      if (!g) return;
      const a = this.r(g);
      g.rotation.set(a.rotation.x - limb.swing, a.rotation.y, a.rotation.z + side * limb.raise);
    };
    arm(p.armLeft, 1, pose.armLeft);
    arm(p.armRight, -1, pose.armRight);
    const leg = (g: Group | undefined, swing: number): void => {
      if (!g) return;
      const l = this.r(g);
      g.rotation.set(l.rotation.x - swing, l.rotation.y, l.rotation.z);
    };
    leg(p.legLeft, pose.legLeft);
    leg(p.legRight, pose.legRight);

    const blink = 1 - 0.9 * Math.max(0, Math.min(1, pose.blink));
    const silly = pose.mouth === "silly";
    const eye = (g: Group | undefined, size: number): void => {
      if (!g) return;
      const e = this.r(g);
      g.scale.set(e.scale.x * size, e.scale.y * size * blink, e.scale.z * size);
    };
    eye(p.eyeLeft, silly ? SILLY_EYE_BIG : 1);
    eye(p.eyeRight, silly ? SILLY_EYE_SMALL : 1);
    eye(p.eyes, 1);

    const brow = (g: Group | undefined, side: 1 | -1): void => {
      if (!g) return;
      const b = this.r(g);
      g.position.set(b.position.x, b.position.y + BROW_LIFT * pose.browLift, b.position.z);
      // Worried: the inner ends (toward the nose) go up.
      g.rotation.set(b.rotation.x, b.rotation.y, b.rotation.z - side * BROW_TILT * pose.browTilt);
    };
    brow(p.browLeft, 1);
    brow(p.browRight, -1);

    if (p.mouth) {
      const m = this.r(p.mouth);
      const t = mouthTransform(pose);
      p.mouth.position.set(m.position.x + t.dx, m.position.y, m.position.z);
      p.mouth.rotation.set(m.rotation.x, m.rotation.y, m.rotation.z + t.rz);
      p.mouth.scale.set(m.scale.x * t.sx, m.scale.y * t.sy, m.scale.z);
    }
    if (p.wheels) {
      const w = this.r(p.wheels);
      p.wheels.rotation.set(w.rotation.x + (extras.wheelAngle ?? 0), w.rotation.y, w.rotation.z);
    }
    if (p.tail) {
      const t = this.r(p.tail);
      p.tail.rotation.set(t.rotation.x, t.rotation.y + TAIL_WAG * (extras.tail ?? 0), t.rotation.z);
    }
    if (p.drape) {
      const d = this.r(p.drape);
      p.drape.rotation.set(d.rotation.x + (extras.drapeX ?? 0), d.rotation.y, d.rotation.z + (extras.drapeZ ?? 0));
    }
    if (p.wingLeft) {
      const w = this.r(p.wingLeft);
      p.wingLeft.rotation.set(w.rotation.x, w.rotation.y, w.rotation.z + (extras.wings ?? 0));
    }
    if (p.wingRight) {
      const w = this.r(p.wingRight);
      p.wingRight.rotation.set(w.rotation.x, w.rotation.y, w.rotation.z - (extras.wings ?? 0));
    }
    if (p.hem) {
      const h = this.r(p.hem);
      p.hem.rotation.set(h.rotation.x, h.rotation.y + (extras.hem ?? 0), h.rotation.z);
    }
  }
}

/** A named empty group placed at a pivot. */
export function pivot(name: string, x: number, y: number, z: number): Group {
  const g = new Group();
  g.name = name;
  g.position.set(x, y, z);
  return g;
}
