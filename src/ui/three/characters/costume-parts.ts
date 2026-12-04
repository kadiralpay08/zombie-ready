// The meshes of the Halloween costumes (third-person Requirements 15 to 17). Head and body parts are
// added to the Survivor's own head and core PartSets, so they add no mesh; a Drape (cape or tail) is
// its own pivot so it can sway. Friendly and silly only: rounded shapes, no spikes, no fangs, no
// blood, no gore. Every part is a primitive of the shared kit and every color is a token name.
import { PartSet, box, capsule, cylinder, sphere } from "../primitives.ts";
import type { TokenName } from "../palette.ts";
import { ARM_R, SEAT_TOP } from "./constants.ts";
import type { BodyPlan } from "./constants.ts";
import { SHEET_HEAD_SCALE } from "./costumes.ts";
import type { CostumeId } from "./costumes.ts";

const HALF_PI = Math.PI / 2;
type Triple = readonly [number, number, number];

/** The numbers of a Survivor's body that costume parts need (the same fields as the builder's layout). */
export interface CostumeLayout {
  readonly plan: BodyPlan;
  readonly hipY: number;
  readonly bodyY: number;
  readonly torsoTop: number;
  readonly neckY: number;
  readonly headUp: number;
  readonly shoulderX: number;
  readonly shoulderY: number;
}

/** Depth of the torso relative to its width (the torso capsule is flattened to this). */
const TORSO_FLAT = 0.88;

/** Radius of the torso capsule at height y. */
function torsoRadius(l: CostumeLayout, y: number): number {
  const { bodyR, bodyLen } = l.plan;
  const dy = Math.max(0, Math.abs(y - l.bodyY) - bodyLen / 2);
  return Math.sqrt(Math.max(0, bodyR ** 2 - dy ** 2));
}
/** Front (positive) surface z of the torso at x and y. */
function torsoZ(l: CostumeLayout, x: number, y: number): number {
  return TORSO_FLAT * Math.sqrt(Math.max(0, torsoRadius(l, y) ** 2 - x ** 2));
}

/**
 * Tapered cylinders end to end from `start`, each bent `bends[i]` radians more toward the back (-z)
 * than the one before, with a round joint between them. `radii` has one more entry than `bends`.
 * Returns the end point.
 */
function coneChain(p: PartSet, token: TokenName, start: Triple, tilt0: number, bends: readonly number[], segLen: number, radii: readonly number[]): Triple {
  const x = start[0];
  let y = start[1];
  let z = start[2];
  let a = tilt0;
  bends.forEach((bend, i) => {
    a += bend;
    const r0 = radii[i] ?? 0.05;
    const r1 = radii[i + 1] ?? r0;
    const dy = Math.cos(a);
    const dz = -Math.sin(a);
    p.add(cylinder(r1, r0, segLen), token, { at: [x, y + (dy * segLen) / 2, z + (dz * segLen) / 2], rot: [-a, 0, 0] });
    y += dy * segLen;
    z += dz * segLen;
    p.add(sphere(r1), token, { at: [x, y, z] });
  });
  return [x, y, z];
}

/** A tube of capsules end to end (a tail); `angles` are measured from straight up toward the back. */
function tubeChain(p: PartSet, token: TokenName, start: Triple, angles: readonly number[], segLen: number, r0: number, r1: number, tip: TokenName): void {
  const x = start[0];
  let y = start[1];
  let z = start[2];
  angles.forEach((a, i) => {
    const r = r0 + ((r1 - r0) * i) / Math.max(1, angles.length - 1);
    const dy = Math.cos(a);
    const dz = -Math.sin(a);
    p.add(capsule(r, segLen), token, { at: [x, y + (dy * segLen) / 2, z + (dz * segLen) / 2], rot: [-a, 0, 0] });
    y += dy * segLen;
    z += dz * segLen;
  });
  p.add(sphere(r1 * 1.25), tip, { at: [x, y, z] });
}

