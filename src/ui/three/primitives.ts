// Primitive kit: box, cylinder, sphere and capsule geometries (with bevelled boxes and partial
// spheres built in code), merged per prop into one vertex-colored mesh, plus a back-face outline
// shell in the outline token (Requirements 2.13, 42.3, 47.1). No models, no textures.
import {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  BEVEL_SEGMENTS,
  CAPSULE_CAP_SEGMENTS,
  CAPSULE_RADIAL_SEGMENTS,
  CYLINDER_SEGMENTS,
  OUTLINE_WIDTH,
  SHELL_ROUND_MIN_BEVEL,
  SHELL_CYLINDER_SEGMENTS,
  SHELL_SPHERE_HEIGHT_SEGMENTS,
  SHELL_SPHERE_WIDTH_SEGMENTS,
  SPHERE_HEIGHT_SEGMENTS,
  SPHERE_WIDTH_SEGMENTS,
} from "./constants.ts";
import type { MaterialCache, MaterialKind } from "./materials.ts";
import type { TokenName } from "./palette.ts";
import type { Palette } from "./tokens.ts";

export type Shape =
  /** `bevel` is the corner radius; 0 or absent gives a plain box. */
  | { readonly kind: "box"; readonly w: number; readonly h: number; readonly d: number; readonly bevel?: number }
  | { readonly kind: "cylinder"; readonly rTop: number; readonly rBottom: number; readonly h: number; readonly segments?: number; readonly arc?: number; readonly start?: number }
  /** `cap` limits the sphere to its top part, as a fraction of a half turn from the pole (1 = full sphere). */
  | { readonly kind: "sphere"; readonly r: number; readonly cap?: number; readonly segments?: number; readonly rings?: number }
  /** `len` is the length of the straight middle; total length is len + 2r. */
  | { readonly kind: "capsule"; readonly r: number; readonly len: number; readonly segments?: number };

export const box = (w: number, h: number, d: number, bevel = 0): Shape => ({ kind: "box", w, h, d, bevel });
export const cylinder = (rTop: number, rBottom: number, h: number, segments?: number, arc?: number, start?: number): Shape => ({ kind: "cylinder", rTop, rBottom, h, segments, arc, start });
export const sphere = (r: number, cap?: number): Shape => ({ kind: "sphere", r, cap });
export const capsule = (r: number, len: number): Shape => ({ kind: "capsule", r, len });

type Triple = readonly [number, number, number];
export interface Placement {
  readonly at?: Triple;
  /** Euler angles in radians, XYZ order. */
  readonly rot?: Triple;
  readonly scale?: Triple;
}

export function placementMatrix(p: Placement = {}): Matrix4 {
  const [x, y, z] = p.at ?? [0, 0, 0];
  const [rx, ry, rz] = p.rot ?? [0, 0, 0];
  const [sx, sy, sz] = p.scale ?? [1, 1, 1];
  return new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz));
}

/** The geometry of a shape, centered on the origin (a cylinder or capsule runs along y). */
export function shapeGeometry(shape: Shape): BufferGeometry {
  switch (shape.kind) {
    case "box": {
      const bevel = Math.min(shape.bevel ?? 0, Math.min(shape.w, shape.h, shape.d) * 0.45);
      return bevel > 0 ? new RoundedBoxGeometry(shape.w, shape.h, shape.d, BEVEL_SEGMENTS, bevel) : new BoxGeometry(shape.w, shape.h, shape.d);
    }
    case "cylinder":
      return new CylinderGeometry(shape.rTop, shape.rBottom, shape.h, shape.segments ?? CYLINDER_SEGMENTS, 1, false, shape.start ?? 0, shape.arc ?? Math.PI * 2);
    case "sphere": {
      const cap = shape.cap ?? 1;
      const seg = shape.segments ?? SPHERE_WIDTH_SEGMENTS;
      const rings = shape.rings ?? SPHERE_HEIGHT_SEGMENTS;
      return new SphereGeometry(shape.r, seg, Math.max(3, Math.round(rings * Math.max(cap, 0.5))), 0, Math.PI * 2, 0, Math.PI * cap);
    }
    case "capsule":
      return new CapsuleGeometry(shape.r, shape.len, CAPSULE_CAP_SEGMENTS, shape.segments ?? CAPSULE_RADIAL_SEGMENTS);
  }
}

