// Floor footprints of the showtime Props (for the Baked_AO contact shadows, art-pass Requirement
// 3.2) and the zones that Clutter keeps clear (Requirement 1.5). Pure: no DOM, no three. The
// numbers follow the Prop builders of ../scene-graph.ts.
import type { StageRoomId } from "../../../data/loaders/room-map.loader.ts";
import { roomBox } from "../../../sim/house-layout.ts";
import type { PropId } from "../../../sim/room-props.ts";
import type { Rect } from "./ao.ts";

const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x0, z0, x1, z1 });
const around = (x: number, z: number, r: number): Rect => rect(x - r, z - r, x + r, z + r);

/** Floor rectangles of each Prop that stands on the floor (wall-mounted Props have none). */
export const PROP_FOOTPRINTS: Readonly<Record<PropId, readonly Rect[]>> = {
  stove: [rect(4.78, -4.98, 5.72, -4.28)],
  fridge: [rect(7.48, -4.98, 8.32, -4.26)],
  table: [rect(5.72, -3.03, 7.08, -2.17)],
  car: [rect(12.25, -3.55, 15.15, -2.05)],
  generator: [rect(11.35, -4.68, 12.15, -4.12)],
  "tool-wall": [],
  sofa: [rect(0.4, -4.92, 2.6, -4.02)],
  tv: [rect(3.0, -4.93, 4.2, -4.47)],
  window: [],
  door: [],
  "coat-hooks": [],
  stairs: [rect(0.25, -3.65, 1.25, -0.65)],
  shelves: [rect(2.57, -4.96, 4.23, -4.54)],
  "water-heater": [around(7.4, -4.45, 0.42)],
  bed: [rect(0.4, -5.0, 1.9, -2.8)],
  lamp: [rect(2.05, -4.93, 2.55, -4.47)],
  tub: [rect(5.45, -4.9, 7.35, -4.0)],
  fence: [],
  trees: [around(17.4, -3.5, 0.55), around(18.9, -4.2, 0.5), around(20.2, -3.0, 0.52)],
  moon: [],
};

/** Half width of the family's clear zone around its stage mark, and its depth range from the open front. */
export const FAMILY_CLEAR_HALF_WIDTH = 1.15;
export const FAMILY_CLEAR_BACK = 2.2;

/**
 * The zone around the family's stage mark that Clutter keeps clear, so no decoration hides a
 * Family_Avatar or Wick (Requirement 1.5): centered left to right, from the open front back.
 */
export function familyClearZone(room: StageRoomId): Rect {
  const b = roomBox(room);
  const cx = (b.min.x + b.max.x) / 2;
  const front = Math.min(b.max.z, 0);
  return rect(cx - FAMILY_CLEAR_HALF_WIDTH, front - FAMILY_CLEAR_BACK, cx + FAMILY_CLEAR_HALF_WIDTH, front + 0.2);
}

/** True when two rectangles overlap (touching edges do not count). */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
}
