// Feature: game-feel, engine properties with Decision_Answers (tasks 8.8 to 8.14).
import { describe, it } from "vitest";
import fc from "fast-check";
import { buildAutopsy } from "../../src/sim/autopsy.ts";
import { runSimulation } from "../../src/sim/engine.ts";
import type { SimulationResult } from "../../src/sim/engine.ts";
import { applyFixes } from "../../src/sim/fixes.ts";
import type { DecisionAnswers, DecisionOutcome } from "../../src/sim/decisions.ts";
import { decisionSlotsFor } from "../../src/sim/selection.ts";
import type { ThreatId } from "../../src/model/threat.ts";
import type { SimInput } from "../../src/sim/scoring.ts";
import { catalogs } from "../helpers/sim-fixtures.ts";
import { improve, improvementArb, seedArb, simInputArb } from "./arbitraries.ts";

const RUNS = { numRuns: 200 };
const slotsOf = (t: ThreatId): number[] => decisionSlotsFor(t, catalogs.decisionSchedule);
const outcomeArb = fc.constantFrom<DecisionOutcome>("correct", "wrong", "unanswered");
const toAnswers = (t: ThreatId, list: DecisionOutcome[]): DecisionAnswers =>
  Object.fromEntries(slotsOf(t).map((h, i) => [h, list[i] ?? "unanswered"]));
const listArb = fc.array(outcomeArb, { minLength: 4, maxLength: 4 });
/** An input with one answer map. */
const withAnswers = simInputArb.chain((input) => listArb.map((l) => ({ input, answers: toAnswers(input.threat, l) })));
const run = (i: SimInput, seed?: number | string, a?: DecisionAnswers): SimulationResult => runSimulation(i, catalogs, seed, a);
const noVariants = (r: SimulationResult, labels = true) =>
  JSON.stringify({
    ...r,
    cardEvents: r.cardEvents.map(({ storyVariantIndex: _s, ...e }) => e),
    allEvents: r.allEvents.map(({ storyVariantIndex: _s, ...e }) => e),
    decisionOutcomes: r.decisionOutcomes.map((d) => (labels ? d : { hour: d.hour, bonusApplied: d.bonusApplied, meterAfter: d.meterAfter })),
  });

describe("engine with Decision_Answers", () => {
  // Feature: game-feel, Property 1: no-answers equivalence
  it("wrong, unanswered and omitted answers give the same result apart from labels and story variants", () => {
    fc.assert(
      fc.property(simInputArb, fc.array(fc.constantFrom<DecisionOutcome>("wrong", "unanswered"), { minLength: 4, maxLength: 4 }), seedArb, (input, l, seed) => {
        const base = noVariants(run(input, seed), false);
        const none = noVariants(run(input, seed, toAnswers(input.threat, l)), false);
        return base === none;
      }),
      RUNS,
    );
  });

  // Feature: game-feel, Property 2: decisions never change pass/fail or damage per event
  it("pass/fail and damage of every event are identical for any two answer maps", () => {
    fc.assert(
      fc.property(simInputArb, listArb, listArb, (input, a, b) => {
        const key = (r: SimulationResult) => JSON.stringify(r.allEvents.map((e) => [e.eventId, e.passed, e.roundedDamage]));
        return key(run(input, 1, toAnswers(input.threat, a))) === key(run(input, 1, toAnswers(input.threat, b)));
      }),
      RUNS,
    );
  });

  // Feature: game-feel, Property 3: bonus application and zero floor
  it("bonusApplied is 0 at meter 0 or when not correct, else min(5, 100 - meter); meter stays 0..100", () => {
    fc.assert(
      fc.property(withAnswers, ({ input, answers }) => {
        const r = run(input, 1, answers);
        const steps = [
          ...r.cardEvents.map((e) => ({ hour: e.hour, e })),
          ...r.decisionOutcomes.map((d) => ({ hour: d.hour, d })),
        ].sort((x, y) => x.hour - y.hour);
        let meter = 100;
        for (const s of steps) {
          if ("e" in s) meter = s.e.meterAfter;
          else {
            const expected = meter === 0 || s.d.outcome !== "correct" ? 0 : Math.min(5, 100 - meter);
            if (s.d.bonusApplied !== expected || s.d.meterAfter !== meter + expected) return false;
            meter = s.d.meterAfter;
          }
          if (!Number.isInteger(meter) || meter < 0 || meter > 100) return false;
        }
        return r.finalMeter === meter && r.decisionOutcomes.every((d) => d.meterAfter > 0 || d.bonusApplied === 0);
      }),
      RUNS,
    );
  });

  // Feature: game-feel, Property 4: more correct answers never reduce hours or final meter
  it("turning more slots correct never reduces hoursSurvived or finalMeter", () => {
    fc.assert(
      fc.property(simInputArb, listArb, fc.array(fc.boolean(), { minLength: 4, maxLength: 4 }), (input, a, extra) => {
        const b = a.map((o, i): DecisionOutcome => (extra[i] ? "correct" : o));
        const ra = run(input, 1, toAnswers(input.threat, a));
        const rb = run(input, 1, toAnswers(input.threat, b));
        return rb.hoursSurvived >= ra.hoursSurvived && rb.finalMeter >= ra.finalMeter;
      }),
      RUNS,
    );
  });

  // Feature: game-feel, Property 5: seed invariance with answers
  it("any two seeds give identical results for the same answers, apart from story variants", () => {
    fc.assert(
      fc.property(withAnswers, seedArb, seedArb, ({ input, answers }, s1, s2) =>
        noVariants(run(input, s1, answers)) === noVariants(run(input, s2, answers)),
      ),
      RUNS,
    );
  });

  // Feature: game-feel, Property 6: changing one slot leaves earlier events and slots unchanged
  it("changing one slot leaves every earlier event and slot unchanged", () => {
    fc.assert(
      fc.property(simInputArb, listArb, fc.integer({ min: 0, max: 3 }), outcomeArb, (input, list, idx, replacement) => {
        const slots = slotsOf(input.threat);
        const slot = idx % slots.length;
        const h = slots[slot] as number;
        const changed = list.map((o, i) => (i === slot ? replacement : o));
        const ra = run(input, 1, toAnswers(input.threat, list));
        const rb = run(input, 1, toAnswers(input.threat, changed));
        const before = (r: SimulationResult) =>
          JSON.stringify([r.allEvents.filter((e) => e.hour < h), r.decisionOutcomes.filter((d) => d.hour < h)]);
        return before(ra) === before(rb);
      }),
      RUNS,
    );
  });

  // Feature: game-feel, Property 7: existing engine properties hold for any fixed answer map
  it("with a fixed answer map: hours in range, meter in range, more supplies never hurt, every fix reaches dawn", () => {
    fc.assert(
      fc.property(withAnswers, improvementArb, ({ input, answers }, change) => {
        const before = run(input, 1, answers);
        const after = run(improve(input, change), 1, answers);
        const inRange = [before, after].every(
          (r) => Number.isInteger(r.hoursSurvived) && r.hoursSurvived >= 0 && r.hoursSurvived <= 72 && Number.isInteger(r.finalMeter) && r.finalMeter >= 0 && r.finalMeter <= 100,
        );
        const ids = buildAutopsy(before, input, catalogs.events).map((a) => a.eventId);
        const fixed = run(applyFixes(input, ids, catalogs.events), 1, answers);
        return inRange && after.hoursSurvived >= before.hoursSurvived && fixed.outcome === "dawn" && fixed.allEvents.every((e) => e.passed);
      }),
      RUNS,
    );
  });
});
