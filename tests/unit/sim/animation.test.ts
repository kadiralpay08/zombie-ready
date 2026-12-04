import { describe, expect, it } from "vitest";
import {
  REACTION_HOLD_MS,
  RELAX_MS,
  WEIGHT_SHIFT,
  idleVariant,
  ANTICIPATION_MS,
  DRAPE_SWAY,
  DRAPE_WALK_SWING,
  WING_FLAP,
  drapeSwayAt,
  wingFlapAt,
  REACTION_IDS,
  REACTION_MS,
  REST_POSE,
  blinkAt,
  damp,
  glanceAt,
  heldPose,
  poseAt,
  reactionCurve,
  walkPhaseOf,
} from "../../../src/sim/animation.ts";
import type { PoseInput } from "../../../src/sim/animation.ts";

const base: PoseInput = { timeMs: 0, seed: 11, reaction: "idle", reactionMs: Infinity, walkPhase: 0, walkAmount: 0, seated: false, reduced: false };

describe("Pose_Function (third-person Requirements 1 and 6)", () => {
  it("gives each reaction its Mouth_Shape (Requirement 1.2)", () => {
    const mouth = (reaction: PoseInput["reaction"]) => poseAt({ ...base, reaction, reactionMs: 1000 }).mouth;
    expect(mouth("idle")).toBe("smile");
    expect(mouth("cheer")).toBe("cheer");
    expect(mouth("celebrate")).toBe("cheer");
    expect(mouth("wince")).toBe("worried");
    expect(mouth("shrug")).toBe("worried");
    expect(mouth("zombified")).toBe("silly");
  });

  it("relaxes cheer, wince, shrug and celebrate to the calm pose after the hold, and keeps zombified (round 3 Requirement 27)", () => {
    const late = (reaction: PoseInput["reaction"], ms: number) => poseAt({ ...base, reaction, reactionMs: ms });
    for (const r of ["cheer", "wince", "shrug", "celebrate"] as const) {
      expect(late(r, 1000).armLeft.raise, r).toBe(heldPose(r).armLeft.raise);
      const calm = late(r, REACTION_MS + REACTION_HOLD_MS + RELAX_MS);
      expect(calm.mouth, r).toBe("smile");
      expect(calm.armLeft.raise, r).toBe(0);
      expect(calm.browTilt, r).toBe(0);
    }
    expect(late("zombified", 60_000).mouth).toBe("silly");
  });

  it("idles differently per member: breath rate, weight shift and phase follow the seed (round 3 Requirement 27.1)", () => {
    const seeds = [1, 2, 3, 4, 5, 6];
    const variants = seeds.map((s) => idleVariant(s));
    expect(new Set(variants.map((v) => v.breathMs.toFixed(0))).size).toBeGreaterThan(3);
    expect(new Set(variants.map((v) => v.shiftMs.toFixed(0))).size).toBeGreaterThan(3);
    const poses = seeds.map((s) => poseAt({ ...base, seed: s, reaction: "idle", reactionMs: Infinity, timeMs: 7777 }));
    expect(new Set(poses.map((p) => p.squash.toFixed(5))).size).toBeGreaterThan(3);
    for (const p of poses) {
      expect(Math.abs(p.sway)).toBeLessThanOrEqual(WEIGHT_SHIFT + 1e-9);
      expect(p.mouth).toBe("smile");
      expect(p.armLeft.raise).toBe(0);
      expect(p.browTilt).toBe(0);
    }
  });

  it("lifts the brows for cheer and tilts them for wince (Requirement 1.4)", () => {
    expect(heldPose("cheer").browLift).toBeGreaterThan(0.5);
    expect(heldPose("wince").browTilt).toBeGreaterThan(0.5);
    expect(heldPose("idle").browTilt).toBe(0);
    expect(heldPose("zombified").browTilt).toBe(0);
  });

  it("settles into the still poses of Requirement 6.5", () => {
    expect(heldPose("cheer").armLeft.raise).toBeGreaterThan(2);
    expect(heldPose("celebrate").armRight.raise).toBeGreaterThan(2);
    expect(heldPose("wince").armLeft.raise).toBeLessThan(0);
    expect(heldPose("shrug").armLeft.raise).toBeGreaterThan(0.5);
    expect(heldPose("zombified").armLeft.swing).toBeGreaterThan(1);
    expect(heldPose("idle")).toEqual(REST_POSE);
  });

  it("squashes in the anticipation and hops in the cheer", () => {
    const antic = poseAt({ ...base, reaction: "cheer", reactionMs: ANTICIPATION_MS / 2, timeMs: 0 });
    expect(antic.squash).toBeLessThan(1);
    let top = 0;
    for (let ms = 0; ms < REACTION_MS; ms += 10) top = Math.max(top, poseAt({ ...base, reaction: "cheer", reactionMs: ms }).lift);
    expect(top).toBeGreaterThan(0.15);
    expect(poseAt({ ...base, reaction: "cheer", reactionMs: REACTION_MS }).lift).toBeCloseTo(0, 5);
  });

  it("swings arms and legs in opposite phase while walking (Requirement 6.3)", () => {
    const p = poseAt({ ...base, walkPhase: Math.PI / 2, walkAmount: 1 });
    expect(p.legLeft).toBeGreaterThan(0.3);
    expect(p.legRight).toBeLessThan(-0.3);
    expect(Math.sign(p.armLeft.swing)).toBe(-Math.sign(p.legLeft));
  });

  it("walks the zombie shuffle with arms out front and short steps", () => {
    const p = poseAt({ ...base, reaction: "zombified", walkPhase: Math.PI / 2, walkAmount: 1 });
    expect(Math.abs(p.legLeft)).toBeLessThan(0.3);
    expect(p.armLeft.swing).toBeGreaterThan(1);
  });

  it("pushes the hand rims together in a wheelchair, with no leg swing (Requirement 3.2)", () => {
    const p = poseAt({ ...base, seated: true, walkPhase: 1, walkAmount: 1 });
    expect(p.legLeft).toBe(0);
    expect(p.legRight).toBe(0);
    expect(p.armLeft.swing).toBeCloseTo(p.armRight.swing, 10);
  });

  it("holds the same still pose under reduced motion (Requirement 6.6)", () => {
    for (const reaction of REACTION_IDS) {
      const a = poseAt({ ...base, reaction, reduced: true, timeMs: 10, reactionMs: 30, walkAmount: 1, walkPhase: 1 });
      const b = poseAt({ ...base, reaction, reduced: true, timeMs: 99_999, reactionMs: Infinity });
      expect(a).toEqual(b);
      expect(a).toEqual(heldPose(reaction));
    }
  });

  it("times reactions within 600 ms with a short anticipation (Requirement 6.4)", () => {
    expect(reactionCurve(-1)).toEqual({ anticipation: 0, action: 0 });
    expect(reactionCurve(REACTION_MS)).toEqual({ anticipation: 0, action: 0 });
    expect(reactionCurve(60).anticipation).toBeGreaterThan(0.5);
    expect(reactionCurve(200).anticipation).toBe(0);
    let peak = 0;
    let dip = 0;
    for (let ms = 0; ms < REACTION_MS; ms++) {
      peak = Math.max(peak, reactionCurve(ms).action);
      dip = Math.min(dip, reactionCurve(ms).action);
    }
    expect(peak).toBeCloseTo(1, 2);
    expect(dip).toBeLessThan(0); // the follow-through overshoot
  });

  it("blinks, glances and damps deterministically", () => {
    let blinks = 0;
    for (let t = 0; t < 36_000; t += 5) if (blinkAt(t, 3) > 0 && blinkAt(t - 5, 3) === 0) blinks++;
    expect(blinks).toBe(10);
    expect(blinkAt(1234, 5)).toBe(blinkAt(1234, 5));
    expect(Math.abs(glanceAt(5000, 2))).toBeLessThanOrEqual(0.35);
    expect(damp(0, 10, 6, 1000)).toBeGreaterThan(9.9);
    expect(damp(3, 10, 6, 0)).toBe(3);
    expect(walkPhaseOf(0)).toBe(0);
  });
});

