import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ANTICIPATION_MS, BLINK_MS, FOLLOW_DAMPING, REACTION_IDS, REACTION_HOLD_MS, REACTION_MS, RELAX_MS, blinkAt, damp, poseAt, reactionCurve } from "../../src/sim/animation.ts";
import type { PoseInput } from "../../src/sim/animation.ts";

const reaction = fc.constantFrom(...REACTION_IDS);
const time = fc.double({ min: 0, max: 1e6, noNaN: true, noDefaultInfinity: true });
const seed = fc.integer({ min: 0, max: 0xffffffff });

describe("animation properties (third-person)", () => {
  // Feature: third-person, Property 4: Reactions are short and settle
  // **Validates: Requirements 6.4, 6.5**
  it("Property 4: reactions last 600 ms or less and settle into the held pose, and the passing ones relax to calm", () => {
    fc.assert(
      fc.property(reaction, fc.option(reaction, { nil: undefined }), fc.double({ min: -1000, max: 5000, noNaN: true }), time, seed, fc.boolean(), (r, prev, ms, t, s, seated) => {
        const c = reactionCurve(ms);
        if (ms < 0 || ms >= REACTION_MS) expect(c).toEqual({ anticipation: 0, action: 0 });
        if (ms >= ANTICIPATION_MS) expect(c.anticipation).toBe(0);
        const input: PoseInput = { timeMs: t, seed: s, reaction: r, previous: prev, reactionMs: Math.max(ms, REACTION_MS + REACTION_HOLD_MS + RELAX_MS), walkPhase: 0, walkAmount: 0, seated, reduced: false };
        expect(poseAt(input)).toEqual(poseAt({ ...input, reactionMs: Infinity }));
      }),
      { numRuns: 200 },
    );
  });

  // Feature: third-person, Property 5: Reduced motion holds a still pose
  // **Validates: Requirements 6.6**
  it("Property 5: under reduced motion the pose does not depend on time, seed or walking", () => {
    fc.assert(
      fc.property(reaction, fc.boolean(), time, time, seed, seed, fc.double({ min: 0, max: 7, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (r, seated, t1, t2, s1, s2, phase, amount) => {
        const a = poseAt({ timeMs: t1, seed: s1, reaction: r, reactionMs: 50, walkPhase: phase, walkAmount: amount, seated, reduced: true });
        const b = poseAt({ timeMs: t2, seed: s2, reaction: r, reactionMs: Infinity, walkPhase: 0, walkAmount: 0, seated, reduced: true });
        expect(a).toEqual(b);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: third-person, Property 6: Blinks are short and seeded
  // **Validates: Requirements 1.3**
  it("Property 6: a blink is in [0, 1], lasts at most 180 ms and is the same for the same seed", () => {
    fc.assert(
      fc.property(seed, fc.integer({ min: 0, max: 1e7 }), (s, start) => {
        // Plain checks in the loop (thousands of samples per case), one assertion at the end.
        let run = 0;
        let longest = 0;
        let bad = 0;
        for (let t = start; t < start + 4000; t += 2) {
          const v = blinkAt(t, s);
          if (!(v >= 0 && v <= 1) || blinkAt(t, s) !== v) bad++;
          run = v > 0 ? run + 2 : 0;
          longest = Math.max(longest, run);
        }
        expect(bad).toBe(0);
        expect(longest).toBeLessThanOrEqual(Math.min(180, BLINK_MS + 2));
      }),
      { numRuns: 100 },
    );
  });

  // Feature: third-person, Property 7: Damping converges
  // **Validates: Requirements 9.1**
  it("Property 7: damping stays between the value and the target and settles within 1 second", () => {
    const v = fc.double({ min: -1000, max: 1000, noNaN: true });
    fc.assert(
      fc.property(v, v, fc.double({ min: 0.01, max: 50, noNaN: true }), fc.double({ min: 0, max: 500, noNaN: true }), (cur, target, lambda, dt) => {
        const next = damp(cur, target, lambda, dt);
        expect(next).toBeGreaterThanOrEqual(Math.min(cur, target) - 1e-9);
        expect(next).toBeLessThanOrEqual(Math.max(cur, target) + 1e-9);
        let x = cur;
        for (let i = 0; i < 63; i++) x = damp(x, target, FOLLOW_DAMPING, 16);
        expect(Math.abs(x - target)).toBeLessThanOrEqual(Math.abs(cur - target) * 0.01 + 1e-9);
      }),
      { numRuns: 200 },
    );
  });
});
