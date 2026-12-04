// Friendly Halloween_Dressing (art-pass Requirement 4): jack-o'-lanterns with round eyes and a
// smile of round dots, warm Light_Pools under them and under the porch lamp, orange and purple
// string lights with a gentle sag, soft cobwebs in upper room corners and a few paper bats with
// scalloped wings. Cozy and cartoon-like: no jagged teeth, no spikes, no dripping shapes.
// Bodies go in the `decor` slot (no shadow pass), faces in the `ember` slot and bulbs in the
// `bulb` slot, so lights out (materials.setWarmLightsOn) darkens them all (Requirement 7.3).
import { Euler, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import type { Mesh } from "three";
import type { RoomBox, Vec3 } from "../../../sim/house-layout.ts";
import { ROOM_BOXES } from "../../../sim/house-layout.ts";
import { BACK_Z, ROOF_OVERHANG, ROOF_RISE, ROOF_RUN, WALL_THICKNESS } from "../constants.ts";
import type { TokenName } from "../palette.ts";
import { PartSet } from "../primitives.ts";
import type { Kit, Shape } from "../primitives.ts";
import { GARAGE_LIGHT } from "./art-constants.ts";
import { batPose, sagPoints } from "./art-math.ts";
import type { BatPose } from "./art-math.ts";
import { Decor, dBox, dCapsule, dCylinder, dSphere } from "./decor-kit.ts";
import { FACADE_Z, LAWN_Y, PORCH, PORCH_LAMP_Y } from "./exterior.ts";
import { DRIVEWAY, drivewayY } from "./street.ts";
import { softMesh } from "./soft.ts";
import type { SoftDisc } from "./soft.ts";

const W = WALL_THICKNESS;
const HALF_PI = Math.PI / 2;

// ---- Sizes and counts (exempt from the token rule, like ../constants.ts) ----
export const BAT_COUNT = 4;
const BULB_RADIUS = 0.05;
const BULB_SPACING = 0.42;
const WIRE_THICKNESS = 0.018;
const POOL_ALPHA = 0.75;
const pumpkinBody = (r: number): Shape => ({ kind: "sphere", r, segments: 8, rings: 5 });
const bulbShape: Shape = { kind: "sphere", r: BULB_RADIUS, segments: 5, rings: 3 };
/** Window spill on the lawn: x of the lit ground-floor windows, the pool radius and its stretch along x. */
const WINDOW_SPILL: readonly (readonly [number, number, number])[] = [
  [1.5, 1.9, 1.3],
  [6.75, 1.8, 1.2],
  [13.55, 2.4, 1.9],
];

/** Where a jack-o'-lantern stands, its size and which way its face looks (+z toward the camera, -z toward the street). */
export interface Lantern {
  readonly at: readonly [number, number, number];
  readonly r: number;
  readonly face: 1 | -1;
  /** A lit jack-o'-lantern has a glowing face; an unlit one is a plain pumpkin. */
  readonly lit: boolean;
}

/** Porch steps and deck (face the street) and the yard pumpkin patch (faces the camera). */
export const LANTERNS: readonly Lantern[] = [
  { at: [9.22, PORCH.top - 0.15, -6.5], r: 0.27, face: -1, lit: true },
  { at: [10.42, PORCH.top - 0.3, -6.74], r: 0.23, face: -1, lit: true },
  { at: [10.5, PORCH.top, -5.64], r: 0.26, face: -1, lit: true },
  { at: [16.8, LAWN_Y, -8.15], r: 0.15, face: -1, lit: false },
  { at: [16.95, 0, -0.75], r: 0.24, face: 1, lit: true },
  { at: [17.45, 0, -1.25], r: 0.17, face: 1, lit: false },
  { at: [16.85, 0, -1.55], r: 0.13, face: 1, lit: false },
];

/** The floor rectangle of the yard pumpkin patch (grass and other scatter keep clear of it). */
export const PUMPKIN_PATCH = { x0: 16.55, z0: -1.85, x1: 17.75, z1: -0.4 } as const;

/** One jack-o'-lantern: a ribbed round pumpkin, a curly stem and (lit) a friendly face. */
export function jackOLantern(parts: PartSet, l: Lantern): void {
  const d = new Decor(parts, l.at[1]);
  const [x, y0, z] = l.at;
  const r = l.r;
  const sx = 1.25;
  const sy = 0.85;
  const y = y0 + r * sy;
  d.obj(pumpkinBody(r), "art-pumpkin", { at: [x, y, z], scale: [sx, sy, sx] });
  // Two side lobes in the darker pumpkin token read as ribs.
  for (const side of [-1, 1]) d.flat(pumpkinBody(r * 0.78), "art-pumpkin-dark", { at: [x + side * r * 0.5, y - r * 0.04, z - l.face * r * 0.08], scale: [1.05, sy * 1.02, 1.1] });
  d.flat(dCapsule(r * 0.12, r * 0.35), "art-stem", { at: [x + r * 0.05, y + r * sy + r * 0.12, z], rot: [0, 0, -0.35] });
  d.flat(dSphere(r * 0.16), "scene-leaf", { at: [x - r * 0.25, y + r * sy * 0.95, z + l.face * r * 0.05], scale: [1.4, 0.4, 1] });
  if (!l.lit) return;
  // Face elements sit just in front of the body's surface: z on the ellipsoid at (fx, fy).
  const surface = (fx: number, fy: number): number => sx * r * Math.sqrt(Math.max(0, 1 - (fx / (sx * r)) ** 2 - (fy / (sy * r)) ** 2)) + 0.012;
  const ember = (shape: Shape, fx: number, fy: number, scale: readonly [number, number, number]): void => {
    parts.add(shape, "candle-amber", { at: [x + fx, y + fy, z + l.face * surface(fx, fy)], rot: [HALF_PI, 0, 0], scale }, { slot: "ember", shell: false });
  };
  // Big round eyes, a round nose and a smile of round dots (no teeth, no points).
  for (const side of [-1, 1]) ember(dCylinder(r * 0.2, r * 0.2, 0.03, 8), side * r * 0.4, r * 0.18, [1, 1, 1.1]);
  ember(dCylinder(r * 0.09, r * 0.09, 0.03, 6), 0, -r * 0.05, [1, 1, 1]);
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) / 2;
    ember(dCylinder(r * 0.11, r * 0.11, 0.03, 6), u * r * 0.5, -r * 0.36 + r * 0.16 * u * u, [1.3, 1, 1]);
  }
}

