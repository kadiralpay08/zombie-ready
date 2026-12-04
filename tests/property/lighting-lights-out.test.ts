// Feature: showtime, Property 35: Lights-out Lighting_State numbers
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { THREAT_IDS } from "../../src/model/threat.ts";
import { lightingState } from "../../src/sim/lighting.ts";
import type { LightingInput } from "../../src/sim/lighting.ts";

/**
 * For all hours, Threats, flashlight counts and reduced-motion flags (Dawn_Mix is a function of the
 * hour), comparing lightingState with "Lights out" presented against the same input without it:
 * the ambient after is at most 35 percent of before, every warm light after is 0, the windows
 * after are dark, and the Flashlight_Beam is on after exactly when there is a flashlight, off before.
 *
 * **Validates: Requirements 44.3, 44.4, 44.5, 44.14, 44.15, 44.16, 55.18**
 */
const inputArb: fc.Arbitrary<LightingInput> = fc.record({
  hour: fc.double({ min: 0, max: 72, noNaN: true }),
  lightsOutPresented: fc.constant(false),
  flashlights: fc.integer({ min: 0, max: 6 }),
  threat: fc.constantFrom(...THREAT_IDS),
  fallHour: fc.option(fc.integer({ min: 0, max: 72 }), { nil: null }),
  reduced: fc.boolean(),
  lightning: fc.constant(0),
  warmLightCount: fc.integer({ min: 0, max: 8 }),
});

describe("Property 35: Lights-out Lighting_State numbers", () => {
  it("drops the ambient to 35 percent or less, zeroes the warm lights, darkens windows, beam iff a flashlight", () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const before = lightingState(input);
        const after = lightingState({ ...input, lightsOutPresented: true });
        expect(after.ambient.intensity).toBeLessThanOrEqual(0.35 * before.ambient.intensity + 1e-12);
        expect(after.warmLights).toHaveLength(input.warmLightCount);
        for (const w of after.warmLights) expect(w).toBe(0);
        expect(after.windows).toBe("dark");
        expect(after.flashlightBeam).toBe(input.flashlights >= 1);
        expect(before.flashlightBeam).toBe(false);
      }),
      { numRuns: 200 },
    );
  });
});
