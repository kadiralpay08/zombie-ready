// The street side of the plot (lane D polish round): the street is a raised terrace flush with
// the lot, so the lot is no longer a plinth above a sunken road. A paved driveway ramps at a
// continuous grade from the garage door sill to the road, the front walk runs from the porch
// steps through the fence gate to a sidewalk, and the road, curb, sidewalk, lamp post, leaves
// and a little Halloween yard decoration stand on the terrace. Pure geometry: no DOM.
import { ExtrudeGeometry, Mesh, Shape } from "three";
import type { BufferGeometry } from "three";
import { BACK_Z, GROUND_CENTER_X, GROUND_CENTER_Z, GROUND_RADIUS, GROUND_Y, WALL_THICKNESS } from "../constants.ts";
import { PartSet, box, capsule } from "../primitives.ts";
import type { Kit } from "../primitives.ts";
import { Decor, dBox, dCapsule, dCylinder, dSphere } from "./decor-kit.ts";
import { seededRandom } from "./art-math.ts";

const HALF_PI = Math.PI / 2;
/** The outer face of the house's street-side wall. */
const FACADE = BACK_Z - WALL_THICKNESS;

/** The lot ends here (the street edge of the lawn); the terrace starts here. */
export const STREET_SIDE_Z = -8.8;
/** Top of the terrace grass, of the sidewalk and of the road. */
export const TERRACE_Y = -0.66;
export const SIDEWALK_TOP = -0.55;
export const ROAD_TOP = -0.62;
/** How far the street side of the world is lifted compared with the old ground (far houses, trees, fog). */
export const TERRACE_LIFT = TERRACE_Y - GROUND_Y;
/** Road (center line z and width) and the curb line between sidewalk and road. */
export const ROAD_Z = -11.9;
export const ROAD_WIDTH = 3.2;
export const CURB_Z = ROAD_Z + ROAD_WIDTH / 2;
/** The driveway: x range, and the sill height of the garage door (the garage floor). */
export const DRIVEWAY = { x0: 11.75, x1: 15.35, sill: 0 } as const;
/** x of the front walk (the porch door) and of the fence gate that opens onto it. */
export const WALK_X = 9.8;
export const GATE = { x0: 9.2, x1: 10.4 } as const;
const ROAD_X0 = -22;
const ROAD_X1 = 44;
const SIDEWALK_X0 = -6;
const SIDEWALK_X1 = 28;

/** The y of the driveway's top surface at world z (continuous grade from the sill to the road edge). */
export function drivewayY(z: number): number {
  const t = (FACADE - Math.min(Math.max(z, CURB_Z), FACADE)) / (FACADE - CURB_Z);
  return DRIVEWAY.sill + t * (ROAD_TOP + 0.02 - DRIVEWAY.sill);
}

/** The terrace: the part of the ground disc on the street side of the lot, raised to TERRACE_Y. */
export function terraceGeometry(): BufferGeometry {
  const r = GROUND_RADIUS - 0.06;
  const shape = new Shape();
  const phi0 = Math.asin((STREET_SIDE_Z - GROUND_CENTER_Z) / r);
  const point = (phi: number): [number, number] => [GROUND_CENTER_X + r * Math.cos(phi), -(GROUND_CENTER_Z + r * Math.sin(phi))];
  const start = point(phi0);
  shape.moveTo(start[0], start[1]);
  const steps = 48;
  const end = -Math.PI - phi0;
  for (let i = 1; i <= steps; i++) {
    const p = point(phi0 + ((end - phi0) * i) / steps);
    shape.lineTo(p[0], p[1]);
  }
  shape.closePath();
  const g = new ExtrudeGeometry(shape, { depth: TERRACE_Y - GROUND_Y, bevelEnabled: false, curveSegments: 1 });
  // Shape y is -z; extrusion runs along +z: rotate so it runs up from the ground.
  g.rotateX(-HALF_PI);
  g.translate(0, GROUND_Y, 0);
  g.computeBoundingSphere();
  return g;
}

