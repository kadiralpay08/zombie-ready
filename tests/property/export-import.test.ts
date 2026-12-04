import { describe, it } from "vitest";
import fc from "fast-check";
import { HUNT_ANSWERS } from "../../src/sim/hunt.ts";
import { BADGE_IDS } from "../../src/sim/badges.ts";
import { THREAT_IDS } from "../../src/model/threat.ts";
import { STATE_VERSION } from "../../src/services/app-state.ts";
import type { AppState } from "../../src/services/app-state.ts";
import { exportState, importState } from "../../src/services/export-import.ts";
import { householdArb, inventoryArb, planArb } from "./arbitraries.ts";

const noteArb = fc.string({ maxLength: 200, unit: "grapheme" }).filter((s) => [...s].length <= 200);

const stateArb: fc.Arbitrary<AppState> = fc.record({
  v: fc.constant(STATE_VERSION),
  household: householdArb,
  inventory: inventoryArb,
  plan: fc.record({ plan: planArb, meetingPlace: noteArb, outOfAreaContact: noteArb }).map(({ plan, meetingPlace, outOfAreaContact }) => ({
    ...plan,
    notes: { meetingPlace, outOfAreaContact },
  })),
  threat: fc.option(fc.constantFrom(...THREAT_IDS), { nil: null }),
  unitSystem: fc.constantFrom("us" as const, "metric" as const),
  lastResult: fc.option(fc.record({ hoursSurvived: fc.integer({ min: 0, max: 72 }) }), { nil: null }),
  badges: fc.subarray([...BADGE_IDS]).map((a) => [...a].sort()),
  settings: fc.record({ soundOn: fc.boolean(), noTimer: fc.boolean() }),
  hunt: fc.dictionary(fc.constantFrom("water", "flashlight", "radio", "firstAid"), fc.constantFrom(...HUNT_ANSWERS)),
});

// Requirement 9.9 and 13.11.
describe("export and import", () => {
  // Property 11: Extended export/import round trip (game-feel).
  // **Validates: Requirements 12.9, 22.9**
  it("Property 11: a state with Badges and settings comes back equal, and older exports import with defaults", () => {
    fc.assert(
      fc.property(stateArb, (state) => {
        const back = importState(exportState(state));
        if (!back.ok || JSON.stringify(back.state) !== JSON.stringify(state)) return false;
        // An export made before Badges and settings existed has neither field.
        const { badges: _badges, settings: _settings, ...older } = state;
        const old = importState(JSON.stringify(older));
        return old.ok && old.state.badges.length === 0 && !old.state.settings.soundOn && !old.state.settings.noTimer;
      }),
      { numRuns: 200 },
    );
  });

  it("importing the export of any valid state gives back the same state", () => {
    fc.assert(
      fc.property(stateArb, (state) => {
        const back = importState(exportState(state));
        return back.ok && JSON.stringify(back.state) === JSON.stringify(state);
      }),
      { numRuns: 300 },
    );
  });
});