/** A rounded witch hat: a soft brim, a floppy cone that bends back, a band and a rounded tip. */
export function witchHat(p: PartSet, at: Triple, k: number, tilt: number, token: TokenName, band: TokenName): void {
  const [x, y, z] = at;
  p.add(sphere(0.44 * k), token, { at, rot: [-tilt, 0, 0], scale: [1, 0.13, 1] });
  const end = coneChain(p, token, [x, y + 0.01 * k, z], tilt, [0.15, 0.35, 0.45], 0.2 * k, [0.3 * k, 0.22 * k, 0.13 * k, 0.065 * k]);
  p.add(sphere(0.07 * k), token, { at: end });
  p.add(cylinder(0.285 * k, 0.31 * k, 0.07 * k), band, { at: [x, y + 0.05 * k, z - 0.05 * k * Math.sin(tilt)], rot: [-tilt, 0, 0] }, { shell: false });
}

/** A small round pumpkin: three lobes and a stem. Used on the pet collar. */
export function pumpkinCharm(p: PartSet, at: Triple, r: number): void {
  const [x, y, z] = at;
  p.add(sphere(r), "costume-pumpkin", { at: [x, y, z], scale: [1.15, 0.9, 0.9] });
  for (const s of [1, -1]) p.add(sphere(r * 0.8), "costume-pumpkin", { at: [x + s * r * 0.6, y, z], scale: [0.8, 0.9, 0.85] });
  p.add(sphere(r * 0.78), "costume-pumpkin-dark", { at: [x, y, z + r * 0.45], scale: [0.35, 0.85, 0.3] }, { shell: false });
  p.add(cylinder(r * 0.2, r * 0.28, r * 0.5), "costume-stem", { at: [x, y + r * 0.85, z] }, { shell: false });
}

/** A truncated cone that hugs the head sphere between two heights: a band of the given thickness. */
function headBand(p: PartSet, token: TokenName, cy: number, r: number, low: number, high: number, thick: number): void {
  const at = (dy: number): number => Math.sqrt(Math.max(0.0001, r ** 2 - dy ** 2)) + thick;
  p.add(cylinder(at(high), at(low), high - low), token, { at: [0, cy + (low + high) / 2, 0] }, { shell: false });
}

interface HeadContext {
  /** Head radius and the head center height inside the head group. */
  readonly r: number;
  readonly cy: number;
  /** How far hats and ears sit above the usual head top, for this hair style (head radius 0.3). */
  readonly lift: number;
}