describe("costume motion (third-person Requirement 18)", () => {
  it("holds capes, tails and wings still under reduced motion", () => {
    for (const t of [0, 400, 1234, 9999]) {
      expect(drapeSwayAt(t, 3, 0, true)).toEqual({ x: 0, z: 0 });
      expect(drapeSwayAt(t, 3, 1, true)).toEqual({ x: 0, z: 0 });
      expect(wingFlapAt(t, 3, true)).toBe(0);
    }
  });

  it("sways gently at rest, swings back while walking and flaps within limits", () => {
    let moved = false;
    for (let t = 0; t < 6000; t += 37) {
      const rest = drapeSwayAt(t, 5, 0, false);
      expect(Math.abs(rest.x)).toBeLessThanOrEqual(DRAPE_SWAY + 1e-9);
      expect(Math.abs(rest.z)).toBeLessThanOrEqual(DRAPE_SWAY + 1e-9);
      if (Math.abs(rest.x) > 0.01) moved = true;
      const walk = drapeSwayAt(t, 5, 1, false);
      expect(walk.x).toBeGreaterThan(0.2);
      expect(walk.x).toBeLessThanOrEqual(DRAPE_WALK_SWING + DRAPE_SWAY);
      const flap = wingFlapAt(t, 5, false);
      expect(flap).toBeGreaterThanOrEqual(0);
      expect(flap).toBeLessThanOrEqual(WING_FLAP + 1e-9);
    }
    expect(moved).toBe(true);
    expect(drapeSwayAt(700, 9, 0.5, false)).toEqual(drapeSwayAt(700, 9, 0.5, false));
  });
});
