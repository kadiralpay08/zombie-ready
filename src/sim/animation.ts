// Procedural animation timing for the House_3D characters (third-person spec, Requirements 1 and 6).
// Pure: no DOM, no three.js, deterministic. The Character_Rig in src/ui/three/characters applies a
// Pose by object position, rotation and scale only. Every reaction lasts REACTION_MS (600 ms) or
// less, starts with an anticipation of ANTICIPATION_MS (120 ms), follows through and settles into
// the reaction's still pose; nothing loops except the gentle idle loop (breathing, blinking, a glance
// and the zombified wobble). Under reduced motion every character holds its still pose.
import { xorshift32 } from "./seed.ts";

export const REACTION_IDS = ["idle", "cheer", "wince", "shrug", "zombified", "celebrate"] as const;
export type ReactionId = (typeof REACTION_IDS)[number];

/** smile: happy; worried: wince and shrug; cheer: open, cheering; silly: the zombified goofy grin. */
export const MOUTH_SHAPES = ["smile", "worried", "cheer", "silly"] as const;
export type MouthShape = (typeof MOUTH_SHAPES)[number];

/** A limb's offset from its rest angle: swing turns it forward (+) or back, raise lifts it away from the body. */
export interface Limb {
  readonly swing: number;
  readonly raise: number;
}

export interface Pose {
  /** Vertical offset of the whole figure (hop, bob), in world units. */
  readonly lift: number;
  /** Vertical scale of the body: below 1 squashes, above 1 stretches (volume is kept by the rig). */
  readonly squash: number;
  /** Forward lean of the body, radians. */
  readonly lean: number;
  /** Side tilt of the body, radians. */
  readonly sway: number;
  readonly headYaw: number;
  readonly headPitch: number;
  readonly headRoll: number;
  readonly armLeft: Limb;
  readonly armRight: Limb;
  /** Leg swing, radians, forward positive. */
  readonly legLeft: number;
  readonly legRight: number;
  /** 0 = eyes open, 1 = eyes closed. */
  readonly blink: number;
  /** 0 = level, 1 = lifted high (cheer). */
  readonly browLift: number;
  /** 0 = level, 1 = inner ends up (worried). */
  readonly browTilt: number;
  readonly mouth: MouthShape;
  /** 0 = closed line, 1 = wide open. */
  readonly mouthOpen: number;
}

export interface PoseInput {
  readonly timeMs: number;
  /** Per-member seed, so blinks and glances are not in step. */
  readonly seed: number;
  readonly reaction: ReactionId;
  /** The reaction before this one, blended out while the new one starts (default idle). */
  readonly previous?: ReactionId;
  /** Milliseconds since the reaction started; Infinity when it has long settled. */
  readonly reactionMs: number;
  /** Walk cycle phase, radians (see walkPhaseOf). */
  readonly walkPhase: number;
  /** 0 standing still to 1 walking at full speed. */
  readonly walkAmount: number;
  /** True for a Survivor in a wheelchair: no leg swing, the arms push the hand rims. */
  readonly seated: boolean;
  readonly reduced: boolean;
  /**
   * A still pose that replaces the reaction's held pose (a Night_Action such as "carry water"). The
   * reaction still gives the anticipation and follow-through, so the timing rules of Requirement 6
   * hold for every action, and under reduced motion this pose is shown at once.
   */
  readonly held?: Pose;
  /** Keep the reaction pose for good instead of relaxing to calm after the hold (the lineup sheets). */
  readonly lasting?: boolean;
}