/** A low-detail copy of the shape grown by the outline width on every side. */
export function shellGeometry(shape: Shape, width: number = OUTLINE_WIDTH): BufferGeometry {
  switch (shape.kind) {
    case "box":
      // A rounded box grows into a rounded shell, so the outline follows the bevel instead of a sharp slab.
      const bevel = Math.min(shape.bevel ?? 0, Math.min(shape.w, shape.h, shape.d) * 0.45);
      return bevel >= SHELL_ROUND_MIN_BEVEL
        ? new RoundedBoxGeometry(shape.w + 2 * width, shape.h + 2 * width, shape.d + 2 * width, BEVEL_SEGMENTS, bevel + width)
        : new BoxGeometry(shape.w + 2 * width, shape.h + 2 * width, shape.d + 2 * width);
    case "cylinder":
      return new CylinderGeometry(shape.rTop + width, shape.rBottom + width, shape.h + 2 * width, SHELL_CYLINDER_SEGMENTS, 1, false, shape.start ?? 0, shape.arc ?? Math.PI * 2);
    case "sphere": {
      const cap = shape.cap ?? 1;
      return new SphereGeometry(shape.r + width, SHELL_SPHERE_WIDTH_SEGMENTS, Math.max(3, Math.round(SHELL_SPHERE_HEIGHT_SEGMENTS * Math.max(cap, 0.5))), 0, Math.PI * 2, 0, Math.PI * cap);
    }
    case "capsule":
      return new CapsuleGeometry(shape.r + width, shape.len, 2, SHELL_CYLINDER_SEGMENTS);
  }
}

/**
 * Which material a part uses. `body` parts merge into one vertex-colored mesh. `decor` parts
 * (art-pass clutter) merge into a second vertex-colored mesh that never casts a shadow, and
 * `bulb` parts keep their token colors as vertex colors on the bright bulb material.
 */
export type Slot = "body" | "decor" | Exclude<MaterialKind, "vertex" | "outline" | "sky" | "star" | "rain" | "soft" | "halo" | "pool" | "cloud">;

/** Slots whose parts carry per-vertex token colors (and the Baked_AO shade). */
const VERTEX_COLOR_SLOTS: ReadonlySet<string> = new Set(["body", "decor", "bulb"]);

export interface PartOptions {
  readonly slot?: Slot;
  /** Include the part in the outline shell (default: true for `body`, `decor` and `glow` parts). */
  readonly shell?: boolean;
  /** Brightness factor applied to the token color of a vertex-colored part (default 1). */
  readonly shade?: number;
}

/** Per-vertex brightness factor at a position in the set's local coordinates (Baked_AO). */
export type ShadeFn = (x: number, y: number, z: number) => number;

interface Part {
  readonly shape: Shape;
  readonly token: TokenName;
  readonly matrix: Matrix4;
  readonly slot: Slot;
  readonly shell: boolean;
  readonly shade: number;
}

/** The kit every builder needs: token colors and the shared materials. */
export interface Kit {
  readonly palette: Palette;
  readonly materials: MaterialCache;
}

export interface BuildOptions {
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
  /**
   * Send the outline parts to another set (art pass: a Prop's outline joins its room's outline
   * mesh, which saves one draw call per Prop). That set must be built after this one.
   */
  readonly outlineInto?: PartSet;
}

interface ShellPart {
  readonly shape: Shape;
  readonly matrix: Matrix4;
}

/** Collects parts in local coordinates and builds them into as few meshes as possible. */
export class PartSet {
  private readonly parts: Part[] = [];
  /** Outline parts handed over by other sets through `outlineInto`. */
  private readonly extraShells: ShellPart[] = [];
  private shadeFn: ShadeFn | null = null;
  private shadeBody = false;

  add(shape: Shape, token: TokenName, place: Placement = {}, options: PartOptions = {}): this {
    const slot = options.slot ?? "body";
    const shell = options.shell ?? (slot === "body" || slot === "decor" || slot === "glow");
    this.parts.push({ shape, token, matrix: placementMatrix(place), slot, shell, shade: options.shade ?? 1 });
    return this;
  }

  /**
   * Multiply the vertex colors of `decor` and `bulb` parts (and of `body` parts when `body` is
   * true) by `fn` at each vertex (Baked_AO).
   */
  setShade(fn: ShadeFn | null, options: { readonly body?: boolean } = {}): this {
    this.shadeFn = fn;
    this.shadeBody = options.body === true;
    return this;
  }

  /** Take over the outline parts of another set (see BuildOptions.outlineInto). */
  absorbOutlines(shells: readonly ShellPart[]): void {
    this.extraShells.push(...shells);
  }

