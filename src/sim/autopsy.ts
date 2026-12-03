// The Autopsy: every failed event across all 72 hours, including Post_Death_Events, as a
// cause of death with its fix, the parts still missing and the source links (Requirement 5). Pure.
import type { EventDefinition } from "../data/loaders/events.loader.ts";
import type { SimulationResult } from "./engine.ts";
import { missingParts } from "./fixes.ts";
import type { MissingPart } from "./fixes.ts";
import type { SimInput } from "./scoring.ts";

export interface AutopsyEntry {
  readonly eventId: string;
  readonly hour: number;
  readonly titleKey: string;
  readonly roundedDamage: number;
  readonly fixTextKey: string;
  /** Every guidance section the fix draws on. */
  readonly fixSourceUrls: readonly string[];
  /** Only the parts of the fix the household does not have yet, with tailored quantities. */
  readonly missing: readonly MissingPart[];
  /** True for a Post_Death_Event, labelled "would have got you later". */
  readonly wouldHaveGotYouLater: boolean;
  /** Medication or device event: the fix is to talk to a doctor, pharmacist or medical provider. */
  readonly medical: boolean;
}

/** Failed events sorted by damage (highest first), then hour, then catalog order. */
export function buildAutopsy(result: SimulationResult, input: SimInput, events: readonly EventDefinition[]): AutopsyEntry[] {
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
      fixSourceUrls: event.fix.sourceUrls,
      missing: missingParts(input, event),
      wouldHaveGotYouLater: outcome.isPostDeath,
      medical: event.medical,
      position: order.get(event.id) ?? 0,
    });
  }
  entries.sort((a, b) => b.roundedDamage - a.roundedDamage || a.hour - b.hour || a.position - b.position);
  return entries.map(({ position: _position, ...entry }) => entry);
}