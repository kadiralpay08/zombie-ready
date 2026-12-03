import { describe, expect, it } from "vitest";
import { emptyInventory, setCount, setHas, setWaterGallons } from "../../../src/model/inventory.ts";
import { buildAutopsy } from "../../../src/sim/autopsy.ts";
import { runSimulation } from "../../../src/sim/engine.ts";
import { applyFix, applyFixes, formatChange, missingParts } from "../../../src/sim/fixes.ts";
import type { RunSummary } from "../../../src/sim/fixes.ts";
import { balanceFamily, catalogs, fullyPrepared, household, input, strings } from "../../helpers/sim-fixtures.ts";

const ev = (id: string) => catalogs.events.find((e) => e.id === id)!;

describe("autopsy", () => {
  const i = input(balanceFamily(), "hurricane");
  const result = runSimulation(i, catalogs);
  const autopsy = buildAutopsy(result, i, catalogs.events);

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
    expect(autopsy.find((a) => a.eventId === "the-taps-run-dry")?.missing).toEqual([{ kind: "water", gallons: 12, haveGallons: 0 }]);
    expect(autopsy.find((a) => a.eventId === "lights-out")?.missing).toEqual([
      { kind: "perSurvivor", id: "flashlights", amount: 4, have: 0 },
      { kind: "item", id: "extraBatteries" },
    ]);
  });

  it("shows only the part that is missing", () => {
    const base = input(household(["adult", "adult"]), "powerOutage");
    const food = { ...base, inventory: setCount(base.inventory, "daysOfFood", 3) };
    expect(missingParts(food, ev("dinner-in-the-dark"))).toEqual([{ kind: "item", id: "canOpener" }]);
    const lights = { ...base, inventory: setCount(base.inventory, "flashlights", 2) };
    expect(missingParts(lights, ev("lights-out"))).toEqual([{ kind: "item", id: "extraBatteries" }]);
    const water = { ...base, inventory: setWaterGallons(setHas(base.inventory, "radio", true), 6) };
    expect(missingParts(water, ev("the-taps-run-dry"))).toEqual([]);
    expect(missingParts(water, ev("the-warning"))).toEqual([{ kind: "plan", id: "emergencyAlertsOn" }]);
  });

  it("asks for a refrigerated-medicine plan only when the medication needs refrigeration", () => {
    const daily = input(household([{ type: "adult", flags: { takesMedication: true } }]), "powerOutage");
    expect(missingParts(daily, ev("medicine-check"))).toEqual([{ kind: "item", id: "medicationPlanConfirmed" }]);
    const cold = input(household([{ type: "adult", flags: { medicationNeedsRefrigeration: true } }]), "powerOutage");
    expect(missingParts(cold, ev("medicine-check")).map((p) => p.kind === "item" && p.id)).toEqual([
      "medicationPlanConfirmed",
      "refrigeratedMedicinePlanConfirmed",
    ]);
  });

  it("marks medical fixes and sends people to a provider", () => {
    const h = household([{ type: "adult", flags: { takesMedication: true } }]);
    const r = buildAutopsy(runSimulation(input(h, "powerOutage"), catalogs), input(h, "powerOutage"), catalogs.events);
    const med = r.find((a) => a.eventId === "medicine-check")!;
    expect(med.medical).toBe(true);
    expect(strings[med.fixTextKey]).toMatch(/doctor|pharmacist|medical provider/);
  });

  it("is empty for a fully prepared household", () => {
    const p = fullyPrepared(balanceFamily(), "hurricane");
    expect(buildAutopsy(runSimulation(p, catalogs), p, catalogs.events)).toEqual([]);
  });
});

describe("fixes", () => {
  it("applying every autopsy fix reaches dawn", () => {
    const i = input(balanceFamily(), "hurricane");
    const ids = buildAutopsy(runSimulation(i, catalogs), i, catalogs.events).map((a) => a.eventId);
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

  it("formats the replay change so every fix visibly matters", () => {
    const templates = {
      hours: strings["change.hours"]!,
      meterAtDawn: strings["change.meterAtDawn"]!,
      lessDamage: strings["change.lessDamage"]!,
      moreDamage: strings["change.moreDamage"]!,
    };
    const run = (hoursSurvived: number, outcome: "zombified" | "dawn", finalMeter: number, totalDamage: number): RunSummary => ({
      hoursSurvived,
      outcome,
      finalMeter,
      totalDamage,
    });
    expect(formatChange(run(14, "zombified", 0, 200), run(50, "zombified", 0, 150), templates)).toBe("+36 hours");
    expect(formatChange(run(50, "zombified", 0, 150), run(46, "zombified", 0, 160), templates)).toBe("-4 hours");
    expect(formatChange(run(72, "dawn", 60, 40), run(72, "dawn", 75, 25), templates)).toBe("+0 hours, +15 meter at dawn");
    expect(formatChange(run(14, "zombified", 0, 200), run(14, "zombified", 0, 167), templates)).toBe("+0 hours, 33 less damage overall");
    expect(formatChange(run(30, "zombified", 0, 99), run(30, "zombified", 0, 99), templates)).toBe("+0 hours");
  });
});