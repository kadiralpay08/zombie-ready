import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PHYSICAL_ITEM_IDS } from "../../../src/data/loaders/search-spots.loader.ts";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { itemApplies } from "../../../src/model/applicability.ts";
import { EMPTY_HOUSEHOLD, addPet, addSurvivor } from "../../../src/model/household.ts";
import { emptyInventory, isCountItemId, setCount, setHas, setWaterGallons } from "../../../src/model/inventory.ts";
import type { BooleanItemId, Inventory } from "../../../src/model/inventory.ts";
import { unitToGallons } from "../../../src/model/units.ts";
import {
  applicablePhysicalItems,
  applyHuntAnswer,
  clearHuntAnswer,
  finishHunt,
  huntProgress,
  needQuantity,
  offeredSpots,
  setHuntAnswer,
  shoppingGroups,
  shoppingList,
  shortfall,
  spotCounts,
} from "../../../src/sim/hunt.ts";
import type { HuntAnswer, HuntAnswers } from "../../../src/sim/hunt.ts";
import { householdArb, inventoryArb } from "../../property/arbitraries.ts";

const RUNS = { numRuns: 300 };
const two = addSurvivor(addSurvivor(EMPTY_HOUSEHOLD, { type: "adult", name: null }), { type: "child", name: null });
const full = addPet(
  addSurvivor(addSurvivor(two, { type: "infant", name: null }), { type: "adult", name: null, flags: { wearsGlassesOrContacts: true } }),
  "cat",
);

describe("applyHuntAnswer writes what the Quick_List writes", () => {
  const inv = emptyInventory();
  it("found writes true or the count, water through gallons", () => {
    expect(applyHuntAnswer(inv, "radio", "found")).toEqual(setHas(inv, "radio", true));
    expect(applyHuntAnswer(inv, "flashlights", "found", 3)).toEqual(setCount(inv, "flashlights", 3));
    expect(applyHuntAnswer(inv, "daysOfFood", "found", 2)).toEqual(setCount(inv, "daysOfFood", 2));
    const g = unitToGallons(10, "metric");
    expect(applyHuntAnswer(inv, "water", "found", g)).toEqual(setWaterGallons(inv, g));
  });

  it("missing writes 0 or false; unsure and invalid counts write nothing", () => {
    const stocked = setHas(setCount(setWaterGallons(inv, 5), "blankets", 2), "whistle", true);
    expect(applyHuntAnswer(stocked, "whistle", "missing")).toEqual(setHas(stocked, "whistle", false));
    expect(applyHuntAnswer(stocked, "blankets", "missing")).toEqual(setCount(stocked, "blankets", 0));
    expect(applyHuntAnswer(stocked, "water", "missing")).toEqual(setWaterGallons(stocked, 0));
    expect(applyHuntAnswer(stocked, "water", "unsure")).toBe(stocked);
    expect(applyHuntAnswer(stocked, "blankets", "found")).toBe(stocked);
    expect(applyHuntAnswer(stocked, "blankets", "found", Number.NaN)).toBe(stocked);
    expect(applyHuntAnswer(stocked, "blankets", "found", -1)).toBe(stocked);
  });

  it("never writes a Meeting_Item", () => {
    expect(applyHuntAnswer(inv, "medicationPlanConfirmed", "found")).toBe(inv);
    expect(applyHuntAnswer(inv, "familyMeetingPlace", "found")).toBe(inv);
  });

  it("a later answer replaces the earlier one and its Inventory effect", () => {
    fc.assert(
      fc.property(
        inventoryArb,
        fc.constantFrom(...PHYSICAL_ITEM_IDS),
        fc.constantFrom<HuntAnswer>("found", "missing"),
        fc.constantFrom<HuntAnswer>("found", "missing"),
        fc.integer({ min: 1, max: 20 }),
        (start, id, a, b, n) => {
          const twice = applyHuntAnswer(applyHuntAnswer(start, id, a, n), id, b, n);
          expect(twice).toEqual(applyHuntAnswer(start, id, b, n));
        },
      ),
      RUNS,
    );
  });

  it("only ever changes the answered item", () => {
    fc.assert(
      fc.property(inventoryArb, fc.constantFrom(...PHYSICAL_ITEM_IDS), fc.constantFrom<HuntAnswer>("found", "missing", "unsure"), (start, id, a) => {
        const next: Inventory = applyHuntAnswer(start, id, a, 2);
        const strip = (v: Inventory, item: string) => {
          if (isCountItemId(item)) return item === "water" ? { ...v, waterGallons: 0 } : { ...v, [item]: 0 };
          return { ...v, has: { ...v.has, [item as BooleanItemId]: false } };
        };
        expect(strip(next, id)).toEqual(strip(start, id));
      }),
      RUNS,
    );
  });
});

describe("answers record", () => {
  it("set replaces, clear removes, finish fills only the gaps", () => {
    let a: HuntAnswers = {};
    a = setHuntAnswer(a, "radio", "found");
    a = setHuntAnswer(a, "radio", "missing");
    expect(a).toEqual({ radio: "missing" });
    expect(clearHuntAnswer(a, "radio")).toEqual({});
    expect(clearHuntAnswer(a, "whistle")).toBe(a);
    const done = finishHunt(two, a);
    expect(done.answers.radio).toBe("missing");
    expect(done.markedUnsure).not.toContain("radio");
    expect(done.markedUnsure).not.toContain("petFoodAndWater");
    expect(Object.keys(done.answers).sort()).toEqual([...applicablePhysicalItems(two)].sort());
    expect(finishHunt(two, done.answers).markedUnsure).toEqual([]);
  });
});