export const REACTION_MS = 600;
export const ANTICIPATION_MS = 120;
/** The held pose has fully blended in by this time, well before REACTION_MS. */
const HOLD_BLEND_MS = 300;
/** A reaction pose that is not a lasting state (cheer, wince, shrug, celebrate) is held this long after its 600 ms, then relaxes to the calm pose (round 3 Requirement 27). */
export const REACTION_HOLD_MS = 1500;
export const RELAX_MS = 800;
const RELAXING: readonly ReactionId[] = ["cheer", "wince", "shrug", "celebrate"];
export const BLINK_MS = 150;
export const BLINK_PERIOD_MS = 3600;
/** Blinks start at least this far from a period edge, so two blinks never touch. */
const BLINK_EDGE_MS = 200;
export const GLANCE_SEGMENT_MS = 2800;
export const GLANCE_TURN_MS = 450;
export const GLANCE_MAX = 0.35;
export const BREATH_MS = 3400;
export const BREATH_SQUASH = 0.015;
export const WOBBLE_MS = 1700;
export const WOBBLE = 0.07;
/** Ambient idle loops pause after this long without input (Showtime Requirement 46.5). */
export const IDLE_PAUSE_MS = 8000;
/** World units walked per full walk cycle (two steps). */
export const STRIDE = 0.9;
/** Exponential damping rate of the follow camera and of Wick's follow, per second. */
export const FOLLOW_DAMPING = 6;

