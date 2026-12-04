// The Sky_Set and Ground_Fog (art-pass Requirements 6.3 to 6.5): a starfield of varied size and
// soft tint (one instanced mesh, which also carries the moon's craters), a big moon with a soft
// additive halo, a few rounded clouds that drift slowly around the sky, and two layers of low
// ground fog discs (behind and in front of the diorama). No texture: the halo and the fog are
// soft discs with per-vertex alpha.
import { Color, Euler, Group, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, Vector3 } from "three";
import type { Vec3 } from "../../../sim/house-layout.ts";
import { GROUND_CENTER_X, GROUND_CENTER_Z, GROUND_Y, SKY_RADIUS } from "../constants.ts";
import { PartSet } from "../primitives.ts";
import type { Kit } from "../primitives.ts";
import { FOG_ALPHA } from "./art-constants.ts";
import { seededRandom } from "./art-math.ts";
import { LAWN_Y } from "./exterior.ts";
import { STREET_SIDE_Z, TERRACE_LIFT } from "./street.ts";
import { softMesh } from "./soft.ts";
import type { SoftDisc } from "./soft.ts";

/**
 * The moon: behind the house as the Hero_Camera sees it from the street side, placed so that the
 * still frame (yaw 148, looking toward +z and -x) sees it in the upper left above the roof. The\n * moonlight comes from the same side, which also lights the open fronts of the rooms.
 */
export const MOON_POSITION: Vec3 = { x: -4, y: 7, z: 74 };
export const MOON_RADIUS = 3.0;
/** The point the halo and the craters face. */
const LOOK_AT = new Vector3(11, 2, -4);
export const STARFIELD_COUNT = 170;
/** No craters: a plain glowing disc reads best at this size (the low-poly crater discs looked like squares). */
const CRATERS: readonly (readonly [number, number, number])[] = [];

/** The direction from the house to the moon, flattened to the ground (for the moonlight azimuth). */
export function moonAzimuth(): { x: number; z: number } {
  const dx = MOON_POSITION.x - LOOK_AT.x;
  const dz = MOON_POSITION.z - LOOK_AT.z;
  const l = Math.hypot(dx, dz);
  return { x: dx / l, z: dz / l };
}

const faceHouse = (from: Vector3): Quaternion => new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), LOOK_AT.clone().sub(from).normalize());

