import { describe, expect, it } from "vitest";
import { APPLIES_WHEN_IDS, REQUIREMENT_IDS, TIER_CONDITION_IDS } from "../../../src/data/loaders/events.loader.ts";
import { emptyInventory, setCount, setHas, setWaterGallons } from "../../../src/model/inventory.ts";
import { setPlanItem } from "../../../src/model/plan.ts";
import { threatEntry } from "../../../src/sim/engine.ts";
import {
  APPLIES_WHEN,
  REQUIREMENTS,
  TIER_CONDITIONS,
  evacuationMissing,
  eventDamage,
  rawDamage,
  roundHalfUp,
} from "../../../src/sim/scoring.ts";
import { balanceFamily, catalogs, household, input } from "../../helpers/sim-fixtures.ts";

const ev = (id: string) => catalogs.events.find((e) => e.id === id)!;

describe("scoring", () => {
  it("implements every predicate id the catalog may use", () => {
    expect(Object.keys(APPLIES_WHEN).sort()).toEqual([...APPLIES_WHEN_IDS].sort());
    expect(Object.keys(REQUIREMENTS).sort()).toEqual([...REQUIREMENT_IDS].sort());
    expect(Object.keys(TIER_CONDITIONS).sort()).toEqual([...TIER_CONDITION_IDS].sort());
  });

  it("rounds halves up", () => {
    expect([roundHalfUp(22.5), roundHalfUp(32.5), roundHalfUp(25 * 1.3), roundHalfUp(14.49), roundHalfUp(0)]).toEqual([23, 33, 33, 14, 0]);
  });

  it("lights out: 10 with no flashlight, 5 with too few or no batteries, 0 when ready", () => {
    const i = input(household(["adult", "adult"]), "powerOutage");
    const rule = ev("lights-out").damageRule;
    expect(rawDamage(rule, i)).toBe(10);
    const one = { ...i, inventory: setHas(setCount(i.inventory, "flashlights", 1), "extraBatteries", true) };
    expect(rawDamage(rule, one)).toBe(5);
    const twoNoBatteries = { ...i, inventory: setCount(i.inventory, "flashlights", 2) };
    expect(rawDamage(rule, twoNoBatteries)).toBe(5);
    const ready = { ...twoNoBatteries, inventory: setHas(twoNoBatteries.inventory, "extraBatteries", true) };
    expect(rawDamage(rule, ready)).toBe(0);
    expect(REQUIREMENTS.flashlightsAndBatteries(ready)).toBe(true);
  });

  it("dinner in the dark: 20 with under 3 days of food, 10 without a can opener", () => {
    const i = input(household(["adult"]), "powerOutage");
    const rule = ev("dinner-in-the-dark").damageRule;
    expect(rawDamage(rule, i)).toBe(20);
    const food = { ...i, inventory: setCount(i.inventory, "daysOfFood", 3) };
    expect(rawDamage(rule, food)).toBe(10);
    expect(rawDamage(rule, { ...food, inventory: setHas(food.inventory, "canOpener", true) })).toBe(0);
  });

  it("the taps run dry: proportional to the shortfall, 0 at the need, no pet water", () => {
    const i = input(balanceFamily(), "powerOutage");
    const rule = ev("the-taps-run-dry").damageRule;
    expect(rawDamage(rule, i)).toBe(35);
    expect(rawDamage(rule, { ...i, inventory: setWaterGallons(i.inventory, 6) })).toBeCloseTo(17.5);
    expect(rawDamage(rule, { ...i, inventory: setWaterGallons(i.inventory, 12) })).toBe(0);
    expect(rawDamage(rule, { ...i, inventory: setWaterGallons(i.inventory, 50) })).toBe(0);
  });

  it("evacuation: 5 per missing item, pet items only with pets, capped at 25", () => {
    const noPets = input(household(["adult"]), "powerOutage");
    expect(evacuationMissing(noPets)).toBe(5);
    expect(evacuationMissing(input(balanceFamily(), "powerOutage"))).toBe(7);
    expect(rawDamage(ev("evacuation-order").damageRule, input(balanceFamily(), "powerOutage"))).toBe(25);
    let inv = emptyInventory();
    for (const id of ["goBag", "localMaps", "cash", "importantDocuments"] as const) inv = setHas(inv, id, true);
    const ready = { ...noPets, inventory: inv, plan: setPlanItem(noPets.plan, "carHalfFull", true) };
    expect(rawDamage(ev("evacuation-order").damageRule, ready)).toBe(0);
  });

  it("applies the threat multiplier, then rounds; a fixed override replaces the damage", () => {
    const i = input(balanceFamily(), "hurricane");
    expect(eventDamage(ev("evacuation-order"), i, threatEntry(catalogs, "hurricane"), false)).toBe(33);
    expect(eventDamage(ev("the-warning"), i, threatEntry(catalogs, "tornado"), false)).toBe(20);
    expect(eventDamage(ev("bad-air"), i, threatEntry(catalogs, "wildfire"), false)).toBe(25);
    expect(eventDamage(ev("bad-air"), i, threatEntry(catalogs, "wildfire"), true)).toBe(0);
  });
});