// Named constants of the House_3D characters (third-person spec; Showtime Requirement 53.4 as amended
// by the third-person spec): body proportions per Survivor_Type, face offsets, wheelchair, pet and
// ghost sizes. Units are world units at the adult scale. Pure: no DOM, no three. Colors are token
// names only; their values live in src/ui/styles/tokens.css.
import type { PetType, SurvivorType } from "../../../model/household.ts";

/** Body plan of one Survivor_Type, before the overall scale. */
export interface BodyPlan {
  /** Overall scale of the figure (adult = 1). */
  readonly scale: number;
  readonly headR: number;
  readonly bodyR: number;
  /** Straight middle of the torso capsule. */
  readonly bodyLen: number;
  /** Straight middle of a leg capsule. */
  readonly legLen: number;
  /** Straight middle of an arm capsule. */
  readonly armLen: number;
  /** Forward lean at rest, radians (the older adult's gentle stoop). */
  readonly stoop: number;
}

/** Distinct proportions per Survivor_Type, so the silhouettes stay apart in grayscale (Requirement 2.4). */
export const BODY_PLANS: Readonly<Record<SurvivorType, BodyPlan>> = {
  adult: { scale: 1, headR: 0.3, bodyR: 0.27, bodyLen: 0.22, legLen: 0.16, armLen: 0.18, stoop: 0 },
  teen: { scale: 0.94, headR: 0.29, bodyR: 0.235, bodyLen: 0.3, legLen: 0.26, armLen: 0.22, stoop: 0 },
  child: { scale: 0.78, headR: 0.33, bodyR: 0.26, bodyLen: 0.12, legLen: 0.08, armLen: 0.12, stoop: 0 },
  infant: { scale: 0.6, headR: 0.36, bodyR: 0.3, bodyLen: 0.02, legLen: 0.02, armLen: 0.06, stoop: 0 },
  olderAdult: { scale: 0.98, headR: 0.3, bodyR: 0.285, bodyLen: 0.2, legLen: 0.14, armLen: 0.17, stoop: 0.1 },
};

export const LEG_R = 0.09;
export const ARM_R = 0.075;
export const HAND_R = 0.085;
/** Arms hang a little outward at rest (radians). */
export const ARM_SPREAD = 0.3;
/** Seated, the arms rest forward on the armrests (radians). */
export const SEATED_ARM_SWING = 0.55;
export const OUTLINE_NONE = false;

// ---- Face (offsets for a head of radius 0.3; scaled with the head) ----
export const EYE_X = 0.105;
export const EYE_Y = 0.03;
export const EYE_R = 0.058;
export const BROW_Y = 0.15;
export const BROW_LIFT = 0.045;
export const BROW_TILT = 0.4;
export const MOUTH_Y = -0.105;
export const MOUTH_R = 0.075;
/** The silly zombified eyes: one bigger, one smaller. */
export const SILLY_EYE_BIG = 1.28;
export const SILLY_EYE_SMALL = 0.82;

// ---- Wheelchair ----
export const SEAT_TOP = 0.54;
export const WHEEL_R = 0.34;
export const WHEEL_X = 0.37;
export const WHEEL_AXLE_Y = 0.34;
export const WHEEL_AXLE_Z = -0.08;
export const WHEEL_RING_SEGMENTS = 10;
export const CASTER_R = 0.07;

// ---- Pets ----
export interface PetPlan {
  readonly scale: number;
  readonly bodyR: number;
  readonly bodyLen: number;
  readonly headR: number;
  readonly legLen: number;
}
export const PET_PLANS: Readonly<Record<PetType, PetPlan>> = {
  dog: { scale: 1, bodyR: 0.19, bodyLen: 0.32, headR: 0.2, legLen: 0.12 },
  cat: { scale: 0.92, bodyR: 0.16, bodyLen: 0.3, headR: 0.18, legLen: 0.12 },
  other: { scale: 0.9, bodyR: 0.25, bodyLen: 0, headR: 0.1, legLen: 0.02 },
};
export const PET_LEG_R = 0.055;
export const TAIL_WAG = 0.5;
export const TAIL_WAG_MS = 700;

// ---- Wick ----
export const GHOST_BODY_R = 0.32;
export const GHOST_BODY_Y = 0.5;
export const GHOST_OPACITY = 0.84;
export const GHOST_EMISSIVE = 0.55;
export const GHOST_AURA_SCALE = 1.32;
export const GHOST_AURA_OPACITY = 0.16;
export const HEM_WOBBLE = 0.12;
export const HEM_WOBBLE_MS = 1300;

/** The tokens the characters read beyond the Showtime kit list (checked by a unit test). */
export const CHARACTER_TOKENS = ["scene-pants", "scene-shoe", "scene-cuff", "scene-mouth", "scene-pet-nose", "scene-ghost-glow"] as const;
