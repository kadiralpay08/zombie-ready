// fast-check generators for valid simulation inputs.
import fc from "fast-check";
import { EMPTY_HOUSEHOLD, PET_TYPES, SURVIVOR_TYPES, addPet, addSurvivor } from "../../src/model/household.ts";
import type { Household } from "../../src/model/household.ts";
import { BOOLEAN_ITEM_IDS } from "../../src/model/inventory.ts";
import type { BooleanItemId, Inventory } from "../../src/model/inventory.ts";
import { PLAN_ITEM_IDS } from "../../src/model/plan.ts";
import type { Plan, PlanItemId } from "../../src/model/plan.ts";
import { THREAT_IDS } from "../../src/model/threat.ts";
import type { SimInput } from "../../src/sim/scoring.ts";

const flagsArb = fc.record({
  wearsGlassesOrContacts: fc.boolean(),
  takesMedication: fc.boolean(),
  medicationNeedsRefrigeration: fc.boolean(),
  usesPoweredMedicalDevice: fc.boolean(),
});

/** A stored name: trimmed, 1 to 50 characters (what checkName produces). */
export const nameArb = fc
  .string({ minLength: 1, maxLength: 50, unit: "grapheme" })
  .map((s) => s.trim())
  .filter((s) => s !== "" && [...s].length <= 50);

export const householdArb: fc.Arbitrary<Household> = fc
  .record({
    survivors: fc.array(
      fc.record({
        type: fc.constantFrom(...SURVIVOR_TYPES),
        name: fc.option(nameArb, { nil: null }),
        flags: flagsArb,
      }),
      { minLength: 1, maxLength: 6 },
    ),
    pets: fc.array(fc.constantFrom(...PET_TYPES), { maxLength: 3 }),
  })
  .map(({ survivors, pets }) => {
    let h = EMPTY_HOUSEHOLD;
    for (const s of survivors) h = addSurvivor(h, s);
    for (const p of pets) h = addPet(h, p);
    return h;
  });

const hasArb = fc.record(
  Object.fromEntries(BOOLEAN_ITEM_IDS.map((id) => [id, fc.boolean()])) as Record<BooleanItemId, fc.Arbitrary<boolean>>,
);

export const inventoryArb: fc.Arbitrary<Inventory> = fc.record({
  // "+ 0" turns a generated -0 into 0, which is what JSON stores.
  waterGallons: fc.oneof(
    fc.constant(0),
    fc.integer({ min: 0, max: 30 }),
    fc.double({ min: 0, max: 30, noNaN: true, noDefaultInfinity: true }).map((x) => x + 0),
  ),
  flashlights: fc.integer({ min: 0, max: 8 }),
  daysOfFood: fc.integer({ min: 0, max: 5 }),
  blankets: fc.integer({ min: 0, max: 8 }),
  has: hasArb,
});

export const planArb: fc.Arbitrary<Plan> = fc
  .record(Object.fromEntries(PLAN_ITEM_IDS.map((id) => [id, fc.boolean()])) as Record<PlanItemId, fc.Arbitrary<boolean>>)
  .map((items) => ({ items, notes: { meetingPlace: "", outOfAreaContact: "" } }));

export const simInputArb: fc.Arbitrary<SimInput> = fc.record({
  household: householdArb,
  inventory: inventoryArb,
  plan: planArb,
  threat: fc.constantFrom(...THREAT_IDS),
});

export const seedArb = fc.oneof(fc.integer(), fc.string({ maxLength: 8 }));

/** Adding one supply or plan item: a yes/no box checked, or a count or water amount raised. */
export type Improvement =
  | { readonly kind: "item"; readonly id: BooleanItemId }
  | { readonly kind: "plan"; readonly id: PlanItemId }
  | { readonly kind: "count"; readonly id: "flashlights" | "daysOfFood" | "blankets"; readonly by: number }
  | { readonly kind: "water"; readonly by: number };

export const improvementArb: fc.Arbitrary<Improvement> = fc.oneof(
  fc.constantFrom(...BOOLEAN_ITEM_IDS).map((id): Improvement => ({ kind: "item", id })),
  fc.constantFrom(...PLAN_ITEM_IDS).map((id): Improvement => ({ kind: "plan", id })),
  fc.record({ id: fc.constantFrom("flashlights" as const, "daysOfFood" as const, "blankets" as const), by: fc.integer({ min: 1, max: 5 }) })
    .map(({ id, by }): Improvement => ({ kind: "count", id, by })),
  fc.double({ min: 0.01, max: 20, noNaN: true, noDefaultInfinity: true }).map((by): Improvement => ({ kind: "water", by })),
);

export function improve(input: SimInput, change: Improvement): SimInput {
  const inv = input.inventory;
  switch (change.kind) {
    case "item":
      return { ...input, inventory: { ...inv, has: { ...inv.has, [change.id]: true } } };
    case "plan":
      return { ...input, plan: { ...input.plan, items: { ...input.plan.items, [change.id]: true } } };
    case "count":
      return { ...input, inventory: { ...inv, [change.id]: inv[change.id] + change.by } };
    case "water":
      return { ...input, inventory: { ...inv, waterGallons: inv.waterGallons + change.by } };
  }
}