// The Exterior of the house plot (art-pass Requirement 5): the facade on the outer faces of the
// walls (siding, framed windows with shutters and flower boxes, the exterior front door and the
// garage door), roof shingles, the porch, the rear lawn with its stone retaining wall and a stoop
// down to the street, path stones, a mailbox, a picket fence, grass tufts and background trees.
// Facade parts go into each room's structure PartSet (so the Cutaway lifts them with the room)
// and their panes into the room's window PartSet (lit and dark with the house windows).
import { Color, Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import type { StageRoomId } from "../../../data/loaders/room-map.loader.ts";
import type { RoomBox } from "../../../sim/house-layout.ts";
import { ROOF_BACK_GAP, ROOF_STRIP_LIFT } from "../../../sim/house-layout.ts";
import { BACK_Z, FLOOR_THICKNESS, GROUND_Y, ROOF_RISE, ROOF_RUN, ROOF_THICKNESS, WALL_THICKNESS } from "../constants.ts";
import { PartSet, box, cylinder } from "../primitives.ts";
import type { Kit } from "../primitives.ts";
import type { Rect } from "./ao.ts";
import { scatter, seededRandom } from "./art-math.ts";
import { Decor, dBox, dCapsule, dCylinder, dSphere } from "./decor-kit.ts";
import { familyClearZone } from "./footprints.ts";

const W = WALL_THICKNESS;
const F = FLOOR_THICKNESS;
const HALF_PI = Math.PI / 2;

/** The outer face of the back wall (the street side of the house). */
export const FACADE_Z = BACK_Z - W;
/** The rear lawn: its top, its street edge and its width. */
export const LAWN_Y = -0.45;
export const LAWN_FRONT_Z = -8.8;
export const LAWN_X0 = -0.6;
export const LAWN_X1 = 22.4;
/** The porch deck in front of the exterior door (door center x = 9.8). */
export const PORCH = { x0: 8.7, x1: 10.9, z1: -6.35, top: 0 } as const;
const PORCH_DEPTH = FACADE_Z - PORCH.z1;
/** The stoop runs down along +x in a notch of the lawn's street edge. */
export const STOOP = { x0: 11.5, x1: 14.5, z0: -7.9, steps: 7 } as const;
const DOOR_X = 9.8;
/** Height of the porch wall lamp's glass. */
export const PORCH_LAMP_Y = 1.62;

const BOARD = 0.3;
const SIDING = "art-siding";
const TRIM = "art-siding-trim";

/** Horizontal siding boards on a vertical face, from y0 to y1, along x (face at z) or along z (face at x). */
function siding(d: Decor, along: "x" | "z", a0: number, a1: number, y0: number, y1: number, at: number, out: number): void {
  let i = 0;
  for (let y = y0; y < y1 - 1e-6; y += BOARD, i++) {
    const h = Math.min(BOARD, y1 - y);
    // Each board steps out a little at its bottom edge and gets lighter upward (cheap clapboard look).
    const shade = 0.84 + 0.16 * Math.min(1, (y - y0) / Math.max(1, y1 - y0)) + (i % 2) * 0.03;
    const depth = 0.03 + (i % 2) * 0.01;
    const off = out * (depth / 2 + 0.004);
    if (along === "x") d.flat(dBox(a1 - a0, h - 0.015, depth), SIDING, { at: [(a0 + a1) / 2, y + h / 2, at + off] }, { shade });
    else d.flat(dBox(depth, h - 0.015, a1 - a0), SIDING, { at: [at + off, y + h / 2, (a0 + a1) / 2] }, { shade });
  }
}

/** A window on the street-side facade: pane, frame, mullions, shutters and a flower box. */
function facadeWindow(d: Decor, windows: PartSet, cx: number, cy: number, w: number, h: number, flowers: readonly string[]): void {
  const z = FACADE_Z - 0.035;
  windows.add(box(w, h, 0.03), "scene-window-dark", { at: [cx, cy, z] }, { slot: "window" });
  const t = 0.09;
  d.flat(dBox(w + 2 * t, t, 0.07), TRIM, { at: [cx, cy + h / 2 + t / 2, z - 0.01] }, { shell: true });
  d.flat(dBox(w + 2 * t + 0.12, t * 0.9, 0.12), TRIM, { at: [cx, cy - h / 2 - t / 2, z - 0.03] }, { shell: true });
  d.flat(dBox(t, h, 0.07), TRIM, { at: [cx - w / 2 - t / 2, cy, z - 0.01] });
  d.flat(dBox(t, h, 0.07), TRIM, { at: [cx + w / 2 + t / 2, cy, z - 0.01] });
  d.flat(dBox(0.04, h, 0.05), TRIM, { at: [cx, cy, z - 0.02] });
  d.flat(dBox(w, 0.04, 0.05), TRIM, { at: [cx, cy, z - 0.02] });
  for (const side of [-1, 1]) {
    const sx = cx + side * (w / 2 + t + 0.17);
    d.flat(dBox(0.3, h + 0.08, 0.04), "art-shutter", { at: [sx, cy, FACADE_Z - 0.03] }, { shell: true });
    for (const dy of [-0.18, 0.18]) d.flat(dBox(0.2, 0.025, 0.02), "scene-outline", { at: [sx, cy + dy * h, FACADE_Z - 0.055] });
  }
  // Flower box with soft flower heads.
  const by = cy - h / 2 - t - 0.13;
  d.flat(dBox(w + 0.1, 0.2, 0.22, 0.03), "art-porch", { at: [cx, by, FACADE_Z - 0.12] }, { shell: true });
  const n = Math.max(3, Math.round(w / 0.2));
  for (let i = 0; i < n; i++) {
    const fx = cx - w / 2 + (w * (i + 0.5)) / n;
    d.flat(dSphere(0.08), "scene-leaf", { at: [fx, by + 0.12, FACADE_Z - 0.12], scale: [1.2, 0.8, 1] });
    d.flat(dSphere(0.045), flowers[i % flowers.length] ?? "ghost-purple", { at: [fx + 0.02, by + 0.2, FACADE_Z - 0.16] });
  }
}

/** The round bathroom window seen from the street. */
function facadePorthole(d: Decor, windows: PartSet, cx: number, cy: number, r: number): void {
  windows.add(cylinder(r, r, 0.03), "scene-window-dark", { at: [cx, cy, FACADE_Z - 0.03], rot: [HALF_PI, 0, 0] }, { slot: "window" });
  d.flat(dCylinder(r + 0.08, r + 0.08, 0.04, 14), TRIM, { at: [cx, cy, FACADE_Z - 0.02], rot: [HALF_PI, 0, 0] }, { shell: true });
  d.flat(dBox(0.035, 2 * r, 0.05), TRIM, { at: [cx, cy, FACADE_Z - 0.05] });
}

/** The exterior front door with its frame, knob, round window and a wreath around the window. */
function facadeDoor(d: Decor, windows: PartSet): void {
  const z = FACADE_Z - 0.05;
  d.flat(dBox(1.0, 2.05, 0.08, 0.03), "art-door", { at: [DOOR_X, 1.025, z] }, { shell: true });
  d.flat(dBox(0.7, 0.55, 0.02), "scene-wood-dark", { at: [DOOR_X, 0.55, z - 0.045] });
  d.flat(dBox(1.24, 0.1, 0.12), TRIM, { at: [DOOR_X, 2.1, FACADE_Z - 0.05] }, { shell: true });
  d.flat(dBox(0.1, 2.1, 0.12), TRIM, { at: [DOOR_X - 0.55, 1.05, FACADE_Z - 0.05] });
  d.flat(dBox(0.1, 2.1, 0.12), TRIM, { at: [DOOR_X + 0.55, 1.05, FACADE_Z - 0.05] });
  d.flat(dSphere(0.05), "scene-metal", { at: [DOOR_X - 0.32, 1.0, z - 0.06] });
  windows.add(cylinder(0.16, 0.16, 0.03), "scene-window-dark", { at: [DOOR_X, 1.6, z - 0.04], rot: [HALF_PI, 0, 0] }, { slot: "window" });
  wreath(d, DOOR_X, 1.6, z - 0.07, -1);
}

/**
 * A round wreath of leaf spheres with a purple bow (Requirement 4.4), facing +z (dir 1) or -z (dir -1).
 * Exported for the inside face of the front door too.
 */
export function wreath(d: Decor, cx: number, cy: number, z: number, dir: 1 | -1): void {
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    d.flat(dSphere(0.065), i % 2 === 0 ? "scene-leaf" : "art-leaf-light", { at: [cx + Math.cos(a) * 0.25, cy + Math.sin(a) * 0.25, z], scale: [1, 1, 0.6] }, { shell: i % 3 === 0 });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    d.flat(dSphere(0.028), "art-bulb-orange", { at: [cx + Math.cos(a) * 0.25, cy + Math.sin(a) * 0.25, z + dir * 0.05] });
  }
  for (const side of [-1, 1]) d.flat(dSphere(0.07), "ghost-purple", { at: [cx + side * 0.07, cy - 0.27, z + dir * 0.05], scale: [1.2, 0.8, 0.5] });
  d.flat(dSphere(0.04), "ghost-purple-deep", { at: [cx, cy - 0.27, z + dir * 0.07] });
}

