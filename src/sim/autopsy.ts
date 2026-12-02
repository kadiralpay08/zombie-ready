// The Autopsy: every failed event across all 72 hours, including Post_Death_Events, as a
// cause of death with its fix, tailored quantity and source link (Requirement 5). Pure.
import type { EventDefinition, FixQuantity } from "../data/loaders/events.loader.ts";
import type { Household } from "../model/household.ts";
import { waterNeedGallons } from "../model/units.ts";
import type { SimulationResult } from "./engine.ts";

export type TailoredQuantity =
  | { readonly kind: "none" }
  /** Water_Need in US gallons. The UI shows it in the chosen unit, rounded up to 0.1. */
  | { readonly kind: "water"; readonly gallons: number }
  | { readonly kind: "count"; readonly itemId: "flashlights" | "blankets"; readonly amount: number }
  | { readonly kind: "fixed"; readonly amount: number; readonly unitKey: string };

export interface AutopsyEntry {
  readonly eventId: string;
  readonly hour: number;
  readonly titleKey: string;
  readonly roundedDamage: number;
  readonly fixTextKey: string;
  readonly fixSourceUrl: string;
  readonly quantity: TailoredQuantity;
  /** True for a Post_Death_Event, labelled "would have got you later". */
  readonly wouldHaveGotYouLater: boolean;
  /** Medication or device event: the fix is to talk to a doctor, pharmacist or medical provider. */
  readonly medical: boolean;
}

/** Quantities come only from the household size and the 3-day scenario (Requirement 7.2, 10.4). */
export function tailoredQuantity(quantity: FixQuantity, household: Household): TailoredQuantity {
  const people = household.survivors.length;
  switch (quantity.kind) {
    case "none":
      return { kind: "none" };
    case "water":
      return { kind: "water", gallons: waterNeedGallons(people) };
    case "perSurvivor":
      return { kind: "count", itemId: quantity.id, amount: people };
    case "fixed":
      return { kind: "fixed", amount: quantity.amount, unitKey: quantity.unitKey };
  }
}

/** Failed events sorted by damage (highest first), then hour, then catalog order. */
export function buildAutopsy(
  result: SimulationResult,
  household: Household,
  events: readonly EventDefinition[],
): AutopsyEntry[] {
  const order = new Map(events.map((e, i) => [e.id, i]));
  const byId = new Map(events.map((e) => [e.id, e]));
  const entries: Array<AutopsyEntry & { readonly position: number }> = [];
  for (const outcome of result.allEvents) {
    if (outcome.passed) continue;
    const event = byId.get(outcome.eventId);
    if (event === undefined || event.fix === null) continue;
    entries.push({
      eventId: event.id,
      hour: event.hour,
      titleKey: event.titleKey,
      roundedDamage: outcome.roundedDamage,
      fixTextKey: event.fix.textKey,
      fixSourceUrl: event.fix.sourceUrl,
      quantity: tailoredQuantity(event.fix.quantity, household),
      wouldHaveGotYouLater: outcome.isPostDeath,
      medical: event.medical,
      position: order.get(event.id) ?? 0,
    });
  }
  entries.sort((a, b) => b.roundedDamage - a.roundedDamage || a.hour - b.hour || a.position - b.position);
  return entries.map(({ position: _position, ...entry }) => entry);
}