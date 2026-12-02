// Shared inputs for simulation tests.
import en from "../../src/i18n/en.json";
import { bundledCatalogs } from "../../src/data/catalogs.ts";
import { EMPTY_HOUSEHOLD, addPet, addSurvivor } from "../../src/model/household.ts";
import type { Household, SurvivorFlags, SurvivorType } from "../../src/model/household.ts";
import { BOOLEAN_ITEM_IDS, emptyInventory } from "../../src/model/inventory.ts";
import type { Inventory } from "../../src/model/inventory.ts";
import { PLAN_ITEM_IDS, emptyPlan } from "../../src/model/plan.ts";
import type { Plan } from "../../src/model/plan.ts";
import type { ThreatId } from "../../src/model/threat.ts";
import type { SimInput } from "../../src/sim/scoring.ts";

export const strings: Record<string, string> = en;
export const catalogs = bundledCatalogs(strings);

export function household(
  survivors: Array<SurvivorType | { type: SurvivorType; flags: Partial<SurvivorFlags> }>,
  pets: Array<"dog" | "cat" | "other"> = [],
): Household {
  let h = EMPTY_HOUSEHOLD;
  for (const s of survivors) {
    h = typeof s === "string" ? addSurvivor(h, { type: s, name: null }) : addSurvivor(h, { type: s.type, name: null, flags: s.flags });
  }
  for (const p of pets) h = addPet(h, p);
  return h;
}

/** The balance-target family of the scenario brief: 2 adults, 2 children and a dog. */
export const balanceFamily = (): Household => household(["adult", "adult", "child", "child"], ["dog"]);

export function input(h: Household, threat: ThreatId, inventory: Inventory = emptyInventory(), plan: Plan = emptyPlan()): SimInput {
  return { household: h, inventory, plan, threat };
}

/** Every item and plan box checked, and every count large enough. */
export function fullyPrepared(h: Household, threat: ThreatId): SimInput {
  const base = emptyInventory();
  const has = Object.fromEntries(BOOLEAN_ITEM_IDS.map((id) => [id, true])) as Inventory["has"];
  const people = h.survivors.length;
  const inventory: Inventory = { ...base, has, flashlights: people, blankets: people, daysOfFood: 3, waterGallons: people * 3 };
  const p = emptyPlan();
  const plan: Plan = { ...p, items: Object.fromEntries(PLAN_ITEM_IDS.map((id) => [id, true])) as Plan["items"] };
  return input(h, threat, inventory, plan);
}