/** The garage door on the street side: rounded panels with grooves and a row of small windows. */
function garageDoor(d: Decor, windows: PartSet): void {
  const x0 = 11.9;
  const x1 = 15.2;
  const z = FACADE_Z - 0.045;
  d.flat(dBox(x1 - x0 + 0.24, 0.12, 0.1), TRIM, { at: [(x0 + x1) / 2, 2.36, FACADE_Z - 0.05] }, { shell: true });
  for (let i = 0; i < 4; i++) {
    const y = 0.29 + i * 0.57;
    d.flat(dBox(x1 - x0, 0.54, 0.06, 0.03), i % 2 === 0 ? "art-door" : "art-shutter", { at: [(x0 + x1) / 2, y, z] }, { shell: true, shade: 0.9 + i * 0.04 });
  }
  for (let k = 0; k < 4; k++) windows.add(box(0.55, 0.26, 0.02), "scene-window-dark", { at: [x0 + 0.5 + k * 0.77, 1.99, z - 0.04] }, { slot: "window" });
  d.flat(dBox(0.6, 0.05, 0.05), "scene-metal", { at: [(x0 + x1) / 2, 0.5, z - 0.05] });
}

/** Vertical corner trim boards on an outer corner of the house. */
function cornerTrim(d: Decor, x: number, y0: number, y1: number): void {
  d.flat(dBox(0.16, y1 - y0, 0.16), TRIM, { at: [x, (y0 + y1) / 2, FACADE_Z + 0.06] }, { shell: true });
}

