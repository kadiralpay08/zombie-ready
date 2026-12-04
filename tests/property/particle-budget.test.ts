import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { particleBudget, PARTICLE_BUDGET } from "../../src/sim/weather.ts";
import type { BudgetQuality, BudgetRenderer } from "../../src/sim/weather.ts";

const width = fc.oneof(
  fc.integer({ min: 1, max: 4000 }),
  fc.constantFrom(480, 481),
  fc.double({ min: 1, max: 4000, noNaN: true }),
);
const level = fc.constantFrom<BudgetQuality>("high", "medium", "low");
const flatRenderer = fc.constantFrom<BudgetRenderer>("simple", "iso");

describe("Particle budget", () => {
  // Feature: showtime, Property 34: Particle budget by renderer and Quality_Level
  // For all widths and Quality_Levels, the 3D budget is 600 above 480 px and 250 at or below at
  // high, half of that (rounded down) at medium and low; the Simple and Iso budgets are 60 and 30
  // at every level; the Simple budget is never above the 3D budget; and every budget is
  // nondecreasing from the narrow to the wide width class.
  // **Validates: Requirements 11.11, 15.3, 44.10, 47.5, 56.4, 29.11, 55.1**
  it("Property 34: budget by renderer, width and Quality_Level", () => {
    fc.assert(
      fc.property(width, level, flatRenderer, (w, q, flat) => {
        const wide = w > 480;
        const high = particleBudget("3d", w, "high");
        expect(high).toBe(wide ? 600 : 250);
        expect(particleBudget("3d", w)).toBe(high);
        const budget3d = particleBudget("3d", w, q);
        expect(budget3d).toBe(q === "high" ? high : Math.floor(high / 2));
        expect(Number.isInteger(budget3d)).toBe(true);

        const simple = particleBudget(flat, w, q);
        expect(simple).toBe(wide ? 60 : 30);
        expect(PARTICLE_BUDGET(w)).toBe(simple);
        expect(simple).toBeLessThanOrEqual(budget3d);

        // Width class monotonic: a wider viewport never lowers a budget.
        for (const r of ["3d", "simple", "iso"] as const) {
          expect(particleBudget(r, 390, q)).toBeLessThanOrEqual(particleBudget(r, w, q));
          expect(particleBudget(r, w, q)).toBeLessThanOrEqual(particleBudget(r, 1280, q));
        }
      }),
      { numRuns: 300 },
    );
  });

  it("Property 34: lower Quality_Levels never raise the 3D budget", () => {
    fc.assert(
      fc.property(width, fc.integer({ min: 0, max: 4000 }), (w, extra) => {
        const order: readonly BudgetQuality[] = ["high", "medium", "low"];
        for (let i = 1; i < order.length; i++) {
          expect(particleBudget("3d", w, order[i])).toBeLessThanOrEqual(particleBudget("3d", w, order[i - 1]));
        }
        for (const q of order) {
          for (const r of ["3d", "simple", "iso"] as const) expect(particleBudget(r, w + extra, q)).toBeGreaterThanOrEqual(particleBudget(r, w, q));
        }
      }),
      { numRuns: 200 },
    );
  });
});
