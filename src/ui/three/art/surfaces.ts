// Art-pass wall and floor details (Requirement 2): floor patterns (planks, checker tiles, small
// tiles, concrete slabs, stone flags), banded wallpaper stripes, picture frames and curtains.
// Everything is a flat `decor` part of the room's Decor_Set; the bands give the Baked_AO enough
// vertices to shade the floor edges, the corners and the ceiling line.
import type { RoomBox } from "../../../sim/house-layout.ts";
import { BACK_Z, WALL_THICKNESS } from "../constants.ts";
import type { TokenName } from "../palette.ts";
import { FLOOR_PATTERN_THICKNESS } from "./art-constants.ts";
import { seededRandom } from "./art-math.ts";
import { Decor, dBox, dCapsule, dCylinder, dSphere } from "./decor-kit.ts";

const HALF_W = WALL_THICKNESS / 2;
const PATTERN_THICKNESS = FLOOR_PATTERN_THICKNESS;
const WALLPAPER_THICKNESS = 0.012;

/** The inside floor rectangle of a room: between the wall faces, from the back wall to the open front. */
export function insideFloor(b: RoomBox): { x0: number; x1: number; z0: number; z1: number } {
  return { x0: b.min.x + HALF_W, x1: b.max.x - HALF_W, z0: BACK_Z, z1: 0 };
}

/** Wooden planks running along x (or z), in staggered segments with seeded shade steps. */
export function planks(d: Decor, b: RoomBox, token: TokenName, along: "x" | "z", width: number, segment: number, seed: number): void {
  const f = insideFloor(b);
  const y = b.min.y + PATTERN_THICKNESS / 2;
  const rand = seededRandom(seed);
  const [a0, a1, c0, c1] = along === "x" ? [f.x0, f.x1, f.z0, f.z1] : [f.z0, f.z1, f.x0, f.x1];
  let row = 0;
  for (let c = c0; c < c1 - 1e-6; c += width, row++) {
    const cw = Math.min(width, c1 - c) - 0.012;
    let a = a0 - (row % 3) * (segment / 3);
    while (a < a1 - 1e-6) {
      const s0 = Math.max(a, a0);
      const s1 = Math.min(a + segment, a1);
      if (s1 - s0 > 0.02) {
        const shade = 0.94 + rand() * 0.14;
        const len = s1 - s0 - 0.012;
        const mid = (s0 + s1) / 2;
        const cm = c + cw / 2;
        if (along === "x") d.flat(dBox(len, PATTERN_THICKNESS, cw), token, { at: [mid, y, cm] }, { shade });
        else d.flat(dBox(cw, PATTERN_THICKNESS, len), token, { at: [cm, y, mid] }, { shade });
      }
      a += segment;
    }
  }
}

/** Square tiles in a checker of two shades, with thin grout lines of the floor color between. */
export function tiles(d: Decor, b: RoomBox, token: TokenName, size: number, light: number, dark: number, grout = 0.02): void {
  const f = insideFloor(b);
  const y = b.min.y + PATTERN_THICKNESS / 2;
  let i = 0;
  for (let x = f.x0; x < f.x1 - 1e-6; x += size, i++) {
    let j = 0;
    for (let z = f.z0; z < f.z1 - 1e-6; z += size, j++) {
      const w = Math.min(size, f.x1 - x) - grout;
      const dd = Math.min(size, f.z1 - z) - grout;
      if (w <= 0.02 || dd <= 0.02) continue;
      d.flat(dBox(w, PATTERN_THICKNESS, dd), token, { at: [x + w / 2 + grout / 2, y, z + dd / 2 + grout / 2] }, { shade: (i + j) % 2 === 0 ? light : dark });
    }
  }
}

