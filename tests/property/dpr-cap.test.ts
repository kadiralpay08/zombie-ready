import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { dprCap } from "../../src/sim/camera.ts";

const dpr = fc.double({ min: 0.25, max: 8, noNaN: true, noDefaultInfinity: true });
const width = fc.oneof(fc.integer({ min: 200, max: 4000 }), fc.integer({ min: 470, max: 490 }));

describe("DPR cap", () => {
  // Feature: showtime, Property 27: DPR cap follows the width rule
  // For all device pixel ratios and widths, dprCap equals the smaller of the device pixel ratio and
  // the width's cap, is at most 2, is at most 1.5 at widths of 480 CSS pixels or less, and is
  // nondecreasing in the device pixel ratio.
  // **Validates: Requirements 46.7, 55.1**
  it("Property 27: follows the width rule and is nondecreasing in the pixel ratio", () => {
    fc.assert(
      fc.property(dpr, dpr, width, (a, b, w) => {
        const cap = w > 480 ? 2 : 1.5;
        const value = dprCap(a, w);
        expect(value).toBe(Math.min(a, cap));
        expect(value).toBeLessThanOrEqual(2);
        if (w <= 480) expect(value).toBeLessThanOrEqual(1.5);
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(dprCap(lo, w)).toBeLessThanOrEqual(dprCap(hi, w));
      }),
      { numRuns: 300 },
    );
  });
});