/** The warm Light_Pools: under the lit jack-o'-lanterns, under the porch lamp and on the wall around it. */
export function lightPools(kit: Kit): Mesh {
  const discs: SoftDisc[] = LANTERNS.filter((l) => l.lit).map((l) => ({ r: 0.65 + l.r * 2, at: [l.at[0], l.at[1] + 0.025, l.at[2]], alpha: POOL_ALPHA, stretch: [1.2, 1] }));
  const lampX = 9.8 - 0.82;
  discs.push({ r: 1.0, at: [lampX + 0.35, PORCH.top + 0.03, FACADE_Z - 0.75], alpha: POOL_ALPHA * 0.8, stretch: [1.3, 0.8] });
  discs.push({ r: 0.7, at: [lampX, PORCH_LAMP_Y, FACADE_Z - 0.06], rot: [HALF_PI, 0, 0], alpha: POOL_ALPHA * 0.7 });
  // The garage's hanging strip lights the car, the generator and the tool wall.
  discs.push({ r: 2.6, at: [GARAGE_LIGHT.x, 0.03, GARAGE_LIGHT.z], alpha: POOL_ALPHA * 0.7, stretch: [1.35, 1] });
  // Warm light from the lit ground-floor windows spills onto the lawn in front of them (strong
  // warm-inside, cool-outside contrast, Requirement 7.4); the garage door windows are a wide strip.
  for (const [x, r, sx] of WINDOW_SPILL) {
    const z = FACADE_Z - 0.55 - r * 0.25;
    // The garage door window light lands on the driveway slab, which stands above the lawn.
    const onDriveway = x >= DRIVEWAY.x0 && x <= DRIVEWAY.x1;
    discs.push({ r, at: [x, (onDriveway ? drivewayY(z) : LAWN_Y) + 0.03, z], alpha: POOL_ALPHA * 0.75, stretch: [sx, 0.7] });
  }
  const mesh = softMesh(kit, "art:light-pools", "pool", "candle-amber", discs);
  return mesh;
}

