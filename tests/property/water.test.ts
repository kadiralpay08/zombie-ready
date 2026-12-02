import { describe, it } from "vitest";
import fc from "fast-check";
import { displayWater, gallonsToUnit, unitToGallons, waterNeedGallons } from "../../src/model/units.ts";
import type { UnitSystem } from "../../src/model/units.ts";

// Requirement 13.9 and 2.4.
describe("water need and unit switching", () => {
  it("water need is survivors × 1 gallon × 3 days and ignores pets", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 20 }), fc.integer({ min: 0, max: 10 }), (survivors, pets) => {
        const need = waterNeedGallons(survivors);
        void pets; // pets are not an input: the guidance gives no pet water quantity
        return need === survivors * 1 * 3;
      }),
      { numRuns: 200 },
    );
  });

  it("switching units any number of times shows the same value when you switch back", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 9999, noNaN: true, noDefaultInfinity: true }),
        fc.constantFrom<UnitSystem>("us", "metric"),
        fc.array(fc.constantFrom<UnitSystem>("us", "metric"), { maxLength: 20 }),
        (stored, first, switches) => {
          // Display reads the stored gallons and never writes them back, so the value
          // shown in the first unit is identical after any sequence of switches.
          const before = displayWater(stored, first);
          for (const unit of switches) displayWater(stored, unit);
          return displayWater(stored, first) === before;
        },
      ),
      { numRuns: 200 },
    );
  });
  it("US to metric and back stays within 0.01 gallon", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 9999, noNaN: true, noDefaultInfinity: true }), (gallons) => {
        const back = unitToGallons(gallonsToUnit(gallons, "metric"), "metric");
        return Math.abs(back - gallons) <= 0.01;
      }),
      { numRuns: 500 },
    );
  });
});