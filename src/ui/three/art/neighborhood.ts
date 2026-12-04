// The Neighborhood (art-pass Requirement 6.1, 6.2): neighbor houses with a pitched roof, a
// chimney, a door with a porch light and lit windows, merged into one body mesh and one window
// mesh (the far-window material, so a power outage still darkens them), plus two rings of low-poly
// hills that fade into the distance fog. Replaces the showtime far-house builder and keeps its
// names: the group `far-houses`, the meshes `far-houses:body` and `far-houses:windows`.
import { Group, Mesh } from "three";
import { FAR_HOUSE_COUNT, FAR_HOUSE_DEPTH, FAR_HOUSE_FIRST_X, FAR_HOUSE_HEIGHT, FAR_HOUSE_SPACING, FAR_HOUSE_WIDTH, FAR_HOUSE_Z, GROUND_CENTER_X, GROUND_CENTER_Z, GROUND_Y } from "../constants.ts";
import { PartSet, box, cylinder } from "../primitives.ts";
import type { Kit } from "../primitives.ts";
import { seededRandom } from "./art-math.ts";
import { TERRACE_LIFT } from "./street.ts";

const FAR_HOUSE_SCALES = [1, 1.18, 0.9, 1.08, 0.95, 1.2, 0.88, 1.05, 1.12] as const;
const SIDINGS = ["art-neighbor-1", "art-neighbor-2", "art-neighbor-3"] as const;
const QUARTER = Math.PI / 4;
const sphere = (r: number) => ({ kind: "sphere", r, segments: 6, rings: 4 }) as const;

/** One neighbor house at (x, z) facing +z (dir 1) or -z (dir -1), with its door and windows on that side. */
function neighborHouse(p: PartSet, x: number, z: number, s: number, i: number, dir: 1 | -1 = 1): void {
  const w = FAR_HOUSE_WIDTH * s;
  const h = FAR_HOUSE_HEIGHT * s;
  const d = FAR_HOUSE_DEPTH * s;
  const y = GROUND_Y;
  const front = z + (dir * d) / 2;
  const siding = SIDINGS[i % SIDINGS.length] ?? "art-neighbor-1";
  p.add(box(w, h, d, 0.12), siding, { at: [x, y + h / 2, z] });
  // A 45 degree gable: the gable fill is a square turned on its corner, the roof two slabs.
  const g = w / Math.SQRT2;
  p.add(box(g, g, d - 0.02), siding, { at: [x, y + h, z], rot: [0, 0, QUARTER] }, { shade: 0.92 });
  const slab = (w / 2 + 0.3) * Math.SQRT2;
  for (const side of [-1, 1]) {
    p.add(box(slab, 0.2, d + 0.5), "scene-far-roof", { at: [x + side * (w / 4 + 0.08), y + h + w / 4 + 0.12, z], rot: [0, 0, -side * QUARTER] });
  }
  p.add(box(0.45 * s, 1.0 * s, 0.45 * s), "scene-brick", { at: [x + w * 0.24 * (i % 2 === 0 ? 1 : -1), y + h + w * 0.32, z - dir * d * 0.15] });
  // Door, porch light, two windows and a round attic window, all facing the street.
  p.add(box(0.6 * s, 1.1 * s, 0.06), "scene-wood-dark", { at: [x, y + 0.55 * s, front + dir * 0.02] }, { shell: false });
  p.add(box(0.8 * s, 0.1, 0.5), "art-porch", { at: [x, y + 0.05, front + dir * 0.25] });
  p.add(box(0.14, 0.18, 0.06), "candle-amber", { at: [x + 0.48 * s, y + 1.0 * s, front + dir * 0.04] }, { slot: "farWindow" });
  for (const side of [-1, 1]) {
    const wx = x + side * w * 0.27;
    const wy = y + h * 0.62;
    p.add(box(0.6 * s, 0.62 * s, 0.04), "candle-amber", { at: [wx, wy, front + dir * 0.02] }, { slot: "farWindow" });
    p.add(box(0.72 * s, 0.08, 0.08), "art-siding-trim", { at: [wx, wy - 0.35 * s, front + dir * 0.05] }, { shell: false, shade: 0.6 });
    p.add(box(0.05, 0.62 * s, 0.05), "art-siding-trim", { at: [wx, wy, front + dir * 0.05] }, { shell: false, shade: 0.6 });
  }
  if (i % 3 !== 1) p.add(cylinder(0.24 * s, 0.24 * s, 0.04, 10), "candle-amber", { at: [x, y + h + w * 0.2, front + dir * 0.02], rot: [Math.PI / 2, 0, 0] }, { slot: "farWindow" });
  // A little pumpkin on some front steps.
  if (i % 2 === 0) p.add(sphere(0.18), "art-pumpkin", { at: [x - 0.55 * s, y + 0.15, front + dir * 0.35], scale: [1.2, 0.85, 1.2] });
}