const TAU = Math.PI * 2;
const clamp01 = (t: number): number => (Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** A unit value in [0, 1) from a seed and an index. */
function hash01(seed: number, index: number): number {
  const s = xorshift32(xorshift32(((seed >>> 0) ^ Math.imul(index + 0x632be5ab, 0x9e3779b1)) >>> 0));
  return s / 4294967296;
}

const ACTION_SHAPE = (u: number): number => Math.sin(1.5 * Math.PI * u) * (1 - u) ** 1.5;
/** Peak of ACTION_SHAPE on [0, 1], so the action curve peaks at 1. */
const ACTION_PEAK = (() => {
  let peak = 0;
  for (let i = 0; i <= 1000; i++) peak = Math.max(peak, ACTION_SHAPE(i / 1000));
  return peak;
})();

/**
 * The timing of one reaction: an anticipation bump in the first ANTICIPATION_MS, then the action,
 * which rises to 1, overshoots a little below 0 (follow-through) and is back at exactly 0 at
 * REACTION_MS. Both parts are 0 before 0 ms and from REACTION_MS on.
 */
export function reactionCurve(ms: number): { readonly anticipation: number; readonly action: number } {
  if (!(ms >= 0) || ms >= REACTION_MS) return { anticipation: 0, action: 0 };
  const anticipation = ms < ANTICIPATION_MS ? Math.sin((Math.PI * ms) / ANTICIPATION_MS) : 0;
  const action = ms < ANTICIPATION_MS ? 0 : ACTION_SHAPE((ms - ANTICIPATION_MS) / (REACTION_MS - ANTICIPATION_MS)) / ACTION_PEAK;
  return { anticipation, action };
}

/** Walk cycle phase for a distance walked. */
export function walkPhaseOf(distance: number): number {
  return Number.isFinite(distance) ? ((distance / STRIDE) * TAU) % TAU : 0;
}

/** How closed the eyes are at a time: a short blink once per BLINK_PERIOD_MS, placed by the seed. */
export function blinkAt(timeMs: number, seed: number): number {
  if (!Number.isFinite(timeMs)) return 0;
  const n = Math.floor(timeMs / BLINK_PERIOD_MS);
  const offset = BLINK_EDGE_MS + hash01(seed, n) * (BLINK_PERIOD_MS - 2 * BLINK_EDGE_MS - BLINK_MS);
  const local = timeMs - n * BLINK_PERIOD_MS - offset;
  return local > 0 && local < BLINK_MS ? Math.sin((Math.PI * local) / BLINK_MS) : 0;
}

/** Glance target of one segment: about half the segments look straight ahead. */
function glanceTarget(seed: number, n: number): number {
  if (hash01(seed ^ 0x51ed, n) < 0.45) return 0;
  return (hash01(seed ^ 0x7a11, n) * 2 - 1) * GLANCE_MAX;
}

/** Head yaw of the idle glance at a time: eases from one segment's target to the next. */
export function glanceAt(timeMs: number, seed: number): number {
  if (!Number.isFinite(timeMs)) return 0;
  const n = Math.floor(timeMs / GLANCE_SEGMENT_MS);
  const local = timeMs - n * GLANCE_SEGMENT_MS;
  return lerp(glanceTarget(seed, n - 1), glanceTarget(seed, n), smooth(local / GLANCE_TURN_MS));
}

/** Exponential damping of `current` toward `target` over `dtMs` at `lambda` per second. */
export function damp(current: number, target: number, lambda: number, dtMs: number): number {
  if (!(dtMs > 0) || !(lambda > 0)) return current;
  return target + (current - target) * Math.exp((-lambda * dtMs) / 1000);
}

/** Wick's gentle bob, in world units (the one looping motion art direction allows). */
export function bobAt(timeMs: number, seed: number): number {
  return Number.isFinite(timeMs) ? 0.06 * Math.sin((TAU * timeMs) / 2400 + hash01(seed, 7) * TAU) : 0;
}

// ---- Costume motion (third-person Requirement 18) ----
/** Largest sway of a cape or tail at rest, radians, on each axis. */
export const DRAPE_SWAY = 0.06;
/** How far a cape swings back while walking at full speed, radians. */
export const DRAPE_WALK_SWING = 0.35;
export const DRAPE_SWAY_X_MS = 2300;
export const DRAPE_SWAY_Z_MS = 2900;
/** Largest flap of the pet bat wings, radians, and its period. */
export const WING_FLAP = 0.3;
export const WING_FLAP_MS = 1600;

/**
 * The turn of a Drape (cape or tail) about its pivot: `x` swings it back (positive) and forward,
 * `z` tilts it to the side. A slow sway at rest, a swing back while walking with a small step bounce,
 * and exactly 0 under reduced motion, so the costume holds one still pose.
 */
export function drapeSwayAt(timeMs: number, seed: number, walkAmount: number, reduced: boolean): { readonly x: number; readonly z: number } {
  if (reduced || !Number.isFinite(timeMs)) return { x: 0, z: 0 };
  const w = clamp01(walkAmount);
  const px = hash01(seed, 11) * TAU;
  const pz = hash01(seed, 13) * TAU;
  const rest = 1 - 0.5 * w;
  return {
    x: DRAPE_SWAY * rest * Math.sin((TAU * timeMs) / DRAPE_SWAY_X_MS + px) + DRAPE_WALK_SWING * w * (0.85 + 0.15 * Math.sin((TAU * timeMs) / 420 + px)),
    z: DRAPE_SWAY * rest * Math.sin((TAU * timeMs) / DRAPE_SWAY_Z_MS + pz),
  };
}

/** The flap of a pet's bat wings, radians (up positive), 0 under reduced motion. */
export function wingFlapAt(timeMs: number, seed: number, reduced: boolean): number {
  if (reduced || !Number.isFinite(timeMs)) return 0;
  return WING_FLAP * (0.5 + 0.5 * Math.sin((TAU * timeMs) / WING_FLAP_MS + hash01(seed, 17) * TAU));
}

const LIMB_REST: Limb = { swing: 0, raise: 0 };

export const REST_POSE: Pose = {
  lift: 0,
  squash: 1,
  lean: 0,
  sway: 0,
  headYaw: 0,
  headPitch: 0,
  headRoll: 0,
  armLeft: LIMB_REST,
  armRight: LIMB_REST,
  legLeft: 0,
  legRight: 0,
  blink: 0,
  browLift: 0,
  browTilt: 0,
  mouth: "smile",
  mouthOpen: 0,
};

/** The still pose each reaction settles into, and the pose reduced motion shows at once. */
export function heldPose(reaction: ReactionId, seated = false): Pose {
  switch (reaction) {
    case "idle":
      return REST_POSE;
    case "cheer":
      return { ...REST_POSE, armLeft: { swing: 0.1, raise: 2.3 }, armRight: { swing: 0.1, raise: 2.3 }, headPitch: -0.12, browLift: 1, mouth: "cheer", mouthOpen: 0.75 };
    case "celebrate":
      return { ...REST_POSE, armLeft: { swing: 0.2, raise: 2.6 }, armRight: { swing: 0.2, raise: 2.6 }, headPitch: -0.18, headRoll: 0.08, browLift: 1, mouth: "cheer", mouthOpen: 1 };
    case "wince":
      return { ...REST_POSE, squash: 0.97, armLeft: { swing: 0.6, raise: -0.2 }, armRight: { swing: 0.6, raise: -0.2 }, headPitch: 0.14, browTilt: 1, mouth: "worried", mouthOpen: 0.25 };
    case "shrug":
      return { ...REST_POSE, armLeft: { swing: 0.35, raise: 0.85 }, armRight: { swing: 0.35, raise: 0.85 }, headRoll: 0.14, browLift: 0.5, browTilt: 0.6, mouth: "worried", mouthOpen: 0.1 };
    case "zombified":
      // Droopy arms straight out in front, a tilted head and the goofy grin. No wound, no gore.
      return { ...REST_POSE, lean: seated ? 0.04 : 0.08, armLeft: { swing: 1.35, raise: 0.08 }, armRight: { swing: 1.25, raise: 0.12 }, headRoll: 0.22, headPitch: 0.06, mouth: "silly", mouthOpen: 0.6 };
  }
}

const mixLimb = (a: Limb, b: Limb, t: number): Limb => ({ swing: lerp(a.swing, b.swing, t), raise: lerp(a.raise, b.raise, t) });

function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    lift: lerp(a.lift, b.lift, t),
    squash: lerp(a.squash, b.squash, t),
    lean: lerp(a.lean, b.lean, t),
    sway: lerp(a.sway, b.sway, t),
    headYaw: lerp(a.headYaw, b.headYaw, t),
    headPitch: lerp(a.headPitch, b.headPitch, t),
    headRoll: lerp(a.headRoll, b.headRoll, t),
    armLeft: mixLimb(a.armLeft, b.armLeft, t),
    armRight: mixLimb(a.armRight, b.armRight, t),
    legLeft: lerp(a.legLeft, b.legLeft, t),
    legRight: lerp(a.legRight, b.legRight, t),
    blink: lerp(a.blink, b.blink, t),
    browLift: lerp(a.browLift, b.browLift, t),
    browTilt: lerp(a.browTilt, b.browTilt, t),
    mouth: t < 0.5 ? a.mouth : b.mouth,
    mouthOpen: lerp(a.mouthOpen, b.mouthOpen, t),
  };
}

