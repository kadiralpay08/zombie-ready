// The live re-run loop of one night (game-feel Requirements 8.16 to 8.19). Pure and immutable.
// After every Decision_Answer the engine runs again and the new run replaces `currentRun`.
// Cards already presented are frozen snapshots: they are never re-rendered or corrected.
// Cards still to come are always read from the latest run.
import type { Catalogs } from "../data/catalogs.ts";
import type { DecisionAnswers, DecisionOutcome } from "./decisions.ts";
import { runSimulation } from "./engine.ts";
import type { DecisionSlotOutcome, EventOutcome, SimulationResult } from "./engine.ts";
import type { SimInput } from "./scoring.ts";
import type { Seed } from "./seed.ts";

export type NightCatalogs = Pick<Catalogs, "events" | "threats"> & Partial<Pick<Catalogs, "decisionSchedule">>;

export type NightCard =
  | { readonly kind: "event"; readonly hour: number; readonly event: EventOutcome }
  | { readonly kind: "decision"; readonly hour: number; readonly decision: DecisionSlotOutcome };

export interface Night {
  readonly input: SimInput;
  readonly catalogs: NightCatalogs;
  readonly seed: Seed | undefined;
  readonly answers: DecisionAnswers;
  /** The all-unanswered run, fixed for the night. */
  readonly baselineRun: SimulationResult;
  /** The run for the answers so far. Replaced, never merged, after every answer. */
  readonly currentRun: SimulationResult;
  /** Snapshots of the cards shown so far, in order. */
  readonly shown: readonly NightCard[];
}

/** Every card a run presents, in hour order (Event_Cards and Decision_Cards). */
export function cardsOf(run: SimulationResult): NightCard[] {
  const cards: NightCard[] = [
    ...run.cardEvents.map((event): NightCard => ({ kind: "event", hour: event.hour, event })),
    ...run.decisionOutcomes.map((decision): NightCard => ({ kind: "decision", hour: decision.hour, decision })),
  ];
  // Slot hours never equal an event hour, so sorting by hour is total; the sort is stable for events.
  return cards.sort((a, b) => a.hour - b.hour);
}

export function createNight(input: SimInput, catalogs: NightCatalogs, seed?: Seed): Night {
  const baselineRun = runSimulation(input, catalogs, seed);
  return { input, catalogs, seed, answers: {}, baselineRun, currentRun: baselineRun, shown: [] };
}

/** The card to show next, read from the latest run, or null when the night is over. */
export function nextCard(night: Night): NightCard | null {
  return cardsOf(night.currentRun)[night.shown.length] ?? null;
}

/**
 * Shows the next card. For a Decision_Card, `answer` is the user's answer ("unanswered" when the
 * countdown ends or the user presses Next); the engine runs again before the card is recorded.
 * Returns the same night when there is no card left.
 */
export function present(night: Night, answer: DecisionOutcome = "unanswered"): Night {
  const next = nextCard(night);
  if (next === null) return night;
  if (next.kind === "event") return { ...night, shown: [...night.shown, next] };
  const answers: DecisionAnswers = { ...night.answers, [next.hour]: answer };
  const currentRun = runSimulation(night.input, night.catalogs, night.seed, answers);
  const answered = cardsOf(currentRun)[night.shown.length] as NightCard;
  return { ...night, answers, currentRun, shown: [...night.shown, answered] };
}

/** The frozen cards shown so far. */
export function presented(night: Night): readonly NightCard[] {
  return night.shown;
}

export function isOver(night: Night): boolean {
  return nextCard(night) === null;
}