/**
 * The facade parts of one room: siding on its outer faces, its street-side windows and doors.
 * `d` writes into the room's structure PartSet, `windows` is the room's window PartSet.
 */
export function facadeRoom(room: StageRoomId, b: RoomBox, d: Decor, windows: PartSet, dRight: Decor = d): void {
  const y0 = b.min.y - F;
  const y1 = b.max.y;
  const left = b.min.x === 0 ? b.min.x - W / 2 : b.min.x;
  const right = room === "garage" || room === "bathroom" || room === "basement" ? b.max.x + W / 2 : b.max.x;
  const flowersA = ["ghost-purple", "scene-fabric-3", "art-star-green"] as const;
  const flowersB = ["art-bulb-purple", "ghost-green", "scene-fabric-3"] as const;
  switch (room) {
    case "basement":
      // Only the left face shows above ground; it is the stone foundation.
      for (let y = GROUND_Y; y < 0 - 1e-6; y += 0.35) d.flat(dBox(0.05, Math.min(0.35, -y) - 0.03, -BACK_Z + W), "art-stone", { at: [left - 0.03, y + Math.min(0.35, -y) / 2, (FACADE_Z + 0) / 2] }, { shade: 0.85 + (Math.round(y * 10) % 3) * 0.06 });
      return;
    case "yard":
      return;
    default:
      break;
  }
  siding(d, "x", left, right, Math.max(y0, LAWN_Y), y1, FACADE_Z, -1);
  if (b.min.x === 0) siding(d, "z", FACADE_Z, 0, y0, y1, left, -1);
  if (room === "garage" || room === "bathroom") siding(dRight, "z", FACADE_Z, 0, y0, y1, right, 1);
  switch (room) {
    case "livingRoom":
      facadeWindow(d, windows, 1.5, 1.95, 1.3, 0.9, flowersA);
      cornerTrim(d, left - 0.02, y0, y1);
      return;
    case "kitchen":
      facadeWindow(d, windows, 6.75, 1.9, 0.9, 0.8, flowersB);
      return;
    case "frontDoor":
      facadeDoor(d, windows);
      return;
    case "garage":
      garageDoor(d, windows);
      cornerTrim(dRight, right + 0.02, y0, y1);
      return;
    case "bedroom":
      facadeWindow(d, windows, 3.6, b.min.y + 1.6, 1.0, 0.9, flowersB);
      cornerTrim(d, left - 0.02, y0, y1);
      return;
    case "bathroom":
      facadePorthole(d, windows, 7.6, b.min.y + 1.8, 0.3);
      cornerTrim(dRight, right + 0.02, y0, y1);
      return;
    default:
      return;
  }
}