/** Irregular stone flags: rows of rounded slabs of seeded length and shade. */
export function flags(d: Decor, b: RoomBox, token: TokenName, seed: number): void {
  const f = insideFloor(b);
  const y = b.min.y + PATTERN_THICKNESS / 2;
  const rand = seededRandom(seed);
  const rowDepth = 0.72;
  for (let z = f.z0; z < f.z1 - 1e-6; z += rowDepth) {
    const dd = Math.min(rowDepth, f.z1 - z) - 0.05;
    let x = f.x0 - rand() * 0.4;
    while (x < f.x1 - 1e-6) {
      const len = 0.6 + rand() * 0.5;
      const s0 = Math.max(x, f.x0);
      const s1 = Math.min(x + len, f.x1);
      if (s1 - s0 > 0.1 && dd > 0.05) d.flat(dBox(s1 - s0 - 0.05, PATTERN_THICKNESS, dd, 0.012), token, { at: [(s0 + s1) / 2, y, z + dd / 2 + 0.025] }, { shade: 0.88 + rand() * 0.24 });
      x += len;
    }
  }
}

export interface WallpaperOptions {
  /** Width of one stripe. */
  readonly stripe: number;
  readonly shades: readonly [number, number];
  /** A lower band of a different look (wainscot or tiles), up to this height above the floor. */
  readonly dado?: { readonly height: number; readonly token: TokenName; readonly shade: number; readonly tile?: number };
}

/** Vertical stripes over the back wall in three height bands (floor, middle, ceiling) for the Baked_AO. */
export function wallpaper(d: Decor, b: RoomBox, token: TokenName, o: WallpaperOptions): void {
  const x0 = b.min.x + HALF_W;
  const x1 = b.max.x - HALF_W;
  const z = BACK_Z + WALLPAPER_THICKNESS / 2 + 0.002;
  const bottom = b.min.y + (o.dado?.height ?? 0);
  const bands = [bottom, Math.min(bottom + 0.5, b.max.y - 0.6), b.max.y - 0.5, b.max.y];
  let k = 0;
  for (let x = x0; x < x1 - 1e-6; x += o.stripe, k++) {
    const w = Math.min(o.stripe, x1 - x);
    for (let i = 0; i < bands.length - 1; i++) {
      const y0 = bands[i] ?? 0;
      const y1 = bands[i + 1] ?? 0;
      if (y1 - y0 < 0.02) continue;
      d.flat(dBox(w, y1 - y0, WALLPAPER_THICKNESS), token, { at: [x + w / 2, (y0 + y1) / 2, z] }, { shade: o.shades[k % 2] });
    }
  }
  const dado = o.dado;
  if (!dado) return;
  const top = b.min.y + dado.height;
  if (dado.tile) {
    let i = 0;
    for (let x = x0; x < x1 - 1e-6; x += dado.tile, i++) {
      let j = 0;
      for (let y = b.min.y; y < top - 1e-6; y += dado.tile, j++) {
        const w = Math.min(dado.tile, x1 - x) - 0.015;
        const hgt = Math.min(dado.tile, top - y) - 0.015;
        if (w > 0.02 && hgt > 0.02) d.flat(dBox(w, hgt, WALLPAPER_THICKNESS), dado.token, { at: [x + w / 2, y + hgt / 2, z] }, { shade: dado.shade * ((i + j) % 2 === 0 ? 1.06 : 0.96) });
      }
    }
  } else {
    // Wainscot boards: vertical boards in two bands, with a cap rail.
    for (let x = x0; x < x1 - 1e-6; x += 0.22) {
      const w = Math.min(0.22, x1 - x) - 0.015;
      d.flat(dBox(w, 0.5, WALLPAPER_THICKNESS), dado.token, { at: [x + w / 2, b.min.y + 0.25, z] }, { shade: dado.shade });
      d.flat(dBox(w, dado.height - 0.5, WALLPAPER_THICKNESS), dado.token, { at: [x + w / 2, b.min.y + 0.5 + (dado.height - 0.5) / 2, z] }, { shade: dado.shade });
    }
  }
  d.flat(dBox(x1 - x0, 0.06, 0.05, 0.01), dado.token, { at: [(x0 + x1) / 2, top, BACK_Z + 0.03] }, { shade: dado.shade * 0.82 });
}

