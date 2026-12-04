import { describe, expect, it } from "vitest";
import { PHYSICAL_ITEM_IDS } from "../../../src/data/loaders/search-spots.loader.ts";
import { survivorWithLook, petWithLook } from "../../fixtures/state-builders.ts";
import { EMPTY_HOUSEHOLD } from "../../../src/model/household.ts";
import type { Household } from "../../../src/model/household.ts";
import { emptyInventory, setHas, setWaterGallons } from "../../../src/model/inventory.ts";
import { inventoryHolds, stageItemProps } from "../../../src/sim/stage-items.ts";

const family: Household = {
  survivors: [
    survivorWithLook("s1", "adult"),
    survivorWithLook("s2", "infant"),
  ],
  pets: [petWithLook("p1", "dog")],
};

describe("stageItemProps", () => {
  it("lists each applicable item once, at most 23, all missing for an empty inventory", () => {
    const items = stageItemProps(family, emptyInventory());
    const ids = items.map((i) => i.itemId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeLessThanOrEqual(23);
    expect(ids.every((id) => PHYSICAL_ITEM_IDS.includes(id))).toBe(true);
    expect(ids).toContain("infantSupplies");
    expect(ids).toContain("petFoodAndWater");
    expect(items.every((i) => !i.held)).toBe(true);
  });

  it("marks held items and leaves items that do not apply out", () => {
    const inv = setWaterGallons(setHas(emptyInventory(), "radio", true), 4);
    const items = stageItemProps(EMPTY_HOUSEHOLD, inv);
    expect(items.find((i) => i.itemId === "radio")?.held).toBe(true);
    expect(items.find((i) => i.itemId === "water")?.held).toBe(true);
    expect(items.find((i) => i.itemId === "whistle")?.held).toBe(false);
    expect(items.some((i) => i.itemId === "infantSupplies" || i.itemId === "petFoodAndWater")).toBe(false);
  });

  it("inventoryHolds reads counts above 0 and yes answers", () => {
    expect(inventoryHolds(emptyInventory(), "flashlights")).toBe(false);
    expect(inventoryHolds({ ...emptyInventory(), flashlights: 1 }, "flashlights")).toBe(true);
    expect(inventoryHolds(emptyInventory(), "nonsense")).toBe(false);
  });
});