/** Add the head part of a Costume to the head PartSet. */
export function headCostume(p: PartSet, id: CostumeId, h: HeadContext): void {
  const { r, cy } = h;
  const k = r / 0.3;
  const lift = h.lift * k;
  switch (id) {
    case "none":
    case "vampire":
    case "skeleton-pajamas":
      return;
    case "witch":
      witchHat(p, [0, cy + 0.2 * k + lift, 0], k, 0.12, "costume-witch", "costume-witch-band");
      return;
    case "cat": {
      for (const s of [1, -1]) {
        p.add(sphere(0.125 * k), "costume-cat", { at: [s * 0.175 * k, cy + 0.285 * k + lift, -0.01 * k], rot: [-0.1, 0, -s * 0.3], scale: [0.95, 1.5, 0.55] });
        p.add(sphere(0.075 * k), "scene-blush", { at: [s * 0.18 * k, cy + 0.285 * k + lift, 0.03 * k], rot: [-0.1, 0, -s * 0.3], scale: [0.8, 1.3, 0.3] }, { shell: false });
        for (const [dy, tilt] of [[0.01, 0.08], [-0.035, 0], [-0.08, -0.08]] as const) {
          p.add(capsule(0.006 * k, 0.2 * k), "costume-cat", { at: [s * 0.25 * k, cy + dy * k - 0.05 * k, r * 0.78], rot: [0, 0.3 * s, -s * (HALF_PI + tilt)] }, { shell: false });
        }
      }
      p.add(sphere(0.03 * k), "scene-blush", { at: [0, cy - 0.025 * k, r * 1.0] }, { shell: false });
      return;
    }
    case "pumpkin-head": {
      // Eight ribbed lobes around the head; the three at the front are left out, so the face shows.
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        if (Math.cos(a) > 0.5) continue;
        p.add(sphere(0.2 * k), i % 2 === 0 ? "costume-pumpkin" : "costume-pumpkin-dark", { at: [Math.sin(a) * 0.3 * k, cy - 0.02 * k, Math.cos(a) * 0.3 * k], scale: [1, 1.25, 1] });
      }
      p.add(sphere(0.34 * k), "costume-pumpkin", { at: [0, cy + 0.36 * k, -0.01 * k], scale: [1, 0.5, 1.02] });
      p.add(sphere(0.26 * k), "costume-pumpkin", { at: [0, cy + 0.2 * k, -0.07 * k], scale: [1.1, 0.7, 1] });
      p.add(cylinder(0.05 * k, 0.075 * k, 0.15 * k), "costume-stem", { at: [0.015 * k, cy + 0.55 * k, -0.01 * k], rot: [0, 0, -0.2] });
      p.add(sphere(0.08 * k), "costume-stem", { at: [0.1 * k, cy + 0.5 * k, -0.01 * k], rot: [0, 0, -0.5], scale: [1.5, 0.35, 1] }, { shell: false });
      return;
    }
    case "sheet-ghost": {
      // The sheet over the whole head with a little point on top; the face sits on it (see sheetFace).
      p.add(sphere(SHEET_HEAD_SCALE * r), "costume-sheet", { at: [0, cy, 0] });
      p.add(sphere(0.1 * k), "costume-sheet", { at: [0, cy + SHEET_HEAD_SCALE * r * 0.93, -0.03 * k], scale: [1, 1.1, 1] });
      return;
    }
    case "superhero": {
      headBand(p, "costume-hero-mask", cy, r, -0.045 * k, 0.105 * k, 0.012 * k);
      for (const s of [1, -1]) {
        p.add(sphere(0.115 * k), "costume-hero-mask", { at: [s * 0.105 * k, cy + 0.03 * k, r * 0.9], scale: [1.35, 0.95, 0.3], rot: [0, s * 0.12, -s * 0.18] }, { shell: false });
      }
      return;
    }
    case "robot-box": {
      // Open-front box helmet: top, back and side panels, ear bolts and an antenna.
      const w = 0.4 * k;
      p.add(box(0.86 * k, 0.1 * k, 0.8 * k, 0.04 * k), "costume-robot", { at: [0, cy + 0.38 * k, -0.02 * k] });
      p.add(box(0.84 * k, 0.78 * k, 0.1 * k, 0.04 * k), "costume-robot", { at: [0, cy + 0.02 * k, -0.37 * k] });
      for (const s of [1, -1]) {
        p.add(box(0.1 * k, 0.74 * k, 0.78 * k, 0.04 * k), "costume-robot", { at: [s * w, cy + 0.02 * k, -0.02 * k] });
        p.add(cylinder(0.075 * k, 0.075 * k, 0.09 * k), "costume-robot-dark", { at: [s * 0.465 * k, cy - 0.02 * k, 0], rot: [0, 0, HALF_PI] });
        p.add(box(0.08 * k, 0.06 * k, 0.06 * k, 0.02 * k), "costume-robot-dark", { at: [s * 0.2 * k, cy + 0.44 * k, 0.33 * k] }, { shell: false });
      }
      p.add(capsule(0.022 * k, 0.17 * k), "costume-robot-dark", { at: [0.12 * k, cy + 0.54 * k, -0.02 * k] });
      p.add(sphere(0.065 * k), "costume-witch-band", { at: [0.12 * k, cy + 0.67 * k, -0.02 * k] });
      return;
    }
  }
}

/** Where the eyes sit in front of the head center (head radii), or null for the usual place. */
export function costumeEyeZ(id: CostumeId, r: number, glasses: boolean): number | null {
  const k = r / 0.3;
  switch (id) {
    case "sheet-ghost": {
      const s = SHEET_HEAD_SCALE * r;
      return glasses ? s * 1.1 : Math.sqrt(s ** 2 - (0.105 * k) ** 2 - (0.03 * k) ** 2) - 0.012 * k;
    }
    case "superhero":
      return glasses ? r * 1.1 : r * 0.98;
    default:
      return null;
  }
}

