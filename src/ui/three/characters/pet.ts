// Pets for House_3D (third-person Requirement 4; Showtime Requirement 43.3): a dog with a snout and
// floppy ears, a cat with rounded upright ears, whiskers and a long tail, and the "other" pet as a
// round critter with round ears and a puff tail. Each shows the coat color, one of the six coat
// patterns in a contrasting coat token, and a collar with a round tag. Rounded shapes only. At most
// 16 meshes (11 in practice): body 2, head 2, eyes 1, tail 2 and the two diagonal leg pairs 2 each.
import { Group } from "three";
import type { PetType } from "../../../model/household.ts";
import type { CoatColor, CoatPattern, PetLook } from "../../../model/look.ts";
import { coatToken, collarToken } from "../palette.ts";
import type { TokenName } from "../palette.ts";
import { PartSet, capsule, cylinder, sphere } from "../primitives.ts";
import type { Kit } from "../primitives.ts";
import { PET_LEG_R, PET_PLANS } from "./constants.ts";
import type { PetPlan } from "./constants.ts";
import { pumpkinCharm, witchHat } from "./costume-parts.ts";
import { petCostumeOfLook } from "./costumes.ts";
import type { PetCostumeId } from "./costumes.ts";
import { CharacterRig, pivot } from "./rig.ts";

const HALF_PI = Math.PI / 2;

export interface PetFigure {
  readonly group: Group;
  readonly rig: CharacterRig;
  readonly type: PetType;
  /** Top of the head (or ears) above the floor. */
  readonly height: number;
  /** The Pet_Costume worn (`none` for the round 1 figure). */
  readonly costume: PetCostumeId;
}

/** The contrasting coat token of a pattern: dark marks on light coats, light marks on dark coats. */
export function patternToken(coat: CoatColor, pattern: CoatPattern): TokenName {
  const light = coat === "white" || coat === "cream";
  if (pattern === "socks" || pattern === "tuxedo") return coatToken(light ? "brown" : "white");
  if (coat === "orange") return coatToken("brown");
  return coatToken(light ? "brown" : "cream");
}

interface PetLayout {
  readonly plan: PetPlan;
  readonly legTop: number;
  readonly bodyY: number;
  /** Half length of the body from its center to the chest or the rump. */
  readonly halfLen: number;
  readonly neck: readonly [number, number, number];
}

function layoutOf(type: PetType): PetLayout {
  const plan = PET_PLANS[type];
  const legTop = 2 * PET_LEG_R + plan.legLen;
  if (type === "other") {
    const bodyY = legTop + plan.bodyR * 0.85;
    return { plan, legTop, bodyY, halfLen: plan.bodyR * 0.75, neck: [0, bodyY + plan.bodyR * 0.55, plan.bodyR * 0.55] };
  }
  const bodyY = legTop + plan.bodyR * 0.55;
  const halfLen = plan.bodyLen / 2 + plan.bodyR * 0.6;
  return { plan, legTop, bodyY, halfLen, neck: [0, bodyY + plan.bodyR * 0.55, halfLen * 0.85] };
}

