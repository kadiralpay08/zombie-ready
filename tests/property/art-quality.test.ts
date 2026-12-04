import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { QUALITY_LEVELS, postSettings } from "../../src/ui/three/art/quality.ts";

const RUNS = { numRuns: 300 };
const width = fc.integer({ min: 200, max: 4000 });
const cost = (s: ReturnType<typeof postSettings>): number => (s.post ? 1 + s.bloomScale * s.bloomScale + (s.fxaa ? 0.1 : 0) : 0);

describe("art-pass quality settings", () => {
  // Feature: art-pass, Property 4: a lower Quality_Level never costs more post-processing
  // For all widths and pairs of Quality_Levels, the lower level's Post_Pipeline is off or has a
  // bloom resolution and strength no higher than the higher level's.
  // **Validates: Requirements 8.1 to 8.3, 9.2**
  it("Property 4: lower levels never cost more", () => {
    fc.assert(
      fc.property(width, fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 3 }), (w, a, b) => {
        const [hi, lo] = a <= b ? [a, b] : [b, a];
        const high = postSettings(QUALITY_LEVELS[hi] ?? "high", w);
        const low = postSettings(QUALITY_LEVELS[lo] ?? "low", w);
        expect(cost(low)).toBeLessThanOrEqual(cost(high));
        expect(low.bloomStrength).toBeLessThanOrEqual(high.bloomStrength);
      }),
      RUNS,
    );
  });

  // Feature: art-pass, Property 5: post-processing is off at low and simple
  // For all widths, the low and simple levels run no Post_Pipeline pass.
  // **Validates: Requirements 8.3**
  it("Property 5: off at low and simple", () => {
    fc.assert(
      fc.property(width, fc.constantFrom("low" as const, "simple" as const), (w, level) => {
        expect(postSettings(level, w)).toEqual({ post: false, bloomScale: 0, bloomStrength: 0, fxaa: false });
      }),
      RUNS,
    );
  });
});
