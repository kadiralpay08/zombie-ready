// The 72-hour simulation (Requirement 8). Pure and deterministic: the outcome depends only
// on the household, inventory, plan and threat. The seed only picks story variants.
import type { Catalogs } from "../data/catalogs.ts";
import type { ThreatCatalogEntry } from "../data/loaders/threats.loader.ts";
import type { ThreatId } from "../model/threat.ts";
import { APPLIES_WHEN, REQUIREMENTS, eventDamage } from "./scoring.ts";
import type { SimInput } from "./scoring.ts";
import { variantIndex } from "./seed.ts";
import type { Seed } from "./seed.ts";

export const START_METER = 100;
export const SCENARIO_HOURS = 72;

export interface EventOutcome {
  readonly eventId: string;
  readonly hour: number;
  readonly passed: boolean;
  /** Whole-number damage subtracted, or that would have been subtracted after death. */
  readonly roundedDamage: number;
  /** Survival_Meter after this event. Unchanged by Post_Death_Events. */
  readonly meterAfter: number;
  /** True for events evaluated after the meter reached 0. */
  readonly isPostDeath: boolean;
  readonly storyVariantIndex: number;
  /** Extra real-life line the threat adds to this card, such as flood's evacuation line. */
  readonly extraRealLifeLineKey: string | null;
}

export interface SimulationResult {
  readonly finalMeter: number;
  readonly hoursSurvived: number;
  readonly outcome: "zombified" | "dawn";
  /** Events shown as Event_Cards: every applicable event up to and including the death event. */
  readonly cardEvents: readonly EventOutcome[];
  /** Every applicable event, including Post_Death_Events, for the Autopsy. */
  readonly allEvents: readonly EventOutcome[];
}

export function threatEntry(catalogs: Pick<Catalogs, "threats">, threat: ThreatId): ThreatCatalogEntry {
  const entry = catalogs.threats.find((t) => t.id === threat);
  if (entry === undefined) throw new Error(`Unknown threat: ${threat}`);
  return entry;
}

export function runSimulation(
  input: SimInput,
  catalogs: Pick<Catalogs, "events" | "threats">,
  seed?: Seed,
): SimulationResult {
  const threat = threatEntry(catalogs, input.threat);
  let meter = START_METER;
  let hoursSurvived = SCENARIO_HOURS;
  let dead = false;
  const allEvents: EventOutcome[] = [];
  const cardEvents: EventOutcome[] = [];
  // The Event_Catalog loader guarantees ascending hour order, with catalog order for ties.
  for (const event of catalogs.events) {
    if (!APPLIES_WHEN[event.appliesWhen](input, event.id, threat)) continue;
    const passed = REQUIREMENTS[event.requirement](input);
    const roundedDamage = eventDamage(event, input, threat, passed);
    const isPostDeath = dead;
    if (!dead) {
      meter = Math.max(0, meter - roundedDamage);
      if (meter === 0) {
        dead = true;
        hoursSurvived = event.hour;
      }
    }
    const outcome: EventOutcome = {
      eventId: event.id,
      hour: event.hour,
      passed,
      roundedDamage,
      meterAfter: meter,
      isPostDeath,
      // Pass and fail stories are separate lists, so a PASS card never describes a failure.
      storyVariantIndex: variantIndex(seed, event.id, (passed ? event.passStoryKeys : event.storyKeys).length),
      extraRealLifeLineKey: threat.extraRealLifeLineKeys[event.id] ?? null,
    };
    allEvents.push(outcome);
    if (!isPostDeath) cardEvents.push(outcome);
  }
  return { finalMeter: meter, hoursSurvived, outcome: dead ? "zombified" : "dawn", cardEvents, allEvents };
}

/** Total damage over every evaluated event, including Post_Death_Events. */
export function totalDamage(result: SimulationResult): number {
  return result.allEvents.reduce((sum, e) => sum + e.roundedDamage, 0);
}