/** The body, the coat pattern on it and the collar with its tag. */
function bodyParts(type: PetType, l: PetLayout, coat: TokenName, mark: TokenName, pattern: CoatPattern, collar: TokenName, costume: PetCostumeId): PartSet {
  const p = new PartSet();
  const { bodyR, bodyLen } = l.plan;
  if (type === "other") p.add(sphere(bodyR), coat, { at: [0, l.bodyY, 0], scale: [1, 0.92, 1.05] });
  else p.add(capsule(bodyR, bodyLen), coat, { at: [0, l.bodyY, 0], rot: [HALF_PI, 0, 0], scale: [1, 1, type === "cat" ? 0.92 : 1] });
  const onBody = (x: number, z: number, r: number, sy = 0.35): void => {
    const y = l.bodyY + Math.sqrt(Math.max(0, bodyR ** 2 - x ** 2)) * 0.92;
    p.add(sphere(r), mark, { at: [x, y, z], scale: [1, sy, 1] }, { shell: false });
  };
  switch (pattern) {
    case "solid":
      break;
    case "spots":
      for (const [x, z] of [[0.1, -0.12], [-0.07, 0.02], [0.05, 0.16], [-0.12, -0.2], [0, -0.04]] as const) onBody(x * (bodyR / 0.19), z * (l.halfLen / 0.35), 0.05);
      break;
    case "patches":
      onBody(0.06, -0.08 * (l.halfLen / 0.35), 0.13, 0.4);
      onBody(-0.08, 0.12 * (l.halfLen / 0.35), 0.1, 0.4);
      break;
    case "stripes": {
      const zs = type === "other" ? [-0.1, 0, 0.1] : [-0.14, -0.05, 0.04, 0.13];
      for (const z of zs) {
        const r = type === "other" ? Math.sqrt(Math.max(0.01, bodyR ** 2 - z ** 2)) + 0.006 : bodyR + 0.006;
        p.add(cylinder(r, r, 0.035, 12, Math.PI * 0.9, HALF_PI + Math.PI * 0.05), mark, { at: [0, l.bodyY, z], rot: [HALF_PI, 0, 0] }, { shell: false });
      }
      break;
    }
    case "socks":
      break;
    case "tuxedo":
      p.add(sphere(bodyR * 0.62), mark, { at: [0, l.bodyY - bodyR * 0.2, l.halfLen * 0.82], scale: [1, 1.15, 0.6] }, { shell: false });
      break;
  }
  const [nx, ny, nz] = l.neck;
  if (costume === "pumpkin-collar") {
    // A ruff of small pumpkin lobes around the neck, and a pumpkin charm in place of the tag.
    const ring = bodyR * 0.66;
    const tilt = 0.55;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const lx = Math.cos(a) * ring;
      const lz = Math.sin(a) * ring;
      p.add(sphere(0.05), i % 2 === 0 ? "costume-pumpkin" : "costume-pumpkin-dark", { at: [nx + lx, ny - 0.02 - lz * Math.sin(tilt), nz + lz * Math.cos(tilt)], scale: [1, 0.85, 1] });
    }
    pumpkinCharm(p, [nx, ny - 0.1, nz + bodyR * 0.58], 0.05);
    return p;
  }
  p.add(cylinder(bodyR * 0.62, bodyR * 0.66, 0.05), collar, { at: [nx, ny - 0.02, nz], rot: [0.55, 0, 0] });
  p.add(sphere(0.032), "scene-metal", { at: [nx, ny - 0.1, nz + bodyR * 0.55] }, { shell: false });
  return p;
}

/** The head with its snout or muzzle, ears, nose and the pattern marks that sit on the face. */
function headParts(type: PetType, r: number, coat: TokenName, mark: TokenName, pattern: CoatPattern, costume: PetCostumeId): PartSet {
  const p = new PartSet();
  const muzzle = pattern === "tuxedo" ? mark : coat;
  switch (type) {
    case "dog":
      p.add(sphere(r), coat, { at: [0, 0, 0] });
      p.add(sphere(r * 0.55), muzzle, { at: [0, -r * 0.3, r * 0.82], scale: [0.95, 0.78, 1.45] });
      p.add(sphere(r * 0.2), "scene-pet-nose", { at: [0, -r * 0.16, r * 1.58] }, { shell: false });
      for (const s of [1, -1]) p.add(sphere(r * 0.42), pattern === "patches" && s > 0 ? mark : coat, { at: [s * r * 0.92, -r * 0.15, -r * 0.05], scale: [0.4, 1.1, 0.75], rot: [0, 0, s * 0.25] });
      break;
    case "cat":
      p.add(sphere(r), coat, { at: [0, 0, 0], scale: [1.1, 0.95, 1] });
      for (const s of [1, -1]) {
        p.add(sphere(r * 0.42), coat, { at: [s * r * 0.55, r * 0.82, -r * 0.05], scale: [0.9, 1.35, 0.45], rot: [0, 0, -s * 0.35] });
        p.add(sphere(r * 0.24), "scene-blush", { at: [s * r * 0.55, r * 0.8, r * 0.1], scale: [0.8, 1.2, 0.3], rot: [0, 0, -s * 0.35] }, { shell: false });
        p.add(sphere(r * 0.28), muzzle, { at: [s * r * 0.18, -r * 0.35, r * 0.82], scale: [1, 0.8, 0.7] }, { shell: false });
        for (const dy of [0.02, -0.06]) p.add(capsule(0.006, r * 0.6), "scene-cuff", { at: [s * r * 0.62, -r * 0.3 + dy, r * 0.72], rot: [0, 0, HALF_PI + s * dy * 3] }, { shell: false });
      }
      p.add(sphere(r * 0.12), "scene-blush", { at: [0, -r * 0.18, r * 0.98] }, { shell: false });
      break;
    case "other":
      p.add(sphere(r), coat, { at: [0, 0, 0] });
      for (const s of [1, -1]) {
        p.add(sphere(r * 0.42), coat, { at: [s * r * 0.62, r * 0.85, -r * 0.1] });
        p.add(sphere(r * 0.26), "scene-blush", { at: [s * r * 0.64, r * 0.88, r * 0.12], scale: [1, 1, 0.4] }, { shell: false });
        p.add(sphere(r * 0.22), "scene-blush", { at: [s * r * 0.58, -r * 0.25, r * 0.72], scale: [1, 0.6, 0.4] }, { shell: false });
      }
      p.add(sphere(r * 0.14), "scene-pet-nose", { at: [0, -r * 0.1, r * 0.98] }, { shell: false });
      if (pattern === "tuxedo") p.add(sphere(r * 0.45), mark, { at: [0, -r * 0.45, r * 0.6], scale: [1, 0.7, 0.6] }, { shell: false });
      break;
  }
  if (pattern === "patches" && type !== "dog") p.add(sphere(r * 0.38), mark, { at: [r * 0.38, r * 0.25, r * 0.62], scale: [1, 1, 0.5] }, { shell: false });
  if (pattern === "stripes") for (const dx of [-0.25, 0, 0.25]) p.add(capsule(0.016, r * 0.28), mark, { at: [dx * r, r * 0.78, r * 0.48], rot: [-0.6, 0, dx * 0.6] }, { shell: false });
  if (pattern === "spots") p.add(sphere(r * 0.2), mark, { at: [-r * 0.5, r * 0.5, r * 0.55], scale: [1, 1, 0.5] }, { shell: false });
  // A tiny floppy witch hat between the ears, tipped a little to one side of the forehead.
  if (costume === "witch-hat") witchHat(p, [0, r * (type === "other" ? 0.9 : 0.86), -r * 0.08], r * 1.5, 0.2, "costume-witch", "costume-witch-band");
  return p;
}