/** The two dark eye holes of the sheet, on the sheet in front of the eyes. */
export function sheetEyeHoles(p: PartSet, r: number, cy: number): void {
  const k = r / 0.3;
  const s = SHEET_HEAD_SCALE * r;
  for (const sx of [1, -1]) {
    const x = sx * 0.105 * k;
    const y = 0.03 * k;
    p.add(sphere(0.092 * k), "scene-outline", { at: [x, cy + y, Math.sqrt(s ** 2 - x ** 2 - y ** 2) - 0.012 * k], scale: [1, 1.3, 0.35] }, { shell: false });
  }
}

/** The body part of a Costume, added to the core PartSet. `seated` shortens the sheet to the lap. */
export function bodyCostume(p: PartSet, id: CostumeId, l: CostumeLayout, seated: boolean): void {
  const { bodyR, bodyLen } = l.plan;
  switch (id) {
    case "none":
    case "witch":
    case "pumpkin-head":
    case "cat":
      return;
    case "vampire": {
      // A high rounded collar standing up around the back of the neck, and a bow tie.
      const y = l.torsoTop + 0.1 * (bodyR / 0.27);
      const r = l.plan.headR;
      for (const b of [-1.55, -1.0, -0.5, 0, 0.5, 1.0, 1.55]) {
        const tall = 1.55 + 0.5 * Math.cos(b);
        const at: Triple = [Math.sin(b) * r * 1.02, y + 0.03 * tall, -Math.cos(b) * r * 1.02];
        p.add(sphere(0.1 * (r / 0.3)), "costume-cape-dark", { at, rot: [0, Math.PI - b, 0], scale: [1.25, tall, 0.5] });
        p.add(sphere(0.085 * (r / 0.3)), "costume-cape-lining", { at: [at[0] * 0.95, at[1] - 0.005, at[2] * 0.95], rot: [0, Math.PI - b, 0], scale: [1.15, tall * 0.92, 0.3] }, { shell: false });
      }
      const by = l.torsoTop - 0.1;
      const bz = torsoZ(l, 0, by) + 0.012;
      for (const s of [1, -1]) p.add(sphere(0.075), "costume-cape-lining", { at: [s * 0.07, by, bz], rot: [0, s * 0.2, s * 0.2], scale: [1.2, 0.8, 0.5] }, { shell: false });
      p.add(sphere(0.04), "costume-cape-lining", { at: [0, by, bz + 0.012] }, { shell: false });
      return;
    }
    case "sheet-ghost": {
      const top = l.torsoTop - 0.02;
      const bottom = seated ? l.hipY - 0.04 : 0.17;
      const rBottom = bodyR * (seated ? 1.5 : 1.65);
      const h = top - bottom;
      p.add(sphere(bodyR * 1.1), "costume-sheet", { at: [0, l.torsoTop - bodyR * 0.55, 0], scale: [1.05, 0.85, 0.95] });
      p.add(cylinder(bodyR * 1.0, rBottom, h), "costume-sheet", { at: [0, bottom + h / 2, 0] });
      // A wavy hem: a ring of rounded lobes, alternately lower and higher.
      const n = 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        p.add(sphere(rBottom * 0.27), "costume-sheet", { at: [Math.sin(a) * rBottom * 0.96, bottom + (i % 2 === 0 ? 0.0 : 0.045), Math.cos(a) * rBottom * 0.96], scale: [1, 0.85, 1] });
      }
      return;
    }
    case "superhero": {
      const y = l.bodyY + 0.04;
      const z = torsoZ(l, 0, y);
      p.add(sphere(0.105), "costume-hero-mask", { at: [0, y, z - 0.004], scale: [1, 1, 0.22] }, { shell: false });
      p.add(sphere(0.07), "costume-bone", { at: [0, y, z + 0.006], scale: [1, 1, 0.2] }, { shell: false });
      return;
    }
    case "skeleton-pajamas": {
      // Cartoon bones on the onesie: a breastbone, three pairs of ribs, a spine and a belly button knob.
      p.add(capsule(0.016, bodyLen * 0.6 + 0.12), "costume-bone", { at: [0, l.bodyY + 0.07, torsoZ(l, 0, l.bodyY + 0.07) + 0.004] }, { shell: false });
      [0.16, 0.075, -0.01].forEach((dy, i) => {
        const y = l.bodyY + bodyLen / 2 + dy - 0.03;
        const half = torsoRadius(l, y) * 0.78;
        for (const s of [1, -1]) {
          const x = (s * half) / 2 + s * 0.01;
          p.add(capsule(0.017, half * 0.82), "costume-bone", { at: [x, y - 0.012 * i, torsoZ(l, x, y) + 0.003], rot: [0, s * 0.7, -s * (HALF_PI + 0.22)] }, { shell: false });
        }
      });
      for (let i = 0; i < 4; i++) {
        const y = l.bodyY + bodyLen / 2 + 0.1 - i * 0.08;
        p.add(sphere(0.032), "costume-bone", { at: [0, y, -torsoZ(l, 0, y) - 0.002], scale: [1.2, 0.8, 0.8] }, { shell: false });
      }
      return;
    }
    case "robot-box": {
      const top = l.torsoTop - 0.03;
      const bottom = l.bodyY - bodyLen / 2 - bodyR * 0.62;
      const h = top - bottom;
      const w = bodyR * 2;
      const d = bodyR * 1.7;
      const mid = (top + bottom) / 2;
      p.add(box(w, h, d, 0.07), "costume-robot", { at: [0, mid, 0] });
      const z = d / 2 + 0.004;
      p.add(box(w * 0.62, h * 0.3, 0.03, 0.014), "costume-robot-dark", { at: [0, mid + h * 0.17, z] }, { shell: false });
      p.add(box(w * 0.5, h * 0.2, 0.03, 0.012), "scene-screen", { at: [0, mid + h * 0.17, z + 0.008] }, { shell: false });
      for (const dx of [-0.07, 0, 0.07]) p.add(capsule(0.008, 0.05 + Math.abs(dx)), "costume-witch-band", { at: [dx * 1.2, mid + h * 0.17, z + 0.018], rot: [0, 0, HALF_PI] }, { shell: false });
      ["costume-witch-band", "costume-cape-lining", "costume-bone"].forEach((token, i) => p.add(sphere(0.032), token, { at: [(i - 1) * 0.1 - 0.0, mid - h * 0.1, z + 0.006], scale: [1, 1, 0.5] }, { shell: false }));
      p.add(cylinder(0.055, 0.055, 0.03), "costume-robot-dark", { at: [0.0, mid - h * 0.3, z + 0.004], rot: [HALF_PI, 0, 0] }, { shell: false });
      p.add(capsule(0.008, 0.05), "costume-bone", { at: [0.012, mid - h * 0.3 + 0.01, z + 0.02], rot: [0, 0, -0.5] }, { shell: false });
      return;
    }
  }
}