/** Shingle rows and a scalloped lower edge on one back roof strip (called from the roof builder). */
export function roofShingles(parts: PartSet, x0: number, x1: number, wallTop: number): void {
  const slope = Math.hypot(ROOF_RISE, ROOF_RUN);
  const angle = -Math.atan2(ROOF_RISE, ROOF_RUN);
  const z0 = BACK_Z - W - ROOF_BACK_GAP;
  const center = new Vector3((x0 + x1) / 2, wallTop + ROOF_RISE / 2 + ROOF_STRIP_LIFT, z0 + ROOF_RUN / 2);
  const along = new Vector3(0, -Math.sin(angle), Math.cos(angle));
  const normal = new Vector3(0, Math.cos(angle), Math.sin(angle));
  const rows = Math.floor(slope / 0.3);
  for (let i = 0; i < rows; i++) {
    const s = -slope / 2 + 0.17 + i * 0.3;
    const p = center.clone().addScaledVector(along, s).addScaledVector(normal, ROOF_THICKNESS / 2 + 0.025);
    parts.add(box(x1 - x0 + 0.06, 0.05, 0.34), "scene-roof", { at: [p.x, p.y, p.z], rot: [angle, 0, 0] }, { slot: "decor", shade: i % 2 === 0 ? 1.08 : 0.94, shell: false });
    const e = p.clone().addScaledVector(along, -0.16).addScaledVector(normal, 0.01);
    parts.add({ kind: "capsule", r: 0.035, len: x1 - x0, segments: 6 }, "scene-roof", { at: [e.x, e.y, e.z], rot: [0, 0, HALF_PI] }, { slot: "decor", shade: 0.86, shell: false });
  }
}

/** The floor footprints that grass and other scatter must avoid on the rear lawn. */
export const LAWN_KEEP_CLEAR: readonly Rect[] = [
  { x0: PORCH.x0 - 0.2, z0: -7.2, x1: PORCH.x1 + 0.2, z1: FACADE_Z },
  { x0: STOOP.x0 - 0.3, z0: LAWN_FRONT_Z, x1: STOOP.x1 + 0.3, z1: STOOP.z0 + 0.3 },
  { x0: 9.4, z0: -8.5, x1: 11.6, z1: -6.8 },
];