function tailParts(type: PetType, coat: TokenName, mark: TokenName, pattern: CoatPattern): PartSet {
  const p = new PartSet();
  const tip = pattern === "socks" || pattern === "tuxedo" ? mark : coat;
  switch (type) {
    case "dog":
      p.add(capsule(0.045, 0.2), coat, { at: [0, 0.1, -0.08], rot: [-0.7, 0, 0] });
      p.add(sphere(0.05), tip, { at: [0, 0.2, -0.16] });
      break;
    case "cat":
      p.add(capsule(0.035, 0.26), coat, { at: [0, 0.08, -0.13], rot: [-1.1, 0, 0] });
      p.add(capsule(0.035, 0.2), coat, { at: [0, 0.3, -0.24], rot: [0.15, 0, 0] });
      p.add(sphere(0.04), tip, { at: [0, 0.42, -0.22] });
      break;
    case "other":
      p.add(sphere(0.08), pattern === "solid" ? coat : mark, { at: [0, 0, -0.03] });
      break;
  }
  return p;
}

/** One diagonal pair of legs, from the pivot at the top of the legs down to the paws. */
function legPair(l: PetLayout, coat: TokenName, paw: TokenName, a: readonly [number, number], b: readonly [number, number], socks: boolean): PartSet {
  const p = new PartSet();
  const len = l.plan.legLen;
  for (const [x, z] of [a, b]) {
    if (len > 0.03) p.add(capsule(PET_LEG_R, len), coat, { at: [x, -(len / 2 + PET_LEG_R), z] });
    p.add(sphere(PET_LEG_R * 1.25), paw, { at: [x, -l.legTop + PET_LEG_R * 0.9, z + 0.02], scale: [1, 0.75, 1.25] });
    // Socks: a soft band above each paw as well as the paw color.
    if (socks) p.add(cylinder(PET_LEG_R * 1.12, PET_LEG_R * 1.18, 0.05), paw, { at: [x, -l.legTop + PET_LEG_R * 2, z] }, { shell: false });
  }
  return p;
}

/** One bat wing (left, +x), hinged at the back; the right wing is its mirror. Rounded with a scalloped lower edge. */
function wingParts(s: 1 | -1): PartSet {
  const p = new PartSet();
  p.add(capsule(0.018, 0.2), "costume-cape-lining", { at: [s * 0.1, 0.05, 0], rot: [0, 0, -s * 1.1] }, { shell: false });
  p.add(sphere(0.1), "costume-bat", { at: [s * 0.1, 0.06, 0], scale: [1.15, 1, 0.14] });
  p.add(sphere(0.085), "costume-bat", { at: [s * 0.2, 0.02, 0], scale: [1, 1, 0.14] });
  for (const [x, y] of [[0.06, -0.07], [0.15, -0.09], [0.24, -0.06]] as const) p.add(sphere(0.062), "costume-bat", { at: [s * x, y, 0], scale: [1, 0.9, 0.14] });
  p.add(sphere(0.026), "costume-cape-lining", { at: [s * 0.255, 0.1, 0] }, { shell: false });
  return p;
}

