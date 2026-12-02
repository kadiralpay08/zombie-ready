import { describe, expect, it } from "vitest";
import { emptyInventory } from "../../../src/model/inventory.ts";
import { buildAutopsy } from "../../../src/sim/autopsy.ts";
import { runSimulation } from "../../../src/sim/engine.ts";
import { applyFix, applyFixes, formatDelta } from "../../../src/sim/fixes.ts";
import { balanceFamily, catalogs, fullyPrepared, household, input, strings } from "../../helpers/sim-fixtures.ts";

const ev = (id: string) => catalogs.events.find((e) => e.id === id)!;

describe("autopsy", () => {
  const i = input(balanceFamily(), "hurricane");
  const result = runSimulation(i, catalogs);
  const autopsy = buildAutopsy(result, i.household, catalogs.events);

  it("lists every failed event once, including events after death", () => {
    const failed = result.allEvents.filter((e) => !e.passed).map((e) => e.eventId).sort();
    expect(autopsy.map((a) => a.eventId).sort()).toEqual(failed);
    expect(new Set(autopsy.map((a) => a.eventId)).size).toBe(autopsy.length);
  });

  it("sorts by damage, then hour", () => {
    for (let k = 1; k < autopsy.length; k++) {
      const a = autopsy[k - 1]!;
      const b = autopsy[k]!;
      expect(a.roundedDamage > b.roundedDamage || (a.roundedDamage === b.roundedDamage && a.hour <= b.hour)).toBe(true);
    }
    expect(autopsy.slice(0, 2).map((a) => a.eventId)).toEqual(["the-taps-run-dry", "evacuation-order"]);
  });

  it("labels only events after death as 'would have got you later'", () => {
    for (const a of autopsy) expect(a.wouldHaveGotYouLater, a.eventId).toBe(a.hour > 14);
    expect(strings["autopsy.later"]).toBe("would have got you later");
  });

  it("tailors water to survivors × 1 gallon × 3 days, with no pet water", () => {
    expect(autopsy.find((a) => a.eventId === "the-taps-run-dry")?.quantity).toEqual({ kind: "water", gallons: 12 });
    expect(autopsy.find((a) => a.eventId === "lights-out")?.quantity).toEqual({ kind: "count", itemId: "flashlights", amount: 4 });
  });

  it("marks medical fixes and sends people to a provider", () => {
    const h = household([{ type: "adult", flags: { takesMedication: true } }]);
    const r = buildAutopsy(runSimulation(input(h, "powerOutage"), catalogs), h, catalogs.events);
    const med = r.find((a) => a.eventId === "medicine-check")!;
    expect(med.medical).toBe(true);
    expect(strings[med.fixTextKey]).toMatch(/doctor|pharmacist|medical provider/);
  });

  it("is empty for a fully prepared household", () => {
    const p = fullyPrepared(balanceFamily(), "hurricane");
    expect(buildAutopsy(runSimulation(p, catalogs), p.household, catalogs.events)).toEqual([]);
  });
});

describe("fixes", () => {
  it("applying every autopsy fix reaches dawn", () => {
    const i = input(balanceFamily(), "hurricane");
    const ids = buildAutopsy(runSimulation(i, catalogs), i.household, catalogs.events).map((a) => a.eventId);
    const fixed = applyFixes(i, ids, catalogs.events);
    const r = runSimulation(fixed, catalogs);
    expect(r.outcome).toBe("dawn");
    expect(r.allEvents.every((e) => e.passed)).toBe(true);
  });

  it("never lowers a value and is idempotent", () => {
    const i = { ...input(household(["adult"]), "powerOutage"), inventory: { ...emptyInventory(), flashlights: 9, waterGallons: 40, daysOfFood: 7 } };
    const once = applyFixes(i, ["lights-out", "the-taps-run-dry", "dinner-in-the-dark"], catalogs.events);
    expect(once.inventory).toMatchObject({ flashlights: 9, waterGallons: 40, daysOfFood: 7 });
    expect(applyFixes(once, ["lights-out", "the-taps-run-dry", "dinner-in-the-dark"], catalogs.events)).toEqual(once);
  });

  it("sets pet items only for households with pets", () => {
    const solo = applyFix(input(household(["adult"]), "flood"), ev("evacuation-order"));
    expect(solo.inventory.has.petFoodAndWater).toBe(false);
    expect(solo.plan.items.petFriendlyDestination).toBe(false);
    const withDog = applyFix(input(balanceFamily(), "flood"), ev("evacuation-order"));
    expect(withDog.inventory.has.petFoodAndWater).toBe(true);
  });

  it("a medical fix only records the confirmation", () => {
    const i = input(household([{ type: "adult", flags: { takesMedication: true } }]), "powerOutage");
    const after = applyFix(i, ev("medicine-check"));
    expect(after.inventory.has.medicationPlanConfirmed).toBe(true);
    expect({ ...after.inventory, has: { ...after.inventory.has, medicationPlanConfirmed: false } }).toEqual(i.inventory);
    expect(after.plan).toEqual(i.plan);
  });

  it("formats the replay delta", () => {
    const t = strings["replay.delta"]!;
    expect([formatDelta(14, 50, t), formatDelta(50, 46, t), formatDelta(30, 30, t)]).toEqual(["+36 hours", "-4 hours", "+0 hours"]);
  });
});