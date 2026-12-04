// The art-pass decor writer: adds rounded low-poly parts in the `decor` slot of a room's
// structure PartSet (one vertex-colored mesh per room, no shadow pass), and records the floor
// footprint of each Clutter item so tests can check the family's clear zone (Requirement 1.5).
// Shared shape helpers with reduced segments keep the triangle budget (Requirement 12.1).
import type { Rect } from "./ao.ts";
import { FLOOR_PATTERN_THICKNESS, DECOR_CAPSULE_SEGMENTS, DECOR_CYLINDER_SEGMENTS, DECOR_SPHERE_RINGS, DECOR_SPHERE_SEGMENTS } from "./art-constants.ts";
import type { TokenName } from "../palette.ts";
import { placementMatrix, shapeGeometry } from "../primitives.ts";
import type { PartSet, Placement, Shape, Slot } from "../primitives.ts";

/** Low-poly sphere (optionally a top cap, as a fraction of a half turn). */
export const dSphere = (r: number, cap?: number): Shape => ({ kind: "sphere", r, cap, segments: DECOR_SPHERE_SEGMENTS, rings: DECOR_SPHERE_RINGS });
export const dCylinder = (rTop: number, rBottom: number, h: number, segments = DECOR_CYLINDER_SEGMENTS): Shape => ({ kind: "cylinder", rTop, rBottom, h, segments });
export const dCapsule = (r: number, len: number): Shape => ({ kind: "capsule", r, len, segments: DECOR_CAPSULE_SEGMENTS });
/**
 * Box for decor. A rounded box costs nine times the triangles of a plain one, so soft bevels are
 * kept only where they read: a bevel of at least 0.03 on a box at least 0.12 thick on every side.
 */
export const dBox = (w: number, h: number, d: number, bevel = 0): Shape => ({ kind: "box", w, h, d, bevel: bevel >= 0.03 && Math.min(w, h, d) >= 0.12 ? bevel : 0 });

export interface DecorOptions {
  /** Outline shell (default true for objects, false for flat patterns). */
  readonly shell?: boolean;
  readonly shade?: number;
  /** Material slot (default `decor`). */
  readonly slot?: Slot;
}

/** The lowest world y of a placed shape (rotation and scale included). */
export function lowestY(shape: Shape, place: Placement): number {
  const g = shapeGeometry(shape);
  g.applyMatrix4(placementMatrix(place));
  g.computeBoundingBox();
  const y = g.boundingBox?.min.y ?? 0;
  g.dispose();
  return y;
}

/** Half size of a shape on the floor plane (rotation ignored: the largest extent is used when rotated). */
function halfExtent(shape: Shape, place: Placement): { hx: number; hz: number } {
  const [sx, , sz] = place.scale ?? [1, 1, 1];
  const rotated = place.rot !== undefined && place.rot.some((a) => Math.abs(a) > 1e-6);
  let hx: number;
  let hz: number;
  switch (shape.kind) {
    case "box":
      hx = shape.w / 2;
      hz = shape.d / 2;
      if (rotated) hx = hz = Math.max(shape.w, shape.h, shape.d) / 2;
      break;
    case "cylinder":
      hx = hz = Math.max(shape.rTop, shape.rBottom);
      if (rotated) hx = hz = Math.max(hx, shape.h / 2);
      break;
    case "sphere":
      hx = hz = shape.r;
      break;
    case "capsule":
      hx = hz = rotated ? shape.r + shape.len / 2 : shape.r;
      break;
  }
  return { hx: hx * Math.abs(sx), hz: hz * Math.abs(sz) };
}

export class Decor {
  readonly parts: PartSet;
  /** Floor footprints of the Clutter items placed so far. */
  readonly items: Rect[] = [];
  private readonly floorY: number;

  constructor(parts: PartSet, floorY: number) {
    this.parts = parts;
    this.floorY = floorY;
  }

  /** A Clutter object: outlined, and its footprint recorded when it stands near the floor. */
  obj(shape: Shape, token: TokenName, place: Placement, options: DecorOptions = {}): this {
    // An object that stands on the floor rests on top of the floor pattern instead of sinking into it.
    const rawAt = place.at ?? [0, 0, 0];
    const bottom = lowestY(shape, place);
    const lift = bottom > this.floorY - 0.05 && bottom < this.floorY + FLOOR_PATTERN_THICKNESS ? this.floorY + FLOOR_PATTERN_THICKNESS - bottom : 0;
    const at: readonly [number, number, number] = [rawAt[0], rawAt[1] + lift, rawAt[2]];
    this.parts.add(shape, token, { ...place, at }, { slot: options.slot ?? "decor", shell: options.shell ?? true, shade: options.shade });
    if (at[1] < this.floorY + 1.1) {
      const { hx, hz } = halfExtent(shape, place);
      this.items.push({ x0: at[0] - hx, z0: at[2] - hz, x1: at[0] + hx, z1: at[2] + hz });
    }
    return this;
  }

  /** A flat surface detail (floor pattern, wallpaper, wall item): no outline, no footprint. */
  flat(shape: Shape, token: TokenName, place: Placement, options: DecorOptions = {}): this {
    this.parts.add(shape, token, place, { slot: options.slot ?? "decor", shell: options.shell ?? false, shade: options.shade });
    return this;
  }

  /** An axis-aligned flat box between two corners. */
  span(token: TokenName, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, options: DecorOptions = {}): this {
    return this.flat(dBox(x1 - x0, y1 - y0, z1 - z0), token, { at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] }, options);
  }
}
