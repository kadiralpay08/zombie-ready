import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { searchSpots } from "../../../src/data/catalogs.ts";
import { EMPTY_HOUSEHOLD, addPet, addSurvivor } from "../../../src/model/household.ts";
import { emptyInventory, setCount, setHas, setWaterGallons } from "../../../src/model/inventory.ts";
import { applicablePhysicalItems, isCountedItem, needQuantity, offeredSpots } from "../../../src/sim/hunt.ts";
import {
  FIRST_ROUND,
  HUNT_CLOCK_SECONDS,
  MAX_PER_SPOT,
  allTaken,
  applyTake,
  emptyPractice,
  hiddenIn,
  wicksHouseLayout,
  wicksResult,
  wicksRoomsSearched,
} from "../../../src/sim/wicks-house.ts";
import { householdArb, seedArb } from "../../property/arbitraries.ts";

const RUNS = { numRuns: 300 };
const family = addPet(addSurvivor(addSurvivor(EMPTY_HOUSEHOLD, { type: "adult", name: null }), { type: "child", name: null }), "dog");

describe("Wicks_House_Layout", () => {
  it("starts at round 1 with a 240 s clock", () => {
    expect(FIRST_ROUND).toBe(1);
    expect(HUNT_CLOCK_SECONDS).toBe(240);
  });

  it("is deterministic and within limits for every seed, round and household", () => {
    const spotIds = new Set(searchSpots().map((s) => s.id));
    fc.assert(
      fc.property(seedArb, fc.integer({ min: 1, max: 50 }), householdArb, (seed, round, h) => {
        const layout = wicksHouseLayout(seed, round, h);
        expect(wicksHouseLayout(seed, round, h)).toEqual(layout);
        const items = applicablePhysicalItems(h);
        expect(layout.missing).toHaveLength(Math.floor(0.3 * items.length));
        const present = layout.hidden.map((x) => x.itemId);
        expect([...present, ...layout.missing].sort()).toEqual([...items].sort());
        expect(new Set(present).size).toBe(present.length);
        const offered = new Set(offeredSpots(h));
        const perSpot = new Map<string, number>();
        for (const x of layout.hidden) {
          expect(spotIds.has(x.spot)).toBe(true);
          expect(offered.has(x.spot)).toBe(true);
          perSpot.set(x.spot, (perSpot.get(x.spot) ?? 0) + 1);
          if (isCountedItem(x.itemId)) {
            expect(Number.isInteger(x.amount)).toBe(true);
            expect(x.amount).toBeGreaterThanOrEqual(1);
            expect(x.amount).toBeLessThanOrEqual(needQuantity(x.itemId, h)!);
          } else {
            expect(x.amount).toBeNull();
          }
        }
        for (const n of perSpot.values()) expect(n).toBeLessThanOrEqual(MAX_PER_SPOT);
      }),
      RUNS,
    );
  });

  it("changes with the round", () => {
    const layouts = new Set([1, 2, 3, 4, 5].map((r) => JSON.stringify(wicksHouseLayout("seed", r, family))));
    expect(layouts.size).toBeGreaterThan(1);
  });

  it("lists what each spot hides", () => {
    const layout = wicksHouseLayout(7, 1, family);
    const total = searchSpots().reduce((n, s) => n + hiddenIn(layout, s.id).length, 0);
    expect(total).toBe(layout.hidden.length);
  });
});

describe("Practice_Inventory", () => {
  it("takes items into a fresh inventory only", () => {
    const practice = emptyPractice();
    const real = setHas(emptyInventory(), "radio", true);
    const snapshot = structuredClone(real);
    let p = applyTake(practice, "whistle");
    p = applyTake(p, "water", 4);
    p = applyTake(p, "blankets");
    expect(p).toEqual(setCount(setWaterGallons(setHas(emptyInventory(), "whistle", true), 4), "blankets", 1));
    expect(practice).toEqual(emptyInventory());
    expect(real).toEqual(snapshot);
  });

  it("ends when every present item is taken and scores against every applicable item", () => {
    const layout = wicksHouseLayout(3, 1, family);
    const taken = new Set<string>();
    expect(allTaken(layout, taken)).toBe(false);
    for (const x of layout.hidden) taken.add(x.itemId);
    expect(allTaken(layout, taken)).toBe(true);
    const result = wicksResult(family, taken);
    expect(result.found).toBe(layout.hidden.length);
    expect(result.total).toBe(applicablePhysicalItems(family).length);
    expect(result.missing).toEqual(layout.missing);
  });

  it("counts rooms by opened spots", () => {
    expect(wicksRoomsSearched(family, new Set())).toBe(0);
    expect(wicksRoomsSearched(family, new Set(["gardenShed"]))).toBe(1);
    expect(wicksRoomsSearched(family, new Set(offeredSpots(family)))).toBe(8);
  });
});