/** Where the back row of neighbor houses stands: behind the plot, facing it, seen from the street in the Hero_View. */
export const BACK_HOUSE_Z = 34;

/**
 * The neighbors (Requirement 6.1), in two groups so the Hero_View can look past the near row:
 * `far-houses` is the row across the street, which the Hero_View hides because from the street it
 * would stand in front of the lawn; `art:neighbors` holds the houses beside the plot and a row
 * behind it that faces the plot, which the room cameras never see (frustum culled).
 */
export function neighborhood(kit: Kit): Group {
  const row = new PartSet();
  for (let i = 0; i < FAR_HOUSE_COUNT; i++) {
    neighborHouse(row, FAR_HOUSE_FIRST_X + i * FAR_HOUSE_SPACING, FAR_HOUSE_Z, FAR_HOUSE_SCALES[i % FAR_HOUSE_SCALES.length] ?? 1, i);
  }
  const front = row.build(kit, "far-houses", { castShadow: false, receiveShadow: true });
  // The street side stands on the raised terrace (art/street.ts), so the row across the street is lifted with it.
  front.position.y = TERRACE_LIFT;
  // They are far, fogged and mostly out of frame: the row across the street keeps no outline shell (one draw call and about 2,000 triangles fewer).
  const rowOutline = front.getObjectByName("far-houses:outline");
  if (rowOutline instanceof Mesh) {
    front.remove(rowOutline);
    rowOutline.geometry.dispose();
  }
  const rowWindows = front.getObjectByName("far-houses:farWindow");
  if (rowWindows) rowWindows.name = "far-houses:windows";
  const others = new PartSet();
  neighborHouse(others, -10.5, -3.5, 1.05, 4);
  neighborHouse(others, 32.5, -4.5, 1.1, 7);
  for (let i = 0; i < FAR_HOUSE_COUNT - 1; i++) {
    neighborHouse(others, FAR_HOUSE_FIRST_X + 3 + i * (FAR_HOUSE_SPACING + 0.7), BACK_HOUSE_Z + (i % 3) * 3, FAR_HOUSE_SCALES[(i + 4) % FAR_HOUSE_SCALES.length] ?? 1, i + 1, -1);
  }
  const beside = others.build(kit, "art:neighbors", { castShadow: false, receiveShadow: true });
  const sideWindows = beside.getObjectByName("art:neighbors:farWindow");
  if (sideWindows) sideWindows.name = "art:neighbors:windows";
  const group = new Group();
  group.name = "neighborhood";
  group.add(front, beside);
  return group;
}
/** Two rings of low rounded hills around the plot, near and far (Requirement 6.2). One mesh, no shadow. */
export function hills(kit: Kit): Group {
  const parts = new PartSet();
  const rand = seededRandom(4242);
  const ring = (radius: number, count: number, rMin: number, rMax: number, token: string, flat: number): void => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand() * 0.2;
      const r = rMin + rand() * (rMax - rMin);
      const x = GROUND_CENTER_X + Math.cos(a) * (radius + rand() * 4);
      const z = GROUND_CENTER_Z + Math.sin(a) * (radius + rand() * 4);
      parts.add({ kind: "sphere", r, segments: 8, rings: 5 }, token, { at: [x, GROUND_Y - r * 0.12, z], scale: [1.4, flat + rand() * 0.1, 1] }, { slot: "decor", shell: false, shade: 0.9 + rand() * 0.2 });
    }
  };
  ring(43, 14, 8, 12, "art-hill-near", 0.3);
  ring(60, 16, 13, 19, "art-hill-far", 0.34);
  return parts.build(kit, "art:hills", { castShadow: false, receiveShadow: false });
}