/**
 * The porch, rear lawn, retaining wall, stoop, path stones, mailbox and front fence (one PartSet,
 * built as the `exterior` group). Body parts cast shadows; flat decor parts do not.
 */
export function plot(parts: PartSet): void {
  const d = new Decor(parts, LAWN_Y);
  // Lawn blocks around the stoop notch, with a grass top and stone sides.
  const blocks: [number, number, number, number][] = [
    [LAWN_X0, LAWN_FRONT_Z, STOOP.x0, FACADE_Z - 0.01],
    [STOOP.x1, LAWN_FRONT_Z, LAWN_X1, FACADE_Z - 0.01],
    [STOOP.x0, STOOP.z0, STOOP.x1, FACADE_Z - 0.01],
  ];
  for (const [x0, z0, x1, z1] of blocks) {
    d.span("art-stone", x0, GROUND_Y, z0, x1, LAWN_Y - 0.05, z1, { shade: 0.8 });
    d.span("art-lawn", x0, LAWN_Y - 0.06, z0, x1, LAWN_Y, z1);
  }
  // Retaining wall: courses of stone blocks of seeded length and shade on the street face.
  const rand = seededRandom(77);
  let course = 0;
  for (let y = GROUND_Y + 0.04; y < LAWN_Y - 0.1; y += 0.46, course++) {
    const h = Math.min(0.42, LAWN_Y - 0.08 - y);
    for (const [a0, a1] of [[LAWN_X0, STOOP.x0], [STOOP.x1, LAWN_X1]] as const) {
      let x = a0 - (course % 2) * 0.35;
      while (x < a1 - 0.05) {
        const len = 0.55 + rand() * 0.45;
        const s0 = Math.max(x, a0) + 0.03;
        const s1 = Math.min(x + len, a1) - 0.03;
        if (s1 - s0 > 0.1) d.flat(dBox(s1 - s0, h, 0.06), "art-stone-light", { at: [(s0 + s1) / 2, y + h / 2, LAWN_FRONT_Z - 0.02] }, { shade: 0.78 + rand() * 0.3 });
        x += len;
      }
    }
  }
  // Stoop steps along +x, each a stone block from the ground up.
  const rise = (LAWN_Y - GROUND_Y) / STOOP.steps;
  const run = (STOOP.x1 - STOOP.x0) / STOOP.steps;
  for (let i = 0; i < STOOP.steps; i++) {
    const top = LAWN_Y - (i + 1) * rise;
    const x0 = STOOP.x0 + i * run;
    parts.add(box(run + 0.02, top - GROUND_Y, STOOP.z0 - LAWN_FRONT_Z), "art-stone-light", { at: [x0 + run / 2, (top + GROUND_Y) / 2, (STOOP.z0 + LAWN_FRONT_Z) / 2] }, { shade: i % 2 === 0 ? 1 : 0.9 });
  }
  // The porch: deck, two steps, posts, roof, doormat, a bench.
  parts.add(box(PORCH.x1 - PORCH.x0, 0.2, PORCH_DEPTH, 0.03), "art-porch", { at: [(PORCH.x0 + PORCH.x1) / 2, PORCH.top - 0.1, (PORCH.z1 + FACADE_Z) / 2] });
  for (let i = 0; i < 2; i++) {
    const top = PORCH.top - 0.15 * (i + 1);
    const z0 = PORCH.z1 - 0.25 * (i + 1);
    parts.add(box(1.4, top - LAWN_Y + 0.02, 0.26, 0.03), "art-porch", { at: [DOOR_X, (top + LAWN_Y) / 2, z0 + 0.125] }, { shade: 0.92 - i * 0.06 });
  }
  for (let x = PORCH.x0 + 0.1; x < PORCH.x1 - 0.05; x += 0.32) d.flat(dBox(0.29, 0.012, PORCH_DEPTH - 0.02), "art-porch", { at: [x + 0.145, PORCH.top + 0.006, (PORCH.z1 + FACADE_Z) / 2] }, { shade: 1.06 });
  for (const x of [PORCH.x0 + 0.15, PORCH.x1 - 0.15]) parts.add(capsule(0.07, 2.25), "art-siding-trim", { at: [x, 1.2, PORCH.z1 + 0.15] });
  parts.add(box(PORCH.x1 - PORCH.x0 + 0.4, 0.14, PORCH_DEPTH + 0.35, 0.05), "scene-roof", { at: [(PORCH.x0 + PORCH.x1) / 2, 2.52, (PORCH.z1 + FACADE_Z) / 2 - 0.1], rot: [0.14, 0, 0] });
  // The porch wall lamp beside the door: a bracket, a rounded cap and a warm glass that goes dark
  // with the house lights (warm slot, Requirements 5.2 and 7.3).
  const lampX = DOOR_X - 0.82;
  d.flat(dBox(0.16, 0.3, 0.05, 0.02), "scene-metal-dark", { at: [lampX, PORCH_LAMP_Y, FACADE_Z - 0.03] });
  d.flat(dBox(0.05, 0.05, 0.16), "scene-metal-dark", { at: [lampX, PORCH_LAMP_Y + 0.05, FACADE_Z - 0.11] });
  parts.add(capsule(0.09, 0.14), "candle-amber", { at: [lampX, PORCH_LAMP_Y - 0.02, FACADE_Z - 0.2] }, { slot: "warm", shell: false });
  d.flat(dCylinder(0.06, 0.13, 0.07, 8), "scene-metal-dark", { at: [lampX, PORCH_LAMP_Y + 0.15, FACADE_Z - 0.2] });
  d.flat(dBox(0.9, 0.015, 0.5), "art-rug-3", { at: [DOOR_X, PORCH.top + 0.015, FACADE_Z - 0.4] });
  d.flat(dBox(0.7, 0.016, 0.3), "art-rug-1", { at: [DOOR_X, PORCH.top + 0.02, FACADE_Z - 0.4] });
  d.obj(dBox(0.36, 0.06, 0.9, 0.02), "scene-wood", { at: [PORCH.x0 + 0.32, 0.42, FACADE_Z - 0.6] });
  d.obj(dBox(0.06, 0.38, 0.9, 0.02), "scene-wood", { at: [PORCH.x0 + 0.17, 0.66, FACADE_Z - 0.6] });
  // Path stones from the porch steps to the top of the stoop.
  for (const [x, z, r] of [[9.85, -7.05, 0.2], [10.25, -7.45, 0.17], [10.7, -7.75, 0.19], [11.15, -8.05, 0.16], [11.4, -8.4, 0.15]] as const) {
    d.flat(dCylinder(r, r * 1.05, 0.05, 10), "art-stone-light", { at: [x, LAWN_Y + 0.02, z], scale: [1.25, 1, 1] });
  }
  // Mailbox by the bottom of the stoop.
  d.obj(dCapsule(0.045, 1.0), "scene-wood-dark", { at: [15.0, LAWN_Y + 0.5, -8.4] });
  d.obj(dBox(0.26, 0.24, 0.46, 0.05), "art-shutter", { at: [15.0, LAWN_Y + 1.12, -8.4] });
  d.flat(dCylinder(0.13, 0.13, 0.46, 10, ), "art-shutter", { at: [15.0, LAWN_Y + 1.24, -8.4], rot: [HALF_PI, 0, 0], scale: [1, 1, 0.6] });
  d.flat(dBox(0.03, 0.22, 0.06), "ghost-purple", { at: [15.15, LAWN_Y + 1.28, -8.28] });
  d.flat(dBox(0.03, 0.08, 0.14), "ghost-purple", { at: [15.15, LAWN_Y + 1.36, -8.22] });
  // Picket fence along the street edge, open at the stoop.
  const fenceZ = LAWN_FRONT_Z + 0.25;
  for (const [x0, x1] of [[LAWN_X0 + 0.15, STOOP.x0 - 0.15], [STOOP.x1 + 0.15, LAWN_X1 - 0.15]] as const) {
    for (let x = x0; x <= x1 + 1e-6; x += 0.34) {
      d.obj(dBox(0.1, 0.52, 0.04), "scene-linen", { at: [x, LAWN_Y + 0.27, fenceZ] }, { shade: 0.9 });
      d.flat(dCylinder(0.05, 0.05, 0.04, 6), "scene-linen", { at: [x, LAWN_Y + 0.53, fenceZ], rot: [HALF_PI, 0, 0] }, { shade: 0.9 });
    }
    for (const y of [0.22, 0.5]) d.flat(dBox(x1 - x0, 0.05, 0.035), "scene-linen", { at: [(x0 + x1) / 2, LAWN_Y + y, fenceZ - 0.06] }, { shade: 0.82 });
  }
  for (const x of [STOOP.x0 - 0.15, STOOP.x1 + 0.15]) {
    parts.add(box(0.14, 0.85, 0.14, 0.03), "scene-linen", { at: [x, LAWN_Y + 0.42, fenceZ] });
    parts.add(sphereLow(0.1), "scene-linen", { at: [x, LAWN_Y + 0.9, fenceZ] });
  }
  // The garden gate, swung open onto the lawn from the left gate post.
  const gateA = 1.42;
  const dir = { x: Math.cos(gateA), z: Math.sin(gateA) };
  const hinge = { x: STOOP.x0 - 0.26, z: fenceZ + 0.06 };
  for (const k of [0.12, 0.34, 0.56, 0.78]) {
    d.obj(dBox(0.1, 0.5, 0.04), "scene-linen", { at: [hinge.x + dir.x * k, LAWN_Y + 0.29, hinge.z + dir.z * k], rot: [0, -gateA, 0] }, { shade: 0.95 });
  }
  for (const y of [0.2, 0.46]) d.flat(dBox(0.86, 0.05, 0.035), "scene-linen", { at: [hinge.x + dir.x * 0.45, LAWN_Y + y, hinge.z + dir.z * 0.45 - 0.03], rot: [0, -gateA, 0] }, { shade: 0.85 });
}

