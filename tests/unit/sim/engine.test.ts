import { describe, expect, it } from "vitest";
import { setHas } from "../../../src/model/inventory.ts";
import { runSimulation, totalDamage } from "../../../src/sim/engine.ts";
import { balanceFamily, catalogs, fullyPrepared, household, input } from "../../helpers/sim-fixtures.ts";

describe("runSimulation", () => {
  it("zombifies at the hour the meter reaches 0 and keeps evaluating later events", () => {
    const r = runSimulation(input(balanceFamily(), "hurricane"), catalogs);
    expect(r.outcome).toBe("zombified");
    expect(r.hoursSurvived).toBe(14);
    expect(r.finalMeter).toBe(0);
    expect(r.cardEvents.at(-1)?.eventId).toBe("the-taps-run-dry");
    expect(r.cardEvents.every((e) => !e.isPostDeath)).toBe(true);
    const later = r.allEvents.filter((e) => e.isPostDeath);
    expect(later.length).toBeGreaterThan(0);
    expect(later.every((e) => e.hour >= 14 && e.meterAfter === 0)).toBe(true);
    expect(later.find((e) => e.eventId === "evacuation-order")?.roundedDamage).toBe(33);
  });

  it("never lets the meter go below 0", () => {
    const r = runSimulation(input(household(["infant", { type: "adult", flags: { usesPoweredMedicalDevice: true } }]), "tornado"), catalogs);
    for (const e of r.allEvents) expect(e.meterAfter).toBeGreaterThanOrEqual(0);
  });

  it("a fully prepared household sees dawn with nothing failed", () => {
    const r = runSimulation(fullyPrepared(balanceFamily(), "wildfire"), catalogs);
    expect(r.outcome).toBe("dawn");
    expect(r.hoursSurvived).toBe(72);
    expect(r.finalMeter).toBe(100);
    expect(r.allEvents.every((e) => e.passed)).toBe(true);
    expect(r.cardEvents.at(-1)?.eventId).toBe("dawn");
    expect(totalDamage(r)).toBe(0);
  });

  it("only includes events that apply to the household and threat", () => {
    const solo = runSimulation(input(household(["adult"]), "heatWave"), catalogs).allEvents.map((e) => e.eventId);
    expect(solo).not.toContain("scattered");
    expect(solo).not.toContain("the-hungry-baby");
    expect(solo).not.toContain("hiss-in-the-kitchen");
    expect(solo).not.toContain("bad-air");
    const quake = runSimulation(input(household(["adult", "infant"]), "earthquake"), catalogs).allEvents.map((e) => e.eventId);
    expect(quake).toEqual(expect.arrayContaining(["scattered", "the-hungry-baby", "hiss-in-the-kitchen", "bad-air"]));
  });

  it("orders the two hour-24 events by catalog order", () => {
    const h = household([{ type: "adult", flags: { takesMedication: true, usesPoweredMedicalDevice: true } }]);
    const ids = runSimulation(fullyPrepared(h, "powerOutage"), catalogs).allEvents.filter((e) => e.hour === 24).map((e) => e.eventId);
    expect(ids).toEqual(["medicine-check", "device-down"]);
  });

  it("adds flood's line about flooded roads to the evacuation card", () => {
    const r = runSimulation(fullyPrepared(household(["adult"]), "flood"), catalogs);
    expect(r.allEvents.find((e) => e.eventId === "evacuation-order")?.extraRealLifeLineKey).toBe("threat.flood.evacuation-order.realLife");
  });

  it("the seed changes only the story variant", () => {
    const i = input(balanceFamily(), "hurricane");
    const strip = (r: ReturnType<typeof runSimulation>) => r.allEvents.map(({ storyVariantIndex: _s, ...rest }) => rest);
    const variants = new Set<string>();
    for (const seed of [1, 2, 3, "a", "b"]) {
      const r = runSimulation(i, catalogs, seed);
      expect(strip(r)).toEqual(strip(runSimulation(i, catalogs)));
      variants.add(r.allEvents.map((e) => e.storyVariantIndex).join(""));
    }
    expect(variants.size).toBeGreaterThan(1);
  });

  it("a radio or emergency alerts both pass the warning", () => {
    const base = input(household(["adult"]), "tornado");
    const withRadio = { ...base, inventory: setHas(base.inventory, "radio", true) };
    expect(runSimulation(withRadio, catalogs).allEvents[0]).toMatchObject({ eventId: "the-warning", passed: true, roundedDamage: 0 });
  });
});