// Soft shapes for the art pass (Requirements 3.4, 6.4, 6.5): flat cylinder caps built in code with
// rings of per-vertex alpha, so fog, halos, Light_Pools and Blob_Shadows fade softly at their edge
// with no texture image. Many discs merge into one mesh, so each soft kind costs one draw call.
import { BufferGeometry, Euler, Float32BufferAttribute, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import type { MaterialKind } from "../materials.ts";
import type { TokenName } from "../palette.ts";
import type { Kit } from "../primitives.ts";
import { SOFT_DISC_SEGMENTS } from "./art-constants.ts";

type Triple = readonly [number, number, number];

export interface SoftDisc {
  readonly r: number;
  readonly at: Triple;
  /** Euler angles in radians; the disc lies in the x-z plane facing +y before rotation. */
  readonly rot?: Triple;
  /** Stretch in the disc plane (x, z). */
  readonly stretch?: readonly [number, number];
  /** Alpha at the center; the edge is always 0. */
  readonly alpha: number;
  /** Brightness factor of this disc's vertex color (1 = the material token). */
  readonly tint?: number;
}

/** Ring radii (fraction of r) and the alpha falloff at each ring: a smooth bell from center to edge. */
const RINGS: readonly number[] = [0, 0.3, 0.55, 0.78, 1];
export function ringAlpha(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return (1 - x * x) * (1 - x * x);
}

/** One soft disc as positions (triangles), normals and RGBA colors, transformed by `m`. */
function discTriangles(d: SoftDisc, m: Matrix4, normal: Vector3, pos: number[], nor: number[], col: number[]): void {
  const seg = SOFT_DISC_SEGMENTS;
  const [sx, sz] = d.stretch ?? [1, 1];
  const tint = d.tint ?? 1;
  const point = (ring: number, k: number): { p: Vector3; a: number } => {
    const t = RINGS[ring] ?? 1;
    const ang = (k / seg) * Math.PI * 2;
    const p = new Vector3(Math.cos(ang) * d.r * t * sx, 0, Math.sin(ang) * d.r * t * sz).applyMatrix4(m);
    return { p, a: d.alpha * ringAlpha(t) };
  };
  const push = (v: { p: Vector3; a: number }): void => {
    pos.push(v.p.x, v.p.y, v.p.z);
    nor.push(normal.x, normal.y, normal.z);
    col.push(tint, tint, tint, v.a);
  };
  for (let ring = 0; ring < RINGS.length - 1; ring++) {
    for (let k = 0; k < seg; k++) {
      const a = point(ring, k);
      const b = point(ring, k + 1);
      const c = point(ring + 1, k);
      const e = point(ring + 1, k + 1);
      // Counter-clockwise seen from +y.
      if (ring === 0) {
        push(a);
        push(e);
        push(c);
      } else {
        push(a);
        push(b);
        push(e);
        push(a);
        push(e);
        push(c);
      }
    }
  }
}

/** Merged geometry of soft discs (RGBA vertex colors, so the material's vertex alpha applies). */
export function softGeometry(discs: readonly SoftDisc[]): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  for (const d of discs) {
    const [rx, ry, rz] = d.rot ?? [0, 0, 0];
    const q = new Quaternion().setFromEuler(new Euler(rx, ry, rz));
    const m = new Matrix4().compose(new Vector3(...d.at), q, new Vector3(1, 1, 1));
    const normal = new Vector3(0, 1, 0).applyQuaternion(q);
    discTriangles(d, m, normal, pos, nor, col);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 4));
  g.computeBoundingSphere();
  return g;
}

/** One mesh of soft discs in a soft material kind. Drawn after the opaque scene, never casts or receives shadows. */
export function softMesh(kit: Kit, name: string, kind: Extract<MaterialKind, "soft" | "halo" | "pool">, token: TokenName, discs: readonly SoftDisc[]): Mesh {
  const mesh = new Mesh(softGeometry(discs), kit.materials.get(kind, token));
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;
  return mesh;
}
