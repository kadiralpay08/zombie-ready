import { describe, expect, it } from "vitest";
import { BOOLEAN_ITEM_IDS, emptyInventory, setCount, setHas, setWaterGallons } from "../../../src/model/inventory.ts";
import { PLAN_ITEM_IDS, emptyPlan, setPlanItem, setPlanNote } from "../../../src/model/plan.ts";
import { THREAT_IDS, isThreatId } from "../../../src/model/threat.ts";

describe("plan, inventory and threat", () => {
  it("starts with every item unchecked and every count at 0", () => {
    const inv = emptyInventory();
    expect([inv.waterGallons, inv.flashlights, inv.daysOfFood, inv.blankets]).toEqual([0, 0, 0, 0]);
    expect(BOOLEAN_ITEM_IDS.every((id) => inv.has[id] === false)).toBe(true);
    const plan = emptyPlan();
    expect(PLAN_ITEM_IDS.every((id) => plan.items[id] === false)).toBe(true);
    expect(plan.notes).toEqual({ meetingPlace: "", outOfAreaContact: "" });
  });

  it("updates one value at a time without mutation", () => {
    const inv = emptyInventory();
    const next = setWaterGallons(setCount(setHas(inv, "whistle", true), "flashlights", 4), 12.5);
    expect(next).toMatchObject({ flashlights: 4, waterGallons: 12.5 });
    expect(next.has.whistle).toBe(true);
    expect(inv.has.whistle).toBe(false);
    const plan = setPlanNote(setPlanItem(emptyPlan(), "carHalfFull", true), "meetingPlace", "Library");
    expect(plan.items.carHalfFull).toBe(true);
    expect(plan.notes.meetingPlace).toBe("Library");
  });

  it("has exactly eight threats", () => {
    expect(THREAT_IDS).toHaveLength(8);
    expect(isThreatId("winterStorm")).toBe(true);
    expect(isThreatId("zombies")).toBe(false);
  });
});