/** Cartoon bones along a sleeve (the skeleton pajamas). The arm hangs along -y from its pivot. */
export function sleeveBones(p: PartSet, armLen: number): void {
  const mid = -(armLen / 2 + ARM_R * 0.5);
  p.add(capsule(0.013, armLen * 0.55), "costume-bone", { at: [0, mid, ARM_R * 0.92] }, { shell: false });
  for (const dy of [-0.5, 0.5]) p.add(sphere(0.026), "costume-bone", { at: [0, mid + dy * armLen * 0.55 - dy * 0.0, ARM_R * 0.92], scale: [1.3, 0.9, 0.9] }, { shell: false });
}

/** Cartoon bones along a standing trouser leg, from the hip pivot down. */
export function legBones(p: PartSet, legLen: number): void {
  const mid = -(legLen / 2 + 0.07);
  p.add(capsule(0.015, legLen * 0.6 + 0.04), "costume-bone", { at: [0, mid, 0.075] }, { shell: false });
  p.add(sphere(0.03), "costume-bone", { at: [0, mid - legLen * 0.3 - 0.04, 0.078], scale: [1.3, 0.9, 0.9] }, { shell: false });
  p.add(sphere(0.03), "costume-bone", { at: [0, mid + legLen * 0.3 + 0.04, 0.078], scale: [1.3, 0.9, 0.9] }, { shell: false });
}