/** Build one Pet with its rig (and an optional Pet_Costume: collar, wings or hat). */
export function buildPet(type: PetType, look: PetLook, kit: Kit, name = "pet", costumeId?: PetCostumeId): PetFigure {
  const costume = costumeId ?? petCostumeOfLook(look);
  const l = layoutOf(type);
  const coat = coatToken(look.coatColor);
  const mark = patternToken(look.coatColor, look.coatPattern);
  const collar = collarToken(look.collarColor);
  const group = new Group();
  group.name = name;
  group.userData = { look, type, costume };
  const body = new Group();
  body.name = `${name}:body`;
  body.scale.setScalar(l.plan.scale);
  group.add(body);
  const figure = pivot(`${name}:figure`, 0, 0, 0);
  body.add(figure);
  figure.add(bodyParts(type, l, coat, mark, look.coatPattern, collar, costume).build(kit, `${name}:core`, { castShadow: true }));

  const r = l.plan.headR * (type === "other" ? 1.7 : 1);
  const [nx, ny, nz] = l.neck;
  const head = pivot(`${name}:head`, nx, ny, nz);
  const lift = type === "other" ? r * 0.35 : r * 0.75;
  const forward = type === "other" ? r * 0.2 : r * 0.45;
  const headMesh = headParts(type, r, coat, mark, look.coatPattern, costume).build(kit, `${name}:head-mesh`, { castShadow: true });
  headMesh.position.set(0, lift, forward);
  head.add(headMesh);
  const eyes = pivot(`${name}:eyes`, 0, lift + r * 0.12, forward + r * 0.86);
  const eyeParts = new PartSet();
  for (const s of [1, -1]) {
    eyeParts.add(sphere(r * 0.17), "scene-outline", { at: [s * r * 0.36, 0, 0], scale: [1, 1.2, 0.55] }, { shell: false });
    eyeParts.add(sphere(r * 0.06), "color-white", { at: [s * r * 0.36 - r * 0.04, r * 0.06, r * 0.07] }, { shell: false });
  }
  eyes.add(eyeParts.build(kit, `${name}:eyes-mesh`, { castShadow: false, receiveShadow: false }));
  head.add(eyes);
  figure.add(head);

  const tail = pivot(`${name}:tail`, 0, l.bodyY + l.plan.bodyR * 0.45, -l.halfLen * 0.95);
  tail.add(tailParts(type, coat, mark, look.coatPattern).build(kit, `${name}:tail-mesh`, { castShadow: true }));
  figure.add(tail);

  const paw = look.coatPattern === "socks" ? mark : coat;
  const fx = l.plan.bodyR * 0.55;
  const fz = type === "other" ? l.plan.bodyR * 0.45 : l.halfLen * 0.6;
  const socks = look.coatPattern === "socks";
  const legLeft = legPair(l, coat, paw, [fx, fz], [-fx, -fz], socks).build(kit, `${name}:legs-a`, { castShadow: true });
  const legRight = legPair(l, coat, paw, [-fx, fz], [fx, -fz], socks).build(kit, `${name}:legs-b`, { castShadow: true });
  legLeft.position.set(0, l.legTop, 0);
  legRight.position.set(0, l.legTop, 0);
  figure.add(legLeft, legRight);

  let wingLeft: Group | undefined;
  let wingRight: Group | undefined;
  if (costume === "bat-wings") {
    // Two wings hinged on the back, tilted up a little at rest; they flap about the hinge.
    const hingeY = type === "other" ? l.bodyY + l.plan.bodyR * 0.8 : l.bodyY + l.plan.bodyR * 0.78;
    const hingeZ = type === "other" ? -0.02 : -l.halfLen * 0.15;
    for (const s of [1, -1]) {
      const g = wingParts(s as 1 | -1).build(kit, `${name}:wing-${s > 0 ? "left" : "right"}`, { castShadow: true });
      g.position.set(s * 0.04, hingeY, hingeZ);
      g.rotation.set(0, s * 0.3, s * 0.65);
      g.scale.setScalar(1.7);
      figure.add(g);
      if (s > 0) wingLeft = g;
      else wingRight = g;
    }
  }
  const rig = new CharacterRig({ figure, head, eyes, tail, legLeft, legRight, wingLeft, wingRight });
  const earTop = type === "dog" ? r * 0.9 : r * 1.35;
  const hat = costume === "witch-hat" ? r * 1.6 : 0;
  return { group, rig, type, height: (ny + lift + earTop + hat) * l.plan.scale, costume };
}
