// Applying fixes, finding what is still missing, and describing a replay (Requirement 6). Pure.
// A fix only ever raises a count, sets a yes/no item, or records that the user confirmed a
// plan with a doctor, pharmacist or medical provider. It never lowers anything, never changes
// a medical quantity, dosage or schedule, and applying it twice changes nothing more.
import type { EventDefinition, FixAction, FixCondition } from "../data/loaders/events.loader.ts";
import { hasFlag } from "../model/household.ts";
import type { BooleanItemId } from "../model/inventory.ts";
import { setCount, setHas, setWaterGallons } from "../model/inventory.ts";
import type { PlanItemId } from "../model/plan.ts";
import { setPlanItem } from "../model/plan.ts";
import { waterNeedGallons } from "../model/units.ts";
import type { SimInput } from "./scoring.ts";
import type { SimulationResult } from "./engine.ts";
import { totalDamage } from "./engine.ts";

function conditionHolds(input: SimInput, condition: FixCondition | undefined): boolean {
  if (condition === undefined) return true;
  if (condition === "pets") return input.household.pets.length > 0;
  return hasFlag(input.household, "medicationNeedsRefrigeration");
}

function onlyIfOf(action: FixAction): FixCondition | undefined {
  return action.set === "item" || action.set === "plan" ? action.onlyIf : undefined;
}

/** True when the household already has what this action would add. */
function satisfied(input: SimInput, action: FixAction): boolean {
  const people = input.household.survivors.length;
  const inv = input.inventory;
  switch (action.set) {
    case "item":
      return inv.has[action.id];
    case "plan":
      return input.plan.items[action.id];
    case "perSurvivor":
      return inv[action.id] >= people;
    case "atLeast":
      return inv[action.id] >= action.value;
    case "waterNeed":
      return inv.waterGallons >= waterNeedGallons(people);
  }
}

function applyAction(input: SimInput, action: FixAction): SimInput {
  if (!conditionHolds(input, onlyIfOf(action))) return input;
  const people = input.household.survivors.length;
  switch (action.set) {
    case "item":
      return { ...input, inventory: setHas(input.inventory, action.id, true) };
    case "plan":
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

/** One part of a fix that the household does not have yet, with the quantity it needs. */
export type MissingPart =
  | { readonly kind: "item"; readonly id: BooleanItemId }
  | { readonly kind: "plan"; readonly id: PlanItemId }
  | { readonly kind: "perSurvivor"; readonly id: "flashlights" | "blankets"; readonly amount: number; readonly have: number }
  | { readonly kind: "daysOfFood"; readonly amount: number; readonly have: number }
  /** Water_Need in US gallons; the UI shows it in the chosen unit. */
  | { readonly kind: "water"; readonly gallons: number; readonly haveGallons: number };

/**
 * Only the parts of an event's fix that are actually missing (playtest fix 6), for example
 * "a manual can opener" and not "3 days of food" when the food is already there.
 */
export function missingParts(input: SimInput, event: EventDefinition): MissingPart[] {
  if (event.fix === null) return [];
  const people = input.household.survivors.length;
  const inv = input.inventory;
  const parts: MissingPart[] = [];
  for (const action of event.fix.actions) {
    if (!conditionHolds(input, onlyIfOf(action)) || satisfied(input, action)) continue;
    switch (action.set) {
      case "item":
        parts.push({ kind: "item", id: action.id });
        break;
      case "plan":
        parts.push({ kind: "plan", id: action.id });
        break;
      case "perSurvivor":
        parts.push({ kind: "perSurvivor", id: action.id, amount: people, have: inv[action.id] });
        break;
      case "atLeast":
        parts.push({ kind: "daysOfFood", amount: action.value, have: inv.daysOfFood });
        break;
      case "waterNeed":
        parts.push({ kind: "water", gallons: waterNeedGallons(people), haveGallons: inv.waterGallons });
        break;
    }
  }
  return parts;
}

export interface RunSummary {
  readonly hoursSurvived: number;
  readonly outcome: "zombified" | "dawn";
  readonly finalMeter: number;
  /** Damage over every evaluated event, including events after death. */
  readonly totalDamage: number;
}

export function summarize(result: SimulationResult): RunSummary {
  return {
    hoursSurvived: result.hoursSurvived,
    outcome: result.outcome,
    finalMeter: result.finalMeter,
    totalDamage: totalDamage(result),
  };
}

/** en.json templates for describing a change; each holds "{sign}" and/or "{n}". */
export interface ChangeTemplates {
  readonly hours: string;
  readonly meterAtDawn: string;
  readonly lessDamage: string;
  readonly moreDamage: string;
}

const signed = (template: string, delta: number): string =>
  template.replace("{sign}", delta < 0 ? "-" : "+").replace("{n}", String(Math.abs(delta)));

/**
 * The change between two runs (playtest fix 7). Always the hours, for example "+36 hours".
 * When the hours are the same, also the meter at dawn ("+0 hours, +15 meter at dawn") or,
 * if the family is still zombified, the damage over the whole night ("+0 hours, 33 less
 * damage overall"), so every fix visibly matters.
 */
export function formatChange(previous: RunSummary, next: RunSummary, templates: ChangeTemplates): string {
  const hours = next.hoursSurvived - previous.hoursSurvived;
  const parts = [signed(templates.hours, hours)];
  if (hours === 0) {
    const meter = next.finalMeter - previous.finalMeter;
    const damage = next.totalDamage - previous.totalDamage;
    if (next.outcome === "dawn" && previous.outcome === "dawn" && meter !== 0) parts.push(signed(templates.meterAtDawn, meter));
    else if (damage < 0) parts.push(templates.lessDamage.replace("{n}", String(-damage)));
    else if (damage > 0) parts.push(templates.moreDamage.replace("{n}", String(damage)));
  }
  return parts.join(", ");
}