  get size(): number {
    return this.parts.length;
  }

  /** The merged vertex-colored geometry of every `body` part (for an InstancedMesh). */
  bodyGeometry(palette: Palette): BufferGeometry {
    return mergeParts(
      this.parts.filter((p) => p.slot === "body"),
      palette,
      this.shadeBody ? this.shadeFn : null,
    );
  }

  /** The merged outline shell of the parts that have one (for an InstancedMesh). */
  outlineGeometry(): BufferGeometry {
    return mergeShell([...this.parts.filter((p) => p.shell), ...this.extraShells]);
  }

  /**
   * Build the parts into `group` (or a new group): one vertex-colored mesh for every `body` part,
   * one for every `decor` part, one mesh per other slot and token, and one outline shell (or hand
   * the outline to `options.outlineInto`). Returns the group.
   */
  build(kit: Kit, name: string, options: BuildOptions = {}, group: Group = new Group()): Group {
    group.name = name;
    const slots = new Map<string, Part[]>();
    for (const p of this.parts) {
      const key = VERTEX_COLOR_SLOTS.has(p.slot) ? `${p.slot}:` : `${p.slot}:${p.token}`;
      const list = slots.get(key) ?? [];
      list.push(p);
      slots.set(key, list);
    }
    for (const [key, parts] of slots) {
      const [slot = "body", token = ""] = key.split(":");
      const vertexColored = VERTEX_COLOR_SLOTS.has(slot);
      const shade = vertexColored && (slot !== "body" || this.shadeBody) ? this.shadeFn : null;
      const geometry = mergeParts(parts, vertexColored ? kit.palette : null, shade);
      const material = slot === "body" || slot === "decor" ? kit.materials.get("vertex") : kit.materials.get(slot as MaterialKind, token);
      const mesh = new Mesh(geometry, material);
      mesh.name = `${name}:${slot}`;
      mesh.castShadow = options.castShadow === true && (slot === "body" || slot === "glow");
      mesh.receiveShadow = options.receiveShadow !== false && slot !== "flame" && slot !== "unlit" && slot !== "bulb" && slot !== "ember";
      group.add(mesh);
    }
    const shellParts: ShellPart[] = [...this.parts.filter((p) => p.shell), ...this.extraShells];
    if (options.outlineInto) {
      options.outlineInto.absorbOutlines(shellParts);
    } else if (shellParts.length > 0) {
      const shell = new Mesh(mergeShell(shellParts), kit.materials.get("outline"));
      shell.name = `${name}:outline`;
      group.add(shell);
    }
    return group;
  }
}

/**
 * Concatenate parts into one non-indexed geometry; with a palette, add per-vertex token colors,
 * scaled by each part's shade and by the shade function at the vertex.
 */
function mergeParts(parts: readonly Part[], palette: Palette | null, shadeFn: ShadeFn | null = null): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  for (const part of parts) {
    const g = flatten(shapeGeometry(part.shape), part.matrix);
    const pos = g.getAttribute("position");
    const nor = g.getAttribute("normal");
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
    }
    if (palette) {
      const c = palette.color(part.token);
      for (let i = 0; i < pos.count; i++) {
        const k = part.shade * (shadeFn ? shadeFn(pos.getX(i), pos.getY(i), pos.getZ(i)) : 1);
        colors.push(c.r * k, c.g * k, c.b * k);
      }
    }
    g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute("position", new Float32BufferAttribute(positions, 3));
  out.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  if (palette) out.setAttribute("color", new Float32BufferAttribute(colors, 3));
  out.computeBoundingSphere();
  return out;
}

function mergeShell(parts: readonly ShellPart[]): BufferGeometry {
  const positions: number[] = [];
  for (const part of parts) {
    const g = flatten(shellGeometry(part.shape), part.matrix);
    const pos = g.getAttribute("position");
    for (let i = 0; i < pos.count; i++) positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute("position", new Float32BufferAttribute(positions, 3));
  out.computeBoundingSphere();
  return out;
}

function flatten(geometry: BufferGeometry, matrix: Matrix4): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.applyMatrix4(matrix);
  return flat;
}

/** Number of meshes under an object (for the mesh limits of Requirement 43.8). */
export function meshCount(root: Object3D): number {
  let n = 0;
  root.traverse((o) => {
    if (o instanceof Mesh) n++;
  });
  return n;
}
