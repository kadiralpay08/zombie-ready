import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { QUALITY_LEVELS, QUALITY_WINDOW, SLOW_FRAME_MS, observeFrame, startQuality } from "../../src/ui/three/art/quality.ts";
import type { QualityState } from "../../src/ui/three/art/quality.ts";

const RUNS = { numRuns: 300 };
const level = fc.constantFrom(...QUALITY_LEVELS);
const anyInterval = fc.oneof(fc.double({ min: -10, max: 1000, noNaN: true }), fc.constant(Number.NaN), fc.constant(Number.POSITIVE_INFINITY));
const rank = (s: QualityState): number => QUALITY_LEVELS.indexOf(s.level);

describe("Adaptive_Quality", () => {
  // Feature: art-pass, Property 4: the quality level never rises
  // For all starting levels and interval sequences, every step keeps the level a valid
  // Quality_Level that is the same or cheaper than before, and the window holds at most
  // QUALITY_WINDOW intervals.
  // **Validates: Requirements 9.2, 9.3**
  it("Property 4: never rises and stays a valid level", () => {
    fc.assert(
      fc.property(level, fc.array(anyInterval, { maxLength: 400 }), (start, intervals) => {
        let s = startQuality(start);
        for (const ms of intervals) {
          const next = observeFrame(s, ms);
          expect(QUALITY_LEVELS).toContain(next.level);
          expect(rank(next)).toBeGreaterThanOrEqual(rank(s));
          expect(next.window.length).toBeLessThanOrEqual(QUALITY_WINDOW);
          s = next;
        }
      }),
      RUNS,
    );
  });

  // Feature: art-pass, Property 5: fast frames keep the level, slow frames reach low
  // For all starting levels, any number of intervals at or below SLOW_FRAME_MS keeps the level,
  // and 2 * QUALITY_WINDOW slow intervals (21 to 250 ms) bring it down to low.
  // **Validates: Requirements 9.2, 9.3**
  it("Property 5: fast frames never step down; slow frames reach low", () => {
    fc.assert(
      fc.property(level, fc.array(fc.double({ min: 1, max: SLOW_FRAME_MS, noNaN: true }), { maxLength: 300 }), fc.array(fc.double({ min: 21, max: 250, noNaN: true }), { minLength: 2 * QUALITY_WINDOW, maxLength: 3 * QUALITY_WINDOW }), (start, fast, slow) => {
        let s = startQuality(start);
        for (const ms of fast) s = observeFrame(s, ms);
        expect(s.level).toBe(start);
        for (const ms of slow) s = observeFrame(s, ms);
        expect(s.level).toBe("low");
      }),
      RUNS,
    );
  });
});
