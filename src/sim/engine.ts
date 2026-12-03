// The 72-hour simulation (Requirement 8). Pure and deterministic: the outcome depends only
// on the household, inventory, plan and threat. The seed only picks story variants.
import type { Catalogs } from "../data/catalogs.ts";
import { decisionBonus } from "./decisions.ts";
import type { DecisionAnswers, DecisionOutcome } from "./decisions.ts";
import type { ThreatCatalogEntry } from "../data/loaders/threats.loader.ts";
import type { ThreatId } from "../model/threat.ts";
import { APPLIES_WHEN, REQUIREMENTS, eventDamage } from "./scoring.ts";
import type { SimInput } from "./scoring.ts";
import { decisionSlotsFor } from "./selection.ts";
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
  /**
   * Every Decision_Slot of the Threat up to the zombify hour, in hour order. Empty when the caller
   * passes no decisionSchedule. Slots after the zombify hour are not presented and have no entry.
   */
  readonly decisionOutcomes: readonly DecisionSlotOutcome[];
}

export interface DecisionSlotOutcome {
  readonly hour: number;
  /** Never set by the engine: it does not receive the question list. The UI pairs slots with questions. */
  readonly questionId?: string;
  readonly outcome: DecisionOutcome;
  /** Meter points restored at this slot: 0 or up to DECISION_BONUS. */
  readonly bonusApplied: number;
  readonly meterAfter: number;
}

export function threatEntry(catalogs: Pick<Catalogs, "threats">, threat: ThreatId): ThreatCatalogEntry {
  const entry = catalogs.threats.find((t) => t.id === threat);
  if (entry === undefined) throw new Error(`Unknown threat: ${threat}`);
  return entry;
}

export function runSimulation(
  input: SimInput,
  catalogs: Pick<Catalogs, "events" | "threats"> & Partial<Pick<Catalogs, "decisionSchedule">>,
  seed?: Seed,
  decisionAnswers?: DecisionAnswers,
): SimulationResult {
  const threat = threatEntry(catalogs, input.threat);
  let meter = START_METER;
  let hoursSurvived = SCENARIO_HOURS;
  let dead = false;
  const allEvents: EventOutcome[] = [];
  const cardEvents: EventOutcome[] = [];
  const decisionOutcomes: DecisionSlotOutcome[] = [];
  const slots = decisionSlotsFor(input.threat, catalogs.decisionSchedule ?? []);
  let nextSlot = 0;
  // Slot hours never equal an Event hour (loader-enforced), so a slot runs after every Event of
  // earlier hours and before any later Event. Slots after the meter reached 0 are not presented.
  const runSlotsBefore = (hour: number): void => {
    while (nextSlot < slots.length && (slots[nextSlot] as number) < hour) {
      const slotHour = slots[nextSlot++] as number;
      if (dead) continue;
      const answer = decisionAnswers?.[slotHour] ?? "unanswered";
      const bonusApplied = decisionBonus(answer, meter);
      meter += bonusApplied;
      decisionOutcomes.push({ hour: slotHour, outcome: answer, bonusApplied, meterAfter: meter });
    }
  };
  // The Event_Catalog loader guarantees ascending hour order, with catalog order for ties.
  for (const event of catalogs.events) {
    runSlotsBefore(event.hour);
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
  runSlotsBefore(Number.POSITIVE_INFINITY);
  return { finalMeter: meter, hoursSurvived, outcome: dead ? "zombified" : "dawn", cardEvents, allEvents, decisionOutcomes };
}

/** Total damage over every evaluated event, including Post_Death_Events. */
export function totalDamage(result: SimulationResult): number {
  return result.allEvents.reduce((sum, e) => sum + e.roundedDamage, 0);
}