/** Bones on the seated thighs and shins (the figure's own frame). */
export function seatedLegBones(p: PartSet, hipLocal: number, footY: number, shinLen: number): void {
  for (const s of [1, -1]) {
    p.add(capsule(0.014, 0.12), "costume-bone", { at: [s * 0.11, hipLocal + 0.04 + 0.085, 0.17], rot: [HALF_PI, 0, 0] }, { shell: false });
    p.add(capsule(0.014, Math.max(0.04, shinLen * 0.6)), "costume-bone", { at: [s * 0.11, footY + 0.08 + shinLen / 2, 0.36 + 0.09] }, { shell: false });
    p.add(sphere(0.032), "costume-bone", { at: [s * 0.11, footY + 0.08 + shinLen + 0.0, 0.36 + 0.085], scale: [1.3, 0.9, 0.9] }, { shell: false });
  }
}

/** A Drape: its parts in the pivot's own frame, where the pivot sits in the figure frame, and the rest tilt. */
export interface DrapeBuild {
  readonly parts: PartSet;
  readonly at: Triple;
  /** Rest turn about x (positive swings the bottom toward the back). */
  readonly rest: number;
}

const CAPE_COLORS: Readonly<Partial<Record<CostumeId, readonly [TokenName, TokenName]>>> = {
  witch: ["costume-witch", "costume-cape-lining"],
  vampire: ["costume-cape-dark", "costume-cape-lining"],
  superhero: ["costume-hero", "costume-hero-mask"],
};

/**
 * The cape or tail of a Costume, or null. Standing, a cape hangs from the shoulders. Seated, it falls
 * behind the backrest and the push handles, and the tail curls up beside the backrest.
 */
export function buildDrape(id: CostumeId, l: CostumeLayout, seated: boolean, figureY: number): DrapeBuild | null {
  const { bodyR } = l.plan;
  const colors = CAPE_COLORS[id];
  if (colors) {
    const [outer, lining] = colors;
    const y0 = seated ? l.torsoTop - 0.12 : l.torsoTop - 0.1;
    const len = seated ? Math.max(0.3, y0 + figureY - (SEAT_TOP + 0.02)) : Math.max(0.35, y0 - 0.2);
    const tr = bodyR * 0.8;
    const br = bodyR * (seated ? 1.25 : 1.4);
    const p = new PartSet();
    p.add(sphere(tr), outer, { at: [0, 0, 0], scale: [1.05, 0.38, 0.3] });
    p.add(cylinder(tr, br, len), outer, { at: [0, -len / 2, 0], scale: [1, 1, 0.15] });
    p.add(sphere(br), outer, { at: [0, -len, 0], scale: [1, 0.2, 0.15] });
    p.add(cylinder(tr * 1.07, br * 1.09, len * 0.97), lining, { at: [0, -len / 2, 0.022], scale: [1, 1, 0.1] }, { shell: false });
    p.add(sphere(br * 1.09), lining, { at: [0, -len * 0.99, 0.022], scale: [1, 0.2, 0.1] }, { shell: false });
    const z0 = -(bodyR * TORSO_FLAT + 0.03);
    return { parts: p, at: [0, y0, z0], rest: seated ? 0.35 : 0.07 };
  }
  if (id === "cat") {
    const p = new PartSet();
    if (seated) {
      tubeChain(p, "costume-cat", [0, 0, 0], [1.5, 1.05, 0.5, 0.0, -0.45], 0.13, 0.04, 0.034, "costume-cat");
      return { parts: p, at: [0.1, SEAT_TOP + 0.1 - figureY, -0.34], rest: 0 };
    }
    tubeChain(p, "costume-cat", [0, 0, 0], [2.25, 1.9, 1.2, 0.5, -0.2], 0.13, 0.04, 0.034, "costume-cat");
    return { parts: p, at: [0, l.hipY + 0.04, -bodyR * 0.8], rest: 0 };
  }
  return null;
}
