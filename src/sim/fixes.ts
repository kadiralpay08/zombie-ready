// Applying fixes and measuring the replay improvement (Requirement 6). Pure.
// A fix only ever raises a count, sets a yes/no item, or records that the user confirmed a
// plan with a doctor, pharmacist or medical provider. It never lowers anything, never changes
// a medical quantity, dosage or schedule, and applying it twice changes nothing more.
import type { EventDefinition, FixAction } from "../data/loaders/events.loader.ts";
import { setCount, setHas, setWaterGallons } from "../model/inventory.ts";
import { setPlanItem } from "../model/plan.ts";
import { waterNeedGallons } from "../model/units.ts";
import type { SimInput } from "./scoring.ts";

function applyAction(input: SimInput, action: FixAction): SimInput {
  const people = input.household.survivors.length;
  const hasPets = input.household.pets.length > 0;
  switch (action.set) {
    case "item":
      if (action.petsOnly === true && !hasPets) return input;
      return { ...input, inventory: setHas(input.inventory, action.id, true) };
    case "plan":
      if (action.petsOnly === true && !hasPets) return input;
      return { ...input, plan: setPlanItem(input.plan, action.id, true) };
    case "perSurvivor":
      return { ...input, inventory: setCount(input.inventory, action.id, Math.max(input.inventory[action.id], people)) };
    case "atLeast":
      return { ...input, inventory: setCount(input.inventory, action.id, Math.max(input.inventory[action.id], action.value)) };
    case "waterNeed":
      return {
        ...input,
        inventory: setWaterGallons(input.inventory, Math.max(input.inventory.waterGallons, waterNeedGallons(people))),
      };
  }
}

/** Apply one event's fix to the inventory and plan. Events without a fix are left unchanged. */
export function applyFix(input: SimInput, event: EventDefinition): SimInput {
  if (event.fix === null) return input;
  return event.fix.actions.reduce(applyAction, input);
}

/** Apply the fixes of the given event ids, in order. */
export function applyFixes(input: SimInput, eventIds: readonly string[], events: readonly EventDefinition[]): SimInput {
  const byId = new Map(events.map((e) => [e.id, e]));
  return eventIds.reduce((acc, id) => {
    const event = byId.get(id);
    return event === undefined ? acc : applyFix(acc, event);
  }, input);
}

/**
 * The replay delta as text, for example "+36 hours", "-4 hours" or "+0 hours".
 * The template comes from en.json and holds "{sign}" and "{n}".
 */
export function formatDelta(previousHours: number, nextHours: number, template: string): string {
  const delta = nextHours - previousHours;
  return template.replace("{sign}", delta < 0 ? "-" : "+").replace("{n}", String(Math.abs(delta)));
}