describe("Need_Quantity", () => {
  it("comes only from the survivors and the 3 days", () => {
    expect(needQuantity("water", two)).toBe(6);
    expect(needQuantity("flashlights", two)).toBe(2);
    expect(needQuantity("blankets", full)).toBe(4);
    expect(needQuantity("daysOfFood", full)).toBe(3);
    expect(needQuantity("radio", full)).toBeNull();
    expect(needQuantity("water", full)).toBe(12);
  });

  it("reports a found amount under need", () => {
    const inv = setCount(emptyInventory(), "flashlights", 1);
    expect(shortfall("flashlights", inv, two)).toEqual({ have: 1, need: 2 });
    expect(shortfall("flashlights", setCount(inv, "flashlights", 2), two)).toBeNull();
    expect(shortfall("radio", inv, two)).toBeNull();
  });
});

describe("hunt progress", () => {
  it("counts rooms and found items for Real_House_Mode", () => {
    expect(huntProgress(two, {})).toEqual({ roomsSearched: 0, itemsFound: 0, applicable: applicablePhysicalItems(two).length });
    expect(applicablePhysicalItems(two)).toHaveLength(20);
    expect(applicablePhysicalItems(full)).toHaveLength(23);
    // The yard has only the garden shed.
    expect(huntProgress(two, { shelterInPlaceKit: "missing" }).roomsSearched).toBe(1);
    // The kitchen needs the pantry and the junk drawer; the pet corner is not offered without a pet.
    const kitchen: HuntAnswers = { water: "found", daysOfFood: "found", canOpener: "unsure", extraBatteries: "found", whistle: "missing" };
    expect(huntProgress(two, kitchen)).toMatchObject({ roomsSearched: 1, itemsFound: 3 });
    expect(huntProgress(full, kitchen).roomsSearched).toBe(0);
    expect(offeredSpots(two)).not.toContain("petCorner");
    expect(spotCounts("pantry", two, kitchen)).toEqual({ applicable: 3, answered: 3 });
    expect(spotCounts("dresser", full, {})).toEqual({ applicable: 2, answered: 0 });
  });

  it("is bounded and never goes down when an answer is added", () => {
    fc.assert(
      fc.property(householdArb, fc.array(fc.tuple(fc.constantFrom(...PHYSICAL_ITEM_IDS), fc.constantFrom<HuntAnswer>("found", "missing", "unsure"))), (h, steps) => {
        let a: HuntAnswers = {};
        let last = huntProgress(h, a);
        for (const [id, ans] of steps) {
          const before = id in a;
          a = setHuntAnswer(a, id, ans);
          const p = huntProgress(h, a);
          expect(p.roomsSearched).toBeGreaterThanOrEqual(0);
          expect(p.roomsSearched).toBeLessThanOrEqual(8);
          expect(p.itemsFound).toBeLessThanOrEqual(p.applicable);
          if (!before) expect(p.roomsSearched).toBeGreaterThanOrEqual(last.roomsSearched);
          last = p;
        }
        expect(huntProgress(h, finishHunt(h, a).answers).roomsSearched).toBe(8);
      }),
      RUNS,
    );
  });
});

describe("Shopping_List", () => {
  it("is grouped by room with need quantities and the Not sure flag", () => {
    const list = shoppingList(full, { whistle: "missing", water: "unsure", dustMasks: "missing", radio: "found", infantSupplies: "missing" });
    expect(list).toEqual([
      { itemId: "water", room: "kitchen", needQuantity: 12, unsure: true },
      { itemId: "whistle", room: "kitchen", needQuantity: null, unsure: false },
      { itemId: "infantSupplies", room: "bedroom", needQuantity: null, unsure: false },
      { itemId: "dustMasks", room: "basement", needQuantity: null, unsure: false },
    ]);
    expect(shoppingGroups(list).map((g) => g.room)).toEqual(["kitchen", "bedroom", "basement"]);
    expect(shoppingList(two, {})).toEqual([]);
  });

  it("holds exactly the applicable missing or unsure items, each once, in room order", () => {
    const answersArb = fc.dictionary(fc.constantFrom(...PHYSICAL_ITEM_IDS, "familyMeetingPlace"), fc.constantFrom<HuntAnswer>("found", "missing", "unsure"));
    fc.assert(
      fc.property(householdArb, answersArb, (h, a) => {
        const list = shoppingList(h, a);
        const expected = PHYSICAL_ITEM_IDS.filter((id) => itemApplies(id, h) && (a[id] === "missing" || a[id] === "unsure"));
        expect(list.map((e) => e.itemId).sort()).toEqual([...expected].sort());
        expect(new Set(list.map((e) => e.itemId)).size).toBe(list.length);
        const order = list.map((e) => STAGE_ROOM_IDS.indexOf(e.room));
        expect(order).toEqual([...order].sort((x, y) => x - y));
        for (const e of list) {
          expect(e.unsure).toBe(a[e.itemId] === "unsure");
          expect(e.needQuantity).toBe(needQuantity(e.itemId, h));
        }
      }),
      RUNS,
    );
  });
});
