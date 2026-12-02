import { describe, expect, it } from "vitest";
import { emptyInventory } from "../../../src/model/inventory.ts";
import { buildAutopsy } from "../../../src/sim/autopsy.ts";
import { runSimulation } from "../../../src/sim/engine.ts";
import { applyFixes } from "../../../src/sim/fixes.ts";
import { balanceFamily, catalogs, input } from "../../helpers/sim-fixtures.ts";

// Balance targets from docs/scenario-brief.md (Requirement 13.12).
// Family: 2 adults, 2 children and a dog, so Water_Need is 12 gallons.
describe("balance targets", () => {
  it("nothing prepared, hurricane: zombified at about hour 14", () => {
    const r = runSimulation(input(balanceFamily(), "hurricane"), catalogs);
    // 100 → 90 (warning) → 75 (scattered) → 65 (lights) → 55 (phone) → 35 (dinner) → 0 (taps run dry)
    expect(r.cardEvents.map((e) => e.meterAfter)).toEqual([90, 75, 65, 55, 35, 0]);
    expect(r.hoursSurvived).toBe(14);
    expect(r.hoursSurvived).toBeGreaterThanOrEqual(13);
    expect(r.hoursSurvived).toBeLessThanOrEqual(15);
  });

  it("the same family with every fix applied survives 72 hours", () => {
    const i = input(balanceFamily(), "hurricane");
    const ids = buildAutopsy(runSimulation(i, catalogs), i.household, catalogs.events).map((a) => a.eventId);
    const r = runSimulation(applyFixes(i, ids, catalogs.events), catalogs);
    expect(r.outcome).toBe("dawn");
    expect(r.hoursSurvived).toBe(72);
  });

  it("only water, food and flashlights, hurricane: zombified on day 2 to 3", () => {
    const inventory = { ...emptyInventory(), waterGallons: 12, daysOfFood: 3, flashlights: 4 };
    const r = runSimulation(input(balanceFamily(), "hurricane", inventory), catalogs);
    // Evacuation order: 7 missing items → min(25, 35) × 1.3 = 32.5 → 33, with 25 left on the meter.
    expect(r.cardEvents.at(-1)).toMatchObject({ eventId: "evacuation-order", roundedDamage: 33, meterAfter: 0 });
    expect(r.hoursSurvived).toBe(36);
    expect(r.hoursSurvived).toBeGreaterThanOrEqual(24);
    expect(r.hoursSurvived).toBeLessThanOrEqual(72);
  });
});