/** A hanging string of lights from `a` to `b` (along x), in spans that each sag by `sag`. */
export function stringLights(parts: PartSet, a: Vec3, b: Vec3, spans: number, sag: number): void {
  const d = new Decor(parts, -100);
  let k = 0;
  for (let s = 0; s < spans; s++) {
    const t0 = s / spans;
    const t1 = (s + 1) / spans;
    const p0 = { x: a.x + (b.x - a.x) * t0, y: a.y + (b.y - a.y) * t0, z: a.z + (b.z - a.z) * t0 };
    const p1 = { x: a.x + (b.x - a.x) * t1, y: a.y + (b.y - a.y) * t1, z: a.z + (b.z - a.z) * t1 };
    const len = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    const n = Math.max(3, Math.round(len / BULB_SPACING) + 1);
    const pts = sagPoints(p0, p1, n, sag);
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i];
      const q = pts[i + 1];
      if (!p || !q) continue;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const seg = Math.hypot(dx, dy, q.z - p.z);
      d.flat(dBox(seg + 0.01, WIRE_THICKNESS, WIRE_THICKNESS), "art-wire", { at: [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2], rot: [0, 0, Math.atan2(dy, dx)] });
      if (i === 0 && s > 0) continue;
      const token: TokenName = k % 2 === 0 ? "art-bulb-orange" : "art-bulb-purple";
      parts.add(bulbShape, token, { at: [p.x, p.y - BULB_RADIUS * 1.3, p.z], scale: [1, 1.3, 1] }, { slot: "bulb", shell: false });
      k++;
    }
    const last = pts[pts.length - 1];
    if (last && s === spans - 1) parts.add(bulbShape, k % 2 === 0 ? "art-bulb-orange" : "art-bulb-purple", { at: [last.x, last.y - BULB_RADIUS * 1.3, last.z], scale: [1, 1.3, 1] }, { slot: "bulb", shell: false });
  }
}

/**
 * String lights on the two roof pieces (Requirement 4.3): along the street-side eave and the ridge of
 * the upper roof, and along the eave of the hall and garage roof. They hide with their roof piece
 * when the Cutaway lifts it.
 */
export function roofLights(upperRoof: PartSet, garageRoof: PartSet): void {
  const upper = ROOM_BOXES.bedroom;
  const garage = ROOM_BOXES.garage;
  const eaveZ = BACK_Z - W - 0.1 - 0.06;
  const ridgeZ = BACK_Z - W - 0.1 + ROOF_RUN + 0.16;
  const ux0 = upper.min.x - W / 2 - ROOF_OVERHANG + 0.1;
  const ux1 = ROOM_BOXES.bathroom.max.x + W / 2 + ROOF_OVERHANG - 0.1;
  stringLights(upperRoof, { x: ux0, y: upper.max.y - 0.02, z: eaveZ }, { x: ux1, y: upper.max.y - 0.02, z: eaveZ }, 4, 0.16);
  stringLights(upperRoof, { x: ux0 + 0.2, y: upper.max.y + ROOF_RISE - 0.02, z: ridgeZ }, { x: ux1 - 0.2, y: upper.max.y + ROOF_RISE - 0.02, z: ridgeZ }, 4, 0.12);
  const gx0 = ROOM_BOXES.frontDoor.min.x + W / 2 + 0.6;
  const gx1 = garage.max.x + W / 2 + ROOF_OVERHANG - 0.1;
  stringLights(garageRoof, { x: gx0, y: garage.max.y - 0.02, z: eaveZ }, { x: gx1, y: garage.max.y - 0.02, z: eaveZ }, 3, 0.16);
}
/** String lights along the front edge of the porch roof (in the plot PartSet). */
export function porchLights(parts: PartSet): void {
  const z = FACADE_Z - (FACADE_Z - PORCH.z1) - 0.38;
  stringLights(parts, { x: PORCH.x0 - 0.1, y: 2.4, z }, { x: PORCH.x1 + 0.1, y: 2.4, z }, 2, 0.12);
}

/**
 * A soft quarter cobweb in an upper corner of a back wall (Requirement 4.2): thin pale strands of
 * low contrast, flat on the wall. `side` -1 is the left corner, 1 the right.
 */