/** Stars on the upper sky dome (instanced, per-star size and tint) plus the moon's craters. */
export function starfield(kit: Kit): InstancedMesh {
  const total = STARFIELD_COUNT + CRATERS.length;
  const mesh = new InstancedMesh(new SphereGeometry(0.32, 4, 2), kit.materials.get("star", "color-white"), total);
  mesh.name = "sky:stars";
  const rand = seededRandom(0x5eed5);
  const tints = [kit.palette.color("art-star"), kit.palette.color("art-star"), kit.palette.color("art-star-green"), kit.palette.color("art-star-purple")];
  const m = new Matrix4();
  const q = new Quaternion();
  const r = SKY_RADIUS * 0.94;
  const moon = new Vector3(MOON_POSITION.x, MOON_POSITION.y, MOON_POSITION.z);
  let i = 0;
  while (i < STARFIELD_COUNT) {
    const yaw = rand() * Math.PI * 2;
    const y = 0.08 + rand() * 0.9;
    const ring = Math.sqrt(1 - y * y);
    const p = new Vector3(GROUND_CENTER_X + Math.cos(yaw) * ring * r, y * r * 0.7 + 2, GROUND_CENTER_Z + Math.sin(yaw) * ring * r);
    // Keep the moon's patch of sky clear of stars.
    if (p.clone().sub(LOOK_AT).normalize().dot(moon.clone().sub(LOOK_AT).normalize()) > 0.985) continue;
    const s = 0.55 + rand() * rand() * 1.4;
    m.compose(p, q, new Vector3(s, s, s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, tints[i % tints.length] ?? tints[0] ?? new Color(1, 1, 1));
    i++;
  }
  // Craters: flattened discs on the moon's face toward the house.
  const face = faceHouse(moon);
  const toHouse = LOOK_AT.clone().sub(moon).normalize();
  const right = new Vector3(0, 1, 0).cross(toHouse).normalize();
  const up = toHouse.clone().cross(right).normalize();
  const shade = kit.palette.color("scene-moon-shade");
  CRATERS.forEach(([u, v, size], k) => {
    const p = moon.clone().addScaledVector(right, u * MOON_RADIUS).addScaledVector(up, v * MOON_RADIUS).addScaledVector(toHouse, MOON_RADIUS * 0.93);
    const s = (size * MOON_RADIUS) / 0.32;
    m.compose(p, face, new Vector3(s, s * 0.12, s));
    mesh.setMatrixAt(STARFIELD_COUNT + k, m);
    mesh.setColorAt(STARFIELD_COUNT + k, shade);
  });
  mesh.computeBoundingSphere();
  mesh.frustumCulled = false;
  return mesh;
}

/** The big moon and its two-ring soft halo (two meshes, no fog). */
export function moonAndHalo(kit: Kit): Group {
  const group = new Group();
  group.name = "sky:moon";
  const at = new Vector3(MOON_POSITION.x, MOON_POSITION.y, MOON_POSITION.z);
  const moon = new Mesh(new SphereGeometry(MOON_RADIUS, 16, 12), kit.materials.get("star", "art-moon-disc"));
  moon.name = "sky:moon:body";
  moon.position.copy(at);
  const e = new Euler().setFromQuaternion(faceHouse(at));
  const rot: [number, number, number] = [e.x, e.y, e.z];
  const halo = softMesh(kit, "sky:moon:halo", "halo", "art-moon-halo", [
    { r: MOON_RADIUS * 2.0, at: [at.x, at.y, at.z], rot, alpha: 0.6 },
    { r: MOON_RADIUS * 3.4, at: [at.x, at.y, at.z], rot, alpha: 0.32 },
    { r: MOON_RADIUS * 5.4, at: [at.x, at.y, at.z], rot, alpha: 0.16 },
  ]);
  halo.frustumCulled = false;
  group.add(moon, halo);
  return group;
}

/** Cloud positions around the sky: [angle around the plot in radians, height, distance, size]. */
const CLOUDS: readonly (readonly [number, number, number, number])[] = [
  [3.55, 24, 78, 1.3],
  [3.95, 30, 88, 1.0],
  [4.35, 21, 70, 1.15],
  [2.9, 27, 84, 0.9],
  [5.1, 33, 92, 1.2],
  [1.6, 26, 80, 1.0],
  [0.4, 29, 86, 1.1],
];

/** Rounded clouds (one instanced mesh); the caller turns the group slowly for the drift. */
export function clouds(kit: Kit): Group {
  const group = new Group();
  group.name = "sky:clouds";
  group.position.set(GROUND_CENTER_X, 0, GROUND_CENTER_Z);
  const shape = new PartSet();
  const lump = (r: number) => ({ kind: "sphere", r, segments: 7, rings: 5 }) as const;
  shape.add(lump(3.2), "color-white", { at: [0, 0, 0], scale: [1.4, 0.7, 1] });
  shape.add(lump(2.5), "color-white", { at: [3.4, -0.4, 0.3], scale: [1.3, 0.65, 1] });
  shape.add(lump(2.4), "color-white", { at: [-3.3, -0.5, -0.2], scale: [1.3, 0.62, 1] });
  shape.add(lump(2.0), "color-white", { at: [1.2, 1.6, 0], scale: [1.2, 0.8, 1] });
  shape.add(lump(1.7), "color-white", { at: [-1.6, 1.2, 0.2], scale: [1.2, 0.8, 1] });
  const geometry = shape.bodyGeometry(kit.palette);
  geometry.deleteAttribute("color");
  const mesh = new InstancedMesh(geometry, kit.materials.get("cloud", "art-cloud"), CLOUDS.length);
  mesh.name = "sky:clouds:body";
  const m = new Matrix4();
  CLOUDS.forEach(([a, h, d, s], i) => {
    const p = new Vector3(Math.cos(a) * d, h, Math.sin(a) * d);
    // Each cloud faces the plot center, so its long side is seen.
    const q = new Quaternion().setFromEuler(new Euler(0, -a + Math.PI / 2, 0));
    m.compose(p, q, new Vector3(s, s, s));
    mesh.setMatrixAt(i, m);
  });
  mesh.computeBoundingSphere();
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  group.add(mesh);
  return group;
}

/** Fog discs: the back layer along the street and behind the plot, the front layer before the diorama base. */
function fogDiscs(front: boolean): SoftDisc[] {
  const rand = seededRandom(front ? 31 : 37);
  const out: SoftDisc[] = [];
  const y = GROUND_Y + 0.12;
  const rows: readonly (readonly [number, number, number])[] = front
    ? [[-4, 2.6, 4.5], [3, 3.2, 5], [10, 2.4, 4.6], [17, 3.4, 5.2], [24, 2.8, 4.8], [-1, 6.2, 5.5], [13, 6.6, 6], [26, 6, 5.5]]
    : [[3, -7.4, 3.6], [11, -7.9, 3.4], [19, -7.4, 3.6], [-8, -10.5, 5.5], [0, -11.2, 5], [8, -10.2, 6], [16, -11, 5.5], [24, -10.4, 5.8], [32, -11.2, 5], [-6, -14, 5], [28, -14.5, 5.5], [-6, -4, 4.5], [27, -1, 4.5]];
  for (const [x, z, r] of rows) {
    // The street side stands on the raised terrace; rows on the lot fog the base of the house on the lawn.
    const lift = z < STREET_SIDE_Z ? TERRACE_LIFT : z < -5.3 ? LAWN_Y + 0.3 - y : 0;
    out.push({ r, at: [x + (rand() - 0.5) * 1.5, y + lift + rand() * 0.25, z], stretch: [1.4, 0.8], alpha: FOG_ALPHA * (0.75 + rand() * 0.25), rot: [0, rand() * Math.PI, 0] });
    out.push({ r: r * 0.7, at: [x + 1.5, y + lift + 0.35 + rand() * 0.2, z + 0.4], stretch: [1.3, 0.8], alpha: FOG_ALPHA * 0.6, rot: [0, rand() * Math.PI, 0] });
  }
  return out;
}

export interface GroundFog {
  readonly back: Mesh;
  readonly front: Mesh;
}

/** Two layers of soft ground fog (Requirement 6.4), below the main floor. */
export function groundFog(kit: Kit): GroundFog {
  const back = softMesh(kit, "art:fog:back", "soft", "art-mist", fogDiscs(false));
  const front = softMesh(kit, "art:fog:front", "soft", "art-mist", fogDiscs(true));
  return { back, front };
}
