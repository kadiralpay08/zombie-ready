import fc from "fast-check";
import { describe, it, expect } from "vitest";
import { starRating } from "../../src/sim/rating";

// Feature: game-feel, Property 10: Star_Rating thresholds
// **Validates: Requirements 11.2, 11.3, 22.8**
describe("Feature: game-feel, Property 10: Star_Rating thresholds", () => {
  const meter = fc.integer({ min: 1, max: 100 });

  it("matches the thresholds at Dawn and stays within 0..3", () => {
    fc.assert(
      fc.property(meter, (m) => {
        const s = starRating(m, "dawn");
        expect(s).toBe(m === 100 ? 3 : m >= 70 ? 2 : 1);
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(3);
      }),
      { numRuns: 100 },
    );
  });

  it("is monotone non-decreasing in the meter at Dawn", () => {
    fc.assert(
      fc.property(meter, meter, (a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(starRating(lo, "dawn")).toBeLessThanOrEqual(starRating(hi, "dawn"));
      }),
      { numRuns: 100 },
    );
  });

  it("is always 0 when zombified", () => {
    fc.assert(
      fc.property(fc.integer({ min: -10, max: 100 }), (m) => {
        expect(starRating(m, "zombified")).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});