export function cobweb(d: Decor, b: RoomBox, side: -1 | 1, size: number, spider = false): void {
  const cx = side < 0 ? b.min.x + W / 2 + 0.02 : b.max.x - W / 2 - 0.02;
  const cy = b.max.y - 0.2;
  const z = BACK_Z + 0.05;
  const strand = (x0: number, y0: number, x1: number, y1: number): void => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    d.flat(dBox(len, 0.012, 0.01), "art-cobweb", { at: [(x0 + x1) / 2, (y0 + y1) / 2, z], rot: [0, 0, Math.atan2(y1 - y0, x1 - x0)] });
  };
  const angles = [0, 0.4, 0.8, 1.17, HALF_PI].map((a) => a);
  const dirAt = (a: number): [number, number] => [-side * Math.cos(a), -Math.sin(a)];
  for (const a of angles) {
    const [dx, dy] = dirAt(a);
    strand(cx, cy, cx + dx * size, cy + dy * size);
  }
  // Rings of slightly sagging arcs between the radial strands.
  for (const f of [0.35, 0.62, 0.88]) {
    for (let i = 0; i < angles.length - 1; i++) {
      const [ax, ay] = dirAt(angles[i] ?? 0);
      const [bx, by] = dirAt(angles[i + 1] ?? 0);
      const mid = f * size * 0.9;
      const mx = cx + ((ax + bx) / 2) * mid;
      const my = cy + ((ay + by) / 2) * mid;
      strand(cx + ax * f * size, cy + ay * f * size, mx, my);
      strand(mx, my, cx + bx * f * size, cy + by * f * size);
    }
  }
  if (!spider) return;
  // A tiny, round, smiling spider no bigger than a button, on a thread.
  const [sdx] = dirAt(0.8);
  const sx = cx + sdx * size * 0.55;
  const sy = cy - size * 0.95;
  strand(sx, cy - size * 0.5, sx, sy + 0.04);
  d.flat(dSphere(0.035), "art-bat", { at: [sx, sy, z + 0.03] });
  for (const e of [-1, 1]) d.flat(dSphere(0.009), "color-white", { at: [sx + e * 0.012, sy + 0.008, z + 0.064] });
}

/** One paper bat facing +x: round body, round ears, scalloped wings and a friendly face. */
function batParts(): PartSet {
  const p = new PartSet();
  const lump = (r: number): Shape => ({ kind: "sphere", r, segments: 6, rings: 4 });
  p.add(lump(0.12), "art-bat", { at: [0, 0, 0], scale: [1.1, 1, 0.9] });
  p.add(lump(0.07), "art-bat-belly", { at: [0.07, -0.03, 0], scale: [0.6, 1, 0.8] });
  for (const side of [-1, 1]) {
    p.add(lump(0.045), "art-bat", { at: [0.04, 0.12, side * 0.06] });
    // Scalloped wing: three soft lumps, flattened, getting smaller toward the tip.
    p.add(lump(0.16), "art-bat", { at: [-0.02, 0.02, side * 0.22], scale: [0.85, 0.22, 1] });
    p.add(lump(0.13), "art-bat", { at: [-0.06, 0.03, side * 0.42], scale: [0.85, 0.22, 1] });
    p.add(lump(0.09), "art-bat", { at: [-0.08, 0.05, side * 0.57], scale: [0.85, 0.22, 1] });
    p.add(lump(0.022), "color-white", { at: [0.125, 0.03, side * 0.04] });
  }
  return p;
}

/** The paper bats as one instanced mesh (Requirement 4.5), posed for time 0. */
export function paperBats(kit: Kit): InstancedMesh {
  const mesh = new InstancedMesh(batParts().bodyGeometry(kit.palette), kit.materials.get("vertex"), BAT_COUNT);
  mesh.name = "art:bats";
  mesh.frustumCulled = false;
  poseBats(mesh, 0);
  return mesh;
}

const BAT_SCALE = 1.25;

/** The matrix of one bat at a pose (exported for tests). */
export function batMatrix(pose: BatPose, out = new Matrix4()): Matrix4 {
  const q = new Quaternion().setFromEuler(new Euler(0.12 * Math.sin(pose.heading), -pose.heading, 0, "YXZ"));
  return out.compose(new Vector3(pose.x, pose.y, pose.z), q, new Vector3(BAT_SCALE, BAT_SCALE * (1.1 - 0.1 * pose.flap), BAT_SCALE * pose.flap));
}

/** Move every bat to its pose at `timeMs` (art-math.batPose). */
export function poseBats(mesh: InstancedMesh, timeMs: number): void {
  const m = new Matrix4();
  for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, batMatrix(batPose(i, timeMs), m));
  mesh.instanceMatrix.needsUpdate = true;
}