const capsule = (r: number, len: number) => ({ kind: "capsule", r, len, segments: 6 }) as const;
const sphereLow = (r: number) => ({ kind: "sphere", r, segments: 7, rings: 5 }) as const;

/** One background tree: a trunk and three stacked rounded canopy layers (for instancing). */
function treeParts(): PartSet {
  return new PartSet()
    .add(cylinder(0.16, 0.22, 1.2, 7), "scene-wood-dark", { at: [0, 0.6, 0] })
    .add(sphereLow(1.0), "art-leaf-dark", { at: [0, 1.7, 0], scale: [1, 0.75, 1] })
    .add(sphereLow(0.78), "scene-leaf", { at: [0.1, 2.45, 0.05], scale: [1, 0.8, 1] })
    .add(sphereLow(0.5), "art-leaf-light", { at: [-0.05, 3.05, 0], scale: [1, 0.85, 1] });
}

/** Background trees around the plot and across the street (Requirement 5.3, 5.5). */
export const BACKGROUND_TREES: readonly (readonly [number, number, number])[] = [
  [-2.6, -7.6, 1.25],
  [-3.4, -4.2, 1.5],
  [-2.4, -1.2, 1.05],
  [23.8, -8.0, 1.3],
  [24.6, -4.6, 1.55],
  [23.6, -1.4, 1.1],
  [-8.3, -18.8, 1.35],
  [2.7, -18.9, 1.2],
  [13.7, -18.8, 1.45],
  [24.7, -19.0, 1.3],
  [-14.0, -9.0, 1.6],
  [36.5, -10.0, 1.6],
  [-13.0, 2.0, 1.4],
  [35.0, 1.5, 1.5],
];

