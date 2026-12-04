import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { MIN_SAMPLES, QUALITY_ORDER, SIMPLE_P95_MS, STEP_P95_MS, nextQualityLevel, p95, qualityRank } from "../../src/sim/quality.ts";
import type { QualityLevel } from "../../src/sim/quality.ts";

const level = fc.constantFrom<QualityLevel>(...QUALITY_ORDER);
// Frame times around both thresholds, plus a long tail, in windows below and above 20 samples.
const sample = fc.oneof(
  fc.double({ min: 0.1, max: 1000, noNaN: true, noDefaultInfinity: true }),
  fc.double({ min: 20, max: 50, noNaN: true, noDefaultInfinity: true }),
  fc.constantFrom(STEP_P95_MS, SIMPLE_P95_MS, 16.7, 33.3),
);
const samples = fc.array(sample, { minLength: 0, maxLength: 120 });

describe("Adaptive quality step-down", () => {
  // Feature: showtime, Property 33: Quality step-down is monotonic, bounded and deterministic
  // For all Frame_Sample arrays and Quality_Levels, nextQualityLevel(samples, level) never returns a
  // level higher than level; returns level when fewer than 20 samples are given or their 95th
  // percentile is at most 25 ms; returns medium from high and low from medium when the 95th
  // percentile is above 25 ms; returns simple from low exactly when the 95th percentile is above
  // 40 ms; returns simple from simple; never returns anything outside the four levels; and returns
  // the same level for the same inputs. Applying it repeatedly to the same samples reaches a fixed
  // point within three steps.
  // **Validates: Requirements 56.2, 56.3, 55.17**
  it("Property 33: is monotonic, bounded and deterministic", () => {
    fc.assert(
      fc.property(samples, level, (s, l) => {
        const next = nextQualityLevel(s, l);
        expect(QUALITY_ORDER).toContain(next);
        expect(qualityRank(next)).toBeGreaterThanOrEqual(qualityRank(l));
        // At most one step down per window.
        expect(qualityRank(next) - qualityRank(l)).toBeLessThanOrEqual(1);
        expect(nextQualityLevel([...s], l)).toBe(next);

        const p = p95(s);
        if (l === "simple") expect(next).toBe("simple");
        else if (s.length < MIN_SAMPLES) expect(next).toBe(l);
        else if (l === "low") expect(next).toBe(p > SIMPLE_P95_MS ? "simple" : "low");
        else if (p <= STEP_P95_MS) expect(next).toBe(l);
        else expect(next).toBe(l === "high" ? "medium" : "low");

        // The fixed point within three steps.
        let at: QualityLevel = l;
        for (let i = 0; i < 3; i++) at = nextQualityLevel(s, at);
        expect(nextQualityLevel(s, at)).toBe(at);
      }),
      { numRuns: 500 },
    );
  });

  it("Property 33: the 95th percentile is one of the samples and splits them at 95 percent", () => {
    fc.assert(
      fc.property(fc.array(sample, { minLength: 1, maxLength: 120 }), (s) => {
        const p = p95(s);
        expect(s).toContain(p);
        const atOrBelow = s.filter((x) => x <= p).length;
        expect(atOrBelow).toBeGreaterThanOrEqual(Math.ceil(0.95 * s.length));
        const below = s.filter((x) => x < p).length;
        expect(below).toBeLessThan(Math.ceil(0.95 * s.length));
      }),
      { numRuns: 300 },
    );
  });
});
