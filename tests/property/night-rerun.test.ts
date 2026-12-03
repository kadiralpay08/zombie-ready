// Feature: game-feel, Property 12: presented cards match the final-answers run (task 8.17).
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { runSimulation } from "../../src/sim/engine.ts";
import type { DecisionOutcome } from "../../src/sim/decisions.ts";
import { cardsOf, createNight, isOver, nextCard, present, presented } from "../../src/sim/night.ts";
import type { Night } from "../../src/sim/night.ts";
import type { SimInput } from "../../src/sim/scoring.ts";
import { catalogs } from "../helpers/sim-fixtures.ts";
import { seedArb, simInputArb } from "./arbitraries.ts";

const outcomeArb = fc.constantFrom<DecisionOutcome>("correct", "wrong", "unanswered");
const listArb = fc.array(outcomeArb, { minLength: 4, maxLength: 4 });

/** Plays a whole night, answering each Decision_Card with the next outcome from the list. */
function play(input: SimInput, seed: number | string | undefined, list: readonly DecisionOutcome[]): Night {
  let night = createNight(input, catalogs, seed);
  let slot = 0;
  for (let guard = 0; guard < 100 && !isOver(night); guard++) {
    const next = nextCard(night);
    night = present(night, next?.kind === "decision" ? (list[slot++] ?? "unanswered") : undefined);
  }
  return night;
}

function expectMatchesFinalRun(night: Night, input: SimInput, seed: number | string | undefined): void {
  const finalRun = runSimulation(input, catalogs, seed, night.answers);
  expect(presented(night)).toEqual(cardsOf(finalRun));
  expect(night.currentRun).toEqual(finalRun);
}

describe("live re-run loop", () => {
  // Feature: game-feel, Property 12: presented cards match the final-answers run
  // **Validates: Requirements 1.11, 8.2, 8.7, 8.8, 8.16, 8.17, 8.19, 22.7, 22.17**
  it("cards presented one answer at a time equal the single run made with the final answers", () => {
    fc.assert(
      fc.property(simInputArb, seedArb, listArb, (input, seed, list) => {
        const night = play(input, seed, list);
        const finalRun = runSimulation(input, catalogs, seed, night.answers);
        expect(presented(night)).toEqual(cardsOf(finalRun));
        const events = presented(night).flatMap((c) => (c.kind === "event" ? [c.event] : []));
        const decisions = presented(night).flatMap((c) => (c.kind === "decision" ? [c.decision] : []));
        expect(events).toEqual(finalRun.cardEvents);
        expect(decisions).toEqual(finalRun.decisionOutcomes);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: game-feel, Property 12: a bonus keeps a household alive that the baseline zombifies
  it("when the baseline zombifies and correct answers keep the family alive longer, cards continue past the baseline death", () => {
    const candidates = fc.sample(simInputArb, { numRuns: 1000, seed: 12 });
    const allCorrect = [...Array(4)].map((): DecisionOutcome => "correct");
    const found = candidates.filter((input) => {
      const base = runSimulation(input, catalogs, 1);
      const best = play(input, 1, allCorrect).currentRun;
      return base.outcome === "zombified" && best.hoursSurvived > base.hoursSurvived;
    });
    expect(found.length).toBeGreaterThan(0);
    for (const input of found.slice(0, 20)) {
      const night = play(input, 1, allCorrect);
      expectMatchesFinalRun(night, input, 1);
      const baseline = night.baselineRun;
      expect(presented(night).some((c) => c.hour > baseline.hoursSurvived)).toBe(true);
    }
  });
});