/** The terrace mesh (grass top and sides), one draw call. */
export function terraceMesh(kit: Kit): Mesh {
  const mesh = new Mesh(terraceGeometry(), kit.materials.get("lambert", "art-lawn"));
  mesh.name = "art:terrace";
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

const slabY = (top: number, thick: number): number => top - thick / 2;

/**
 * Road, dashes, curb, sidewalk with joints, the sloped driveway, and the grass embankments that
 * join the terrace to the old ground beside the lot. All flat parts: no outline, no shadow.
 */
export function streetParts(parts: PartSet): void {
  const flat = { shell: false } as const;
  const roadLen = ROAD_X1 - ROAD_X0;
  parts.add(box(roadLen, 0.2, ROAD_WIDTH), "scene-street", { at: [ROAD_X0 + roadLen / 2, slabY(ROAD_TOP, 0.2), ROAD_Z] }, flat);
  for (let x = ROAD_X0 + 1; x + 1.2 < ROAD_X1; x += 2.8) {
    parts.add(box(1.2, 0.01, 0.12), "scene-street-line", { at: [x + 0.6, ROAD_TOP + 0.005, ROAD_Z] }, flat);
  }
  // Curb (two pieces, open at the driveway) and sidewalk (two pieces, open at the driveway).
  const pieces: readonly (readonly [number, number])[] = [
    [SIDEWALK_X0, DRIVEWAY.x0],
    [DRIVEWAY.x1, SIDEWALK_X1],
  ];
  const walkDepth = CURB_Z - STREET_SIDE_Z; // negative
  const zMid = (CURB_Z + STREET_SIDE_Z) / 2;
  const depth = Math.abs(walkDepth);
  for (const [a, b] of pieces) {
    parts.add(box(b - a, 0.25, depth), "art-stone-light", { at: [(a + b) / 2, slabY(SIDEWALK_TOP, 0.25), zMid] }, { ...flat, shade: 0.86 });
    parts.add(box(b - a, 0.06, 0.16), "art-stone-light", { at: [(a + b) / 2, SIDEWALK_TOP + 0.01, CURB_Z + 0.08] }, { ...flat, shade: 1.05 });
    for (let x = a + 1.2; x < b - 0.2; x += 1.2) parts.add(box(0.03, 0.012, depth), "art-stone", { at: [x, SIDEWALK_TOP + 0.004, zMid] }, flat);
  }
  // The driveway: a slab tilted along the grade, from the door sill down to the road.
  const drop = DRIVEWAY.sill - (ROAD_TOP + 0.02);
  const run = FACADE - CURB_Z;
  const angle = Math.atan2(drop, run);
  const length = Math.hypot(run, drop) + 0.3;
  const thick = 0.45;
  const mid = { z: (FACADE + CURB_Z) / 2, y: (DRIVEWAY.sill + ROAD_TOP + 0.02) / 2 };
  const cx = (DRIVEWAY.x0 + DRIVEWAY.x1) / 2;
  // The slab's up direction is (0, cos, -sin) after the tilt; its center lies half a thickness under the surface.
  parts.add(box(DRIVEWAY.x1 - DRIVEWAY.x0, thick, length), "art-stone-light", { at: [cx, mid.y - (thick / 2) * Math.cos(angle), mid.z + (thick / 2) * Math.sin(angle)], rot: [-angle, 0, 0] }, { ...flat, shade: 0.95 });
  // Expansion joints across the driveway.
  for (let z = FACADE - 1.1; z > CURB_Z + 0.3; z -= 1.1) {
    parts.add(box(DRIVEWAY.x1 - DRIVEWAY.x0, 0.012, 0.035), "art-stone", { at: [cx, drivewayY(z) + 0.012, z], rot: [-angle, 0, 0] }, flat);
  }
  // Grass embankments joining the terrace edge to the ground beside the lot (left and right of it).
  const slopeTop = TERRACE_Y;
  const dz = FACADE - STREET_SIDE_Z; // from the terrace edge back to the house's street-side wall line
  const dy = slopeTop - GROUND_Y;
  const a = Math.atan2(dy, dz);
  const len = Math.hypot(dz, dy) + 0.5;
  const th = 0.9;
  const topMid = { z: (STREET_SIDE_Z + FACADE) / 2, y: (slopeTop + GROUND_Y) / 2 };
  const nrm = { y: Math.cos(a), z: Math.sin(a) };
  for (const [x0, x1] of [[-22.9, -0.6], [22.4, 44.9]] as const) {
    parts.add(box(x1 - x0, th, len), "art-lawn", { at: [(x0 + x1) / 2, topMid.y - (th / 2) * nrm.y, topMid.z - (th / 2) * nrm.z], rot: [a, 0, 0] }, flat);
  }
}

/** Fallen leaves along the sidewalk and street edge, one small flat leaf each (instanced look, merged). */
export function leaves(parts: PartSet): void {
  const rand = seededRandom(515);
  const tokens = ["art-pumpkin", "art-pumpkin-dark", "art-stem"] as const;
  for (let i = 0; i < 40; i++) {
    const x = SIDEWALK_X0 + 0.3 + rand() * (SIDEWALK_X1 - SIDEWALK_X0 - 0.6);
    if (x > DRIVEWAY.x0 - 0.1 && x < DRIVEWAY.x1 + 0.1) continue;
    const z = CURB_Z + 0.2 + rand() * (STREET_SIDE_Z - CURB_Z - 0.4);
    const s = 0.05 + rand() * 0.05;
    parts.add(box(s * 2.4, 0.012, s * 1.6), tokens[i % tokens.length] ?? "art-pumpkin", { at: [x, SIDEWALK_TOP + 0.01, z], rot: [0, rand() * 6.28, 0] }, { slot: "decor", shell: false });
  }
}

/** A friendly street lamp: a post, a rounded cap and a warm glass that goes dark with the house lights. */
export function lampPost(parts: PartSet, x: number, z: number): void {
  const d = new Decor(parts, SIDEWALK_TOP);
  d.obj(dCylinder(0.12, 0.15, 0.12, 8), "scene-metal-dark", { at: [x, SIDEWALK_TOP + 0.06, z] });
  d.obj(dCapsule(0.05, 2.1), "scene-metal-dark", { at: [x, SIDEWALK_TOP + 1.2, z] });
  parts.add(capsule(0.16, 0.14), "candle-amber", { at: [x, SIDEWALK_TOP + 2.45, z] }, { slot: "warm", shell: false });
  d.obj(dCylinder(0.1, 0.22, 0.1, 8), "scene-metal-dark", { at: [x, SIDEWALK_TOP + 2.66, z] });
  d.flat(dSphere(0.07), "scene-metal-dark", { at: [x, SIDEWALK_TOP + 2.74, z] });
}

/** Two small friendly tombstones and a scarecrow on the lawn, away from the walk and the driveway. */
export function yardCharacters(parts: PartSet, lawnY: number): void {
  const d = new Decor(parts, lawnY);
  // Tombstones: rounded slabs with a round top and a little green mound.
  for (const [x, z, s, turn] of [[2.3, -7.6, 1, 0.15], [3.15, -7.95, 0.8, -0.2], [19.4, -7.7, 0.9, 0.1]] as const) {
    d.obj(dBox(0.5 * s, 0.55 * s, 0.14, 0.05), "art-stone-light", { at: [x, lawnY + 0.275 * s, z], rot: [0, turn, 0] });
    d.obj(dCylinder(0.25 * s, 0.25 * s, 0.14, 10), "art-stone-light", { at: [x, lawnY + 0.55 * s, z], rot: [HALF_PI, turn, 0] });
    d.flat(dBox(0.22 * s, 0.05, 0.03), "art-stone", { at: [x, lawnY + 0.5 * s, z - 0.08], rot: [0, turn, 0] });
    d.flat(dSphere(0.2 * s), "art-grass-light", { at: [x, lawnY + 0.02, z - 0.35], scale: [1.4, 0.3, 1] });
  }
  // The scarecrow: a post, a crossbar with sleeves, a round sack head with a friendly face and a hat.
  const x = 20.9;
  const z = -7.4;
  d.obj(dCapsule(0.045, 1.5), "scene-wood-dark", { at: [x, lawnY + 0.8, z] });
  d.obj(dCapsule(0.04, 1.1), "scene-wood-dark", { at: [x, lawnY + 1.1, z], rot: [0, 0, HALF_PI] });
  d.obj(dBox(0.5, 0.55, 0.28, 0.08), "scene-fabric-3", { at: [x, lawnY + 0.95, z] });
  d.obj(dSphere(0.22), "scene-linen", { at: [x, lawnY + 1.5, z] });
  d.flat(dSphere(0.03), "scene-outline", { at: [x - 0.08, lawnY + 1.54, z - 0.2] });
  d.flat(dSphere(0.03), "scene-outline", { at: [x + 0.08, lawnY + 1.54, z - 0.2] });
  d.flat(dBox(0.12, 0.025, 0.02), "scene-outline", { at: [x, lawnY + 1.44, z - 0.21] });
  d.obj(dCylinder(0.3, 0.3, 0.04, 10), "scene-wood", { at: [x, lawnY + 1.66, z] });
  d.obj(dCylinder(0.15, 0.17, 0.2, 10), "scene-wood", { at: [x, lawnY + 1.77, z] });
  d.flat(dCylinder(0.17, 0.17, 0.05, 10), "ghost-purple", { at: [x, lawnY + 1.7, z] });
  for (const side of [-1, 1]) d.flat(dSphere(0.09), "scene-linen", { at: [x + side * 0.6, lawnY + 1.1, z], scale: [1.1, 0.8, 0.8] });
}