/** Instanced background trees (one draw call; far away and fogged, so they need no outline). */
export function backgroundTrees(kit: Kit): Group {
  const group = new Group();
  group.name = "art:trees";
  const parts = treeParts();
  const body = new InstancedMesh(parts.bodyGeometry(kit.palette), kit.materials.get("vertex"), BACKGROUND_TREES.length);
  body.name = "art:trees:body";
  const m = new Matrix4();
  const tint = new Color();
  BACKGROUND_TREES.forEach(([x, z, s], i) => {
    m.compose(new Vector3(x, GROUND_Y, z), new Quaternion().setFromEuler(new Euler(0, i * 1.3, 0)), new Vector3(s, s * (0.9 + (i % 3) * 0.08), s));
    body.setMatrixAt(i, m);
    body.setColorAt(i, tint.setScalar(0.82 + (i % 4) * 0.06));
  });
  body.computeBoundingSphere();
  body.receiveShadow = true;
  group.add(body);
  return group;
}

/** Areas where grass tufts grow, with their ground height. */
function grassAreas(): readonly { area: Rect; y: number; count: number; avoid: readonly Rect[] }[] {
  const yardZone = familyClearZone("yard");
  return [
    { area: { x0: 16.7, z0: -4.4, x1: 21.6, z1: 0.9 }, y: 0, count: 40, avoid: [yardZone, { x0: 16.9, z0: -4.1, x1: 21.0, z1: -2.8 }, { x0: 20.6, z0: -3.3, x1: 21.6, z1: -2.6 }] },
    { area: { x0: LAWN_X0 + 0.1, z0: LAWN_FRONT_Z + 0.35, x1: LAWN_X1 - 0.1, z1: FACADE_Z - 0.15 }, y: LAWN_Y, count: 60, avoid: LAWN_KEEP_CLEAR },
    { area: { x0: -6, z0: 1.4, x1: 27, z1: 7.5 }, y: GROUND_Y, count: 32, avoid: [] },
    { area: { x0: -10, z0: -13.6, x1: 34, z1: -12.4 }, y: GROUND_Y, count: 18, avoid: [] },
  ];
}