/** Stripes on the inside face of an outside left wall (x = b.min.x + HALF_W), same bands. */
export function leftWallpaper(d: Decor, b: RoomBox, token: TokenName, stripe: number, shades: readonly [number, number]): void {
  const x = b.min.x + HALF_W + WALLPAPER_THICKNESS / 2 + 0.002;
  const bands = [b.min.y, b.min.y + 0.5, b.max.y - 0.5, b.max.y];
  let k = 0;
  for (let z = BACK_Z; z < -1e-6; z += stripe, k++) {
    const w = Math.min(stripe, -z);
    for (let i = 0; i < bands.length - 1; i++) {
      const y0 = bands[i] ?? 0;
      const y1 = bands[i + 1] ?? 0;
      d.flat(dBox(WALLPAPER_THICKNESS, y1 - y0, w), token, { at: [x, (y0 + y1) / 2, z + w / 2] }, { shade: shades[k % 2] });
    }
  }
}

/**
 * A picture frame on the back wall: a rounded frame, a paper mat and a simple painted scene of a
 * moon over a hill (original art, no image, no logo).
 */
export function pictureFrame(d: Decor, cx: number, cy: number, w: number, h: number, frame: TokenName, sky: TokenName, hill: TokenName): void {
  const z = BACK_Z + 0.03;
  d.flat(dBox(w, h, 0.05, 0.02), frame, { at: [cx, cy, z] }, { shell: true });
  d.flat(dBox(w - 0.09, h - 0.09, 0.02), "art-paper", { at: [cx, cy, z + 0.022] });
  d.flat(dBox(w - 0.16, h - 0.16, 0.02), sky, { at: [cx, cy, z + 0.03] });
  const r = Math.min(w, h) * 0.32;
  d.flat(dSphere(r, 0.5), hill, { at: [cx - (w - 0.16) * 0.12, cy - (h - 0.16) / 2, z + 0.035], scale: [1.6, 1, 0.12] });
  d.flat(dCylinder(r * 0.32, r * 0.32, 0.02, 10), "scene-moon", { at: [cx + (w - 0.16) * 0.22, cy + (h - 0.16) * 0.22, z + 0.042], rot: [Math.PI / 2, 0, 0] });
}

/** Two soft curtains and a rod around a back-wall window. */
export function curtains(d: Decor, cx: number, cy: number, w: number, h: number, token: TokenName, long: boolean): void {
  const z = BACK_Z + 0.11;
  d.flat(dCapsule(0.025, w + 0.5), "scene-wood-dark", { at: [cx, cy + h / 2 + 0.14, z], rot: [0, 0, Math.PI / 2] });
  const len = long ? h + 0.25 : h * 0.55;
  for (const side of [-1, 1]) {
    const x = cx + side * (w / 2 + 0.1);
    d.flat(dCapsule(0.085, len), token, { at: [x, cy + h / 2 + 0.1 - len / 2 - 0.085, z], scale: [1, 1, 0.6] }, { shell: true });
    d.flat(dSphere(0.06), token, { at: [x - side * 0.02, cy + h / 2 + 0.06 - len * 0.55, z + 0.05] });
  }
  // A scalloped valance: three soft bumps across the top.
  for (let i = -1; i <= 1; i++) d.flat(dSphere(w * 0.2), token, { at: [cx + i * w * 0.34, cy + h / 2 + 0.06, z - 0.02], scale: [1, 0.5, 0.35] });
}

/** A window sill under a back-wall window. */
export function sill(d: Decor, cx: number, y: number, w: number, token: TokenName): void {
  d.flat(dBox(w + 0.24, 0.05, 0.18, 0.015), token, { at: [cx, y, BACK_Z + 0.09] }, { shell: true });
}
