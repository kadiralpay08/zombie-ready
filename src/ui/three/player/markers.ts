// Walk_Mode markers (third-person Requirements 10.4, 11.1, 14.3): a soft glowing floor ring and a
// floating orb at each Search_Spot, brighter and larger at the Near_Spot, and a rounded Portal_Pad
// with an arrow at each end of a Portal. Four instanced meshes in total, no shadows, decorative.
// Markers of other Levels are scaled to 0. Under reduced motion the orbs do not bob.
import { AdditiveBlending, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, TorusGeometry, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { floorY } from "../../../sim/navigation.ts";
import type { Level, PlacedSpot, Portal, PortalEnd } from "../../../sim/navigation.ts";
import { PartSet, box, capsule, sphere } from "../primitives.ts";
import type { Kit } from "../primitives.ts";
import {
  ARROW_HEIGHT,
  MARKER_LIFT,
  MAX_SPOTS,
  PAD_HEIGHT,
  PAD_OPACITY,
  SPOT_GLOW_DIM,
  SPOT_GLOW_NEAR,
  SPOT_NEAR_SCALE,
  SPOT_ORB_BOB,
  SPOT_ORB_BOB_MS,
  SPOT_ORB_HEIGHT,
  SPOT_ORB_RADIUS,
  SPOT_RING_HEIGHT,
  SPOT_RING_RADIUS,
} from "./constants.ts";

interface PadEnd {
  readonly end: PortalEnd;
}


/** The yaw of an arrow on the floor: the chevron points into the house (-z) at yaw 0. */
function arrowYaw(end: PortalEnd, other: PortalEnd): number {
  if (end.arrow === "up") return 0; // up the stairs, into the house
  if (end.arrow === "down") return Math.PI; // down, toward the viewer
  return other.pad.x0 > end.pad.x0 ? -Math.PI / 2 : Math.PI / 2; // through the side door
}

export class WalkMarkers {
  readonly group = new Group();
  private readonly spots: readonly PlacedSpot[];
  private readonly ends: readonly PadEnd[];
  private readonly rings: InstancedMesh;
  private readonly orbs: InstancedMesh;
  private readonly pads: InstancedMesh;
  private readonly arrows: InstancedMesh;
  private readonly yaws: readonly number[];
  private readonly glow: Color;
  private readonly geometries: BufferGeometry[] = [];
  private readonly materials: MeshBasicMaterial[] = [];
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly v = new Vector3();
  private readonly s = new Vector3();
  private readonly c = new Color();

  constructor(kit: Kit, spots: readonly PlacedSpot[], portals: readonly Portal[]) {
    this.group.name = "walk-markers";
    this.spots = spots.slice(0, MAX_SPOTS);
    this.ends = portals.flatMap((p) => p.ends.map((end) => ({ end })));
    this.yaws = portals.flatMap((p) => [arrowYaw(p.ends[0], p.ends[1]), arrowYaw(p.ends[1], p.ends[0])]);
    this.glow = kit.palette.color("ghost-green").clone();
    const additive = (token: string, opacity: number): MeshBasicMaterial => {
      const mat = new MeshBasicMaterial({ color: kit.palette.color(token).clone(), transparent: true, opacity, depthWrite: false, blending: AdditiveBlending });
      this.materials.push(mat);
      return mat;
    };
    const geometry = (parts: PartSet): BufferGeometry => {
      const g = parts.bodyGeometry(kit.palette);
      g.deleteAttribute("color");
      this.geometries.push(g);
      return g;
    };
    const white = new MeshBasicMaterial({ transparent: true, opacity: 1, depthWrite: false, blending: AdditiveBlending });
    this.materials.push(white);
    // A soft round ring on the floor (lying flat), not a solid disc, so the floor shows through.
    const ring = new TorusGeometry(SPOT_RING_RADIUS, SPOT_RING_HEIGHT, 8, 32);
    ring.rotateX(Math.PI / 2);
    this.geometries.push(ring);
    this.rings = new InstancedMesh(ring, white, Math.max(1, this.spots.length));
    this.orbs = new InstancedMesh(geometry(new PartSet().add(sphere(SPOT_ORB_RADIUS), "scene-ghost-glow")), additive("scene-ghost-glow", 0.95), Math.max(1, this.spots.length));
    const padMat = new MeshBasicMaterial({ color: kit.palette.color("ghost-purple").clone(), transparent: true, opacity: PAD_OPACITY, depthWrite: false });
    this.materials.push(padMat);
    this.pads = new InstancedMesh(geometry(new PartSet().add(box(1, PAD_HEIGHT, 1, 0.02), "ghost-purple")), padMat, Math.max(1, this.ends.length));
    const chevron = new PartSet()
      .add(capsule(0.035, 0.22), "night-text", { at: [0.09, 0, -0.06], rot: [Math.PI / 2, 0, -0.8] })
      .add(capsule(0.035, 0.22), "night-text", { at: [-0.09, 0, -0.06], rot: [Math.PI / 2, 0, 0.8] });
    this.arrows = new InstancedMesh(geometry(chevron), additive("night-text", 0.9), Math.max(1, this.ends.length));
    for (const mesh of [this.rings, this.orbs, this.pads, this.arrows]) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.rings.name = "walk-markers:rings";
    this.orbs.name = "walk-markers:orbs";
    this.pads.name = "walk-markers:pads";
    this.arrows.name = "walk-markers:arrows";
    this.rings.renderOrder = 3;
    this.orbs.renderOrder = 3;
    this.arrows.renderOrder = 4;
  }

  /** Show the markers of `level`, glow the Near_Spot and bob the orbs (not under reduced motion). */
  update(level: Level, near: string | null, timeMs: number, reduced: boolean): void {
    const y0 = floorY(level);
    this.spots.forEach((spot, i) => {
      const on = spot.level === level;
      const isNear = on && spot.id === near;
      const k = on ? (isNear ? SPOT_NEAR_SCALE : 1) : 0;
      this.q.identity();
      this.m.compose(this.v.set(spot.x, y0 + MARKER_LIFT, spot.z), this.q, this.s.set(k, 1, k));
      this.rings.setMatrixAt(i, this.m);
      this.rings.setColorAt(i, this.c.copy(this.glow).multiplyScalar(isNear ? SPOT_GLOW_NEAR : SPOT_GLOW_DIM));
      const bob = reduced ? 0 : SPOT_ORB_BOB * Math.sin((2 * Math.PI * timeMs) / SPOT_ORB_BOB_MS + i);
      this.m.compose(this.v.set(spot.x, y0 + SPOT_ORB_HEIGHT + bob, spot.z), this.q, this.s.setScalar(on ? (isNear ? SPOT_NEAR_SCALE : 0.8) : 0));
      this.orbs.setMatrixAt(i, this.m);
    });
    this.ends.forEach(({ end }, i) => {
      const on = end.level === level;
      const w = end.pad.x1 - end.pad.x0;
      const d = end.pad.z1 - end.pad.z0;
      const cx = (end.pad.x0 + end.pad.x1) / 2;
      const cz = (end.pad.z0 + end.pad.z1) / 2;
      this.q.identity();
      this.m.compose(this.v.set(cx, y0 + MARKER_LIFT, cz), this.q, on ? this.s.set(w, 1, d) : this.s.set(0, 0, 0));
      this.pads.setMatrixAt(i, this.m);
      this.q.setFromAxisAngle(this.v.set(0, 1, 0), this.yaws[i] ?? 0);
      this.m.compose(this.v.set(cx, y0 + MARKER_LIFT + ARROW_HEIGHT, cz), this.q, this.s.setScalar(on ? 1 : 0));
      this.arrows.setMatrixAt(i, this.m);
    });
    for (const mesh of [this.rings, this.orbs, this.pads, this.arrows]) mesh.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
  }

  /** The spot whose marker is within `radius` of a floor point on `level`, nearest first. */
  spotAt(level: Level, x: number, z: number, radius: number): string | null {
    let best: string | null = null;
    let bestD = radius;
    for (const s of this.spots) {
      if (s.level !== level) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d <= bestD) {
        bestD = d;
        best = s.id;
      }
    }
    return best;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const mesh of [this.rings, this.orbs, this.pads, this.arrows]) mesh.dispose();
  }
}
