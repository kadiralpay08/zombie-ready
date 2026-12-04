import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { dprCap } from "../../src/sim/camera.ts";
import { qualitySettings } from "../../src/sim/quality.ts";
import type { ThreeQualityLevel } from "../../src/sim/quality.ts";

const width = fc.oneof(fc.integer({ min: 200, max: 4000 }), fc.integer({ min: 470, max: 490 }));
const dpr = fc.oneof(fc.double({ min: 0.25, max: 8, noNaN: true, noDefaultInfinity: true }), fc.constantFrom(1, 1.25, 1.5, 2, 3));
const LEVELS: readonly ThreeQualityLevel[] = ["high", "medium", "low"];

describe("Quality settings", () => {
  // Feature: showtime, Property 39: Lower Quality_Levels never raise rendering cost
  // For all widths and device pixel ratios, along high, medium, low the qualitySettings pixel
  // ratio, shadow map size and Particle budget are each nonincreasing; at medium and low the pixel
  // ratio is at most 1 and the shadow map at most 1024; at low shadows are off; at high the pixel
  // ratio equals dprCap(dpr, width); and point-light shadows are off at every level.
  // **Validates: Requirements 46.7, 47.3, 56.4**
  it("Property 39: lower Quality_Levels never raise rendering cost", () => {
    fc.assert(
      fc.property(width, dpr, (w, d) => {
        const [high, medium, low] = LEVELS.map((l) => qualitySettings(l, w, d));
        if (!high || !medium || !low) throw new Error("missing settings");
        for (const [a, b] of [[high, medium], [medium, low]] as const) {
          expect(b.dpr).toBeLessThanOrEqual(a.dpr);
          expect(b.shadowMap).toBeLessThanOrEqual(a.shadowMap);
          expect(b.particleBudget).toBeLessThanOrEqual(a.particleBudget);
        }
        expect(high.dpr).toBe(dprCap(d, w));
        // Requirement 47.3 at high, 56.4 below.
        expect(high.shadowMap).toBe(w > 480 ? 2048 : 1024);
        expect(high.particleBudget).toBe(w > 480 ? 600 : 250);
        for (const s of [medium, low]) {
          expect(s.dpr).toBeLessThanOrEqual(1);
          expect(s.shadowMap).toBeLessThanOrEqual(1024);
          expect(s.particleBudget).toBe(Math.floor(high.particleBudget / 2));
        }
        expect(high.shadows).toBe(true);
        expect(medium.shadows).toBe(true);
        expect(low.shadows).toBe(false);
        expect(low.shadowMap).toBe(0);
        for (const s of [high, medium, low]) {
          expect(s.pointLightShadows).toBe(false);
          expect(s.dpr).toBeGreaterThan(0);
        }
      }),
      { numRuns: 400 },
    );
  });
});
