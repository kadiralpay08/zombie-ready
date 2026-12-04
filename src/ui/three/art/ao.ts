// Baked ambient occlusion for the art pass (Requirements 3.1 to 3.3). Pure: no DOM, no three.
// aoFactor() gives the brightness factor of a vertex at a point in a Stage_Room: darker near the
// floor, the back and side walls, the corners and the ceiling, and on the floor under and around
// each Prop footprint. A term is skipped for a point that lies on that surface, so a wall is not
// darkened as a whole. The factor never brightens a color and stays in [AO_MIN, 1].
import type { RoomBox, Vec3 } from "../../../sim/house-layout.ts";

/** A floor rectangle in world x and z (x0 < x1, z0 < z1). */
export interface Rect {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}

export interface AoOptions {
  /** The room has walls (false for the yard, which only gets floor and footprint terms). */
  readonly walls?: boolean;
}

export const AO_MIN = 0.55;
/** A point closer than this to a surface counts as lying on it. */
const ON_SURFACE = 0.025;
/** Height above the floor below which the footprint contact shadow applies. */
const CONTACT_HEIGHT = 0.06;

const FLOOR = { strength: 0.2, reach: 0.35 };
const BACK = { strength: 0.18, reach: 0.45 };
const SIDE = { strength: 0.16, reach: 0.45 };
const CORNER = { strength: 0.14, reach: 0.6 };
const CEILING = { strength: 0.12, reach: 0.3 };
const CONTACT = { strength: 0.34, reach: 0.22 };

const fall = (d: number, reach: number): number => Math.exp(-d / reach);
/** Falloff of a distance to a surface, or 0 when the point lies on (or behind) that surface. */
const term = (d: number, t: { strength: number; reach: number }): number => (d > ON_SURFACE ? t.strength * fall(d, t.reach) : 0);

/** Distance from a point to a rectangle on the floor (0 inside). */
export function rectDistance(x: number, z: number, r: Rect): number {
  const dx = Math.max(r.x0 - x, 0, x - r.x1);
  const dz = Math.max(r.z0 - z, 0, z - r.z1);
  return Math.hypot(dx, dz);
}

/** The brightness factor of a vertex at `p` in `room`, in [AO_MIN, 1]. */
export function aoFactor(p: Vec3, room: RoomBox, footprints: readonly Rect[] = [], options: AoOptions = {}): number {
  if (![p.x, p.y, p.z].every(Number.isFinite)) return 1;
  const walls = options.walls !== false;
  const fy = p.y - room.min.y;
  let occ = 0;
  if (walls) {
    const dBack = p.z - room.min.z;
    const dSide = Math.min(p.x - room.min.x, room.max.x - p.x);
    const dTop = room.max.y - p.y;
    occ += term(fy, FLOOR) + term(dBack, BACK) + term(dSide, SIDE) + term(dTop, CEILING);
    // Where two surfaces meet, the occlusion adds up a little more (soft corner shading).
    const wb = dBack >= 0 ? fall(dBack, CORNER.reach) : 0;
    const ws = dSide >= 0 ? fall(dSide, CORNER.reach) : 0;
    const wf = fy >= 0 ? fall(fy, CORNER.reach) : 0;
    occ += CORNER.strength * Math.max(wb * ws, wb * wf, ws * wf);
  } else {
    occ += term(fy, FLOOR) * 0.5;
  }
  if (fy >= -ON_SURFACE && fy < CONTACT_HEIGHT) {
    let contact = 0;
    for (const r of footprints) contact = Math.max(contact, CONTACT.strength * fall(rectDistance(p.x, p.z, r), CONTACT.reach));
    occ += contact;
  }
  return Math.min(1, Math.max(AO_MIN, 1 - occ));
}