/** The transient part of a reaction: squash on the anticipation, then a hop, a flinch or a wobble. */
function reactionMotion(pose: Pose, reaction: ReactionId, ms: number): Pose {
  const { anticipation: a, action: k } = reactionCurve(ms);
  if (a === 0 && k === 0) return pose;
  let p: Pose = { ...pose, squash: pose.squash - 0.08 * a, lift: pose.lift - 0.03 * a };
  switch (reaction) {
    case "cheer":
    case "celebrate": {
      const up = Math.max(0, k);
      p = { ...p, lift: p.lift + (reaction === "celebrate" ? 0.3 : 0.22) * up, squash: p.squash + 0.1 * k };
      p = { ...p, armLeft: { ...p.armLeft, raise: p.armLeft.raise + 0.3 * k }, armRight: { ...p.armRight, raise: p.armRight.raise + 0.3 * k } };
      break;
    }
    case "wince":
      p = { ...p, squash: p.squash - 0.06 * k, headPitch: p.headPitch + 0.15 * k, sway: p.sway + 0.05 * k };
      break;
    case "shrug":
      p = { ...p, lift: p.lift + 0.06 * Math.max(0, k), headRoll: p.headRoll + 0.1 * k };
      break;
    case "zombified":
      p = { ...p, sway: p.sway + 0.2 * k, headRoll: p.headRoll + 0.15 * k, squash: p.squash - 0.04 * k };
      break;
    case "idle":
      break;
  }
  return p;
}