/** Grass tufts (three soft blades each) as one instanced mesh with per-tuft tints (Requirement 5.5). */
export function grassTufts(kit: Kit): InstancedMesh {
  const blade = new PartSet()
    .add(box(0.05, 0.3, 0.02), "color-white", { at: [0, 0.14, 0], rot: [0, 0, 0.15] })
    .add(box(0.05, 0.24, 0.02), "color-white", { at: [0.07, 0.11, 0.02], rot: [0.1, 0.8, -0.35] })
    .add(box(0.05, 0.22, 0.02), "color-white", { at: [-0.06, 0.1, -0.02], rot: [-0.1, -0.7, 0.4] });
  const areas = grassAreas();
  const points = areas.flatMap((a, k) => scatter(a.count, 900 + k, a.area, a.avoid, 0.15).map((p) => ({ ...p, y: a.y })));
  const mesh = new InstancedMesh(blade.bodyGeometry(kit.palette), kit.materials.get("vertex"), points.length);
  mesh.name = "art:grass";
  const m = new Matrix4();
  const dark = kit.palette.color("art-grass");
  const light = kit.palette.color("art-grass-light");
  const c = new Color();
  points.forEach((p, i) => {
    m.compose(new Vector3(p.x, p.y, p.z), new Quaternion().setFromEuler(new Euler(0, p.turn, 0)), new Vector3(p.scale, p.scale, p.scale));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.copy(dark).lerp(light, (i * 0.37) % 1));
  });
  mesh.computeBoundingSphere();
  mesh.receiveShadow = true;
  return mesh;
}