/** Arm and leg swing, bob and lean of the walk cycle (or the zombie shuffle, or the wheelchair push). */
function walkMotion(pose: Pose, input: PoseInput): Pose {
  const w = clamp01(input.walkAmount);
  if (w === 0) return pose;
  const s = Math.sin(input.walkPhase);
  const c = Math.abs(Math.cos(input.walkPhase));
  const add = (l: Limb, swing: number): Limb => ({ swing: l.swing + swing, raise: l.raise });
  if (input.seated) {
    // Both hands push the hand rims together.
    const push = w * (-0.3 + 0.35 * s);
    return { ...pose, lean: pose.lean + 0.06 * w, armLeft: add(pose.armLeft, push), armRight: add(pose.armRight, push) };
  }
  if (input.reaction === "zombified") {
    // The silly zombie shuffle: short stiff steps, arms stay out front, a big side wobble.
    return {
      ...pose,
      legLeft: 0.25 * w * s,
      legRight: -0.25 * w * s,
      armLeft: add(pose.armLeft, 0.1 * w * s),
      armRight: add(pose.armRight, -0.1 * w * s),
      sway: pose.sway + 0.12 * w * s,
      headRoll: pose.headRoll + 0.08 * w * s,
      lift: pose.lift + 0.02 * w * c,
    };
  }
  return {
    ...pose,
    legLeft: 0.6 * w * s,
    legRight: -0.6 * w * s,
    armLeft: add(pose.armLeft, -0.5 * w * s),
    armRight: add(pose.armRight, 0.5 * w * s),
    lift: pose.lift + 0.05 * w * c,
    lean: pose.lean + 0.06 * w,
    sway: pose.sway + 0.03 * w * s,
  };
}

/**
 * How one member idles (round 3 Requirement 27.1): the breath rate, the slow weight shift and its
 * phase differ per seed, so a family never moves in step. Pure.
 */
export function idleVariant(seed: number): { readonly breathMs: number; readonly shiftMs: number; readonly shiftPhase: number; readonly breathPhase: number } {
  return {
    breathMs: BREATH_MS * (0.85 + 0.35 * hash01(seed, 5)),
    shiftMs: 5200 + 4200 * hash01(seed, 21),
    shiftPhase: hash01(seed, 22) * TAU,
    breathPhase: hash01(seed, 3) * TAU,
  };
}

/** Largest sideways weight shift of the calm idle, radians of sway. */
export const WEIGHT_SHIFT = 0.025;

/** Breathing, blinking, the glance, small weight shifts and the zombified wobble. */
function idleMotion(pose: Pose, input: PoseInput): Pose {
  const t = input.timeMs;
  const v = idleVariant(input.seed);
  const breath = 1 + BREATH_SQUASH * Math.sin((TAU * t) / v.breathMs + v.breathPhase);
  const looking = clamp01(1 - input.walkAmount);
  let p: Pose = {
    ...pose,
    squash: pose.squash * breath,
    blink: Math.max(pose.blink, blinkAt(t, input.seed)),
    headYaw: pose.headYaw + glanceAt(t, input.seed) * looking,
    sway: pose.sway + WEIGHT_SHIFT * looking * Math.sin((TAU * t) / v.shiftMs + v.shiftPhase),
  };
  if (input.reaction === "zombified") p = { ...p, sway: p.sway + WOBBLE * Math.sin((TAU * t) / WOBBLE_MS) };
  return p;
}

/**
 * The Pose at one moment. With reduced motion it is the reaction's still pose at every time.
 * Otherwise it is the held pose blended in from the previous reaction, plus the reaction's
 * transient motion, the walk cycle and the idle loop.
 */
export function poseAt(input: PoseInput): Pose {
  const target = input.held ?? heldPose(input.reaction, input.seated);
  if (input.reduced) return target;
  const ms = Number.isNaN(input.reactionMs) ? Infinity : Math.max(0, input.reactionMs);
  const hold = smooth((ms - ANTICIPATION_MS) / HOLD_BLEND_MS);
  const from = heldPose(input.previous ?? "idle", input.seated);
  let pose = hold >= 1 ? target : mixPose(from, target, hold);
  if (input.held === undefined && input.lasting !== true && RELAXING.includes(input.reaction)) {
    const relax = smooth((ms - REACTION_MS - REACTION_HOLD_MS) / RELAX_MS);
    if (relax > 0) pose = mixPose(pose, REST_POSE, relax);
  }
  pose = reactionMotion(pose, input.reaction, ms);
  pose = walkMotion(pose, input);
  return idleMotion(pose, input);
}
