// Feature: game-feel, Property 9: seeded selection is deterministic and repeat-free (task 8.16).
import { describe, it } from "vitest";
import fc from "fast-check";
import { THREAT_IDS } from "../../src/model/threat.ts";
import { chooseDecisionQuestions, chooseGoBagItems, decisionSlotsFor, seededOptionOrder } from "../../src/sim/selection.ts";
import { catalogs } from "../helpers/sim-fixtures.ts";
import { seedArb } from "./arbitraries.ts";

const RUNS = { numRuns: 200 };
const ids = (xs: readonly { id: string }[]): string[] => xs.map((x) => x.id);
const threatArb = fc.constantFrom(...THREAT_IDS);

describe("seeded selection", () => {
  // Feature: game-feel, Property 9: seeded selection is deterministic and repeat-free
  // **Validates: Requirements 7.2, 10.3, 22.3**
  it("questions: same seed and threat give the same list, no repeats, right threat, slot count", () => {
    fc.assert(
      fc.property(threatArb, seedArb, (threat, seed) => {
        const a = chooseDecisionQuestions(seed, threat, catalogs.decisions, catalogs.decisionSchedule);
        const b = chooseDecisionQuestions(seed, threat, catalogs.decisions, catalogs.decisionSchedule);
        return (
          JSON.stringify(ids(a)) === JSON.stringify(ids(b)) &&
          new Set(ids(a)).size === a.length &&
          a.every((q) => q.threat === threat || q.threat === "general") &&
          a.length === decisionSlotsFor(threat, catalogs.decisionSchedule).length
        );
      }),
      RUNS,
    );
  });

  // Feature: game-feel, Property 9: option order is a repeatable permutation
  it("option order: same seed gives the same permutation of the three options", () => {
    fc.assert(
      fc.property(fc.constantFrom(...catalogs.decisions), seedArb, (q, seed) => {
        const a = seededOptionOrder(seed, q.id, q.options);
        const b = seededOptionOrder(seed, q.id, q.options);
        return (
          JSON.stringify(ids(a)) === JSON.stringify(ids(b)) &&
          JSON.stringify(ids(a).sort()) === JSON.stringify(ids(q.options).sort())
        );
      }),
      RUNS,
    );
  });

  // Feature: game-feel, Property 9: go-bag choice is 8 items and 4 decoys without repeats
  it("go-bag: 8 items and 4 decoys, no repeats, repeatable, drawn from the pool", () => {
    const poolArb = fc
      .record({ items: fc.integer({ min: 10, max: 20 }), decoys: fc.integer({ min: 4, max: 10 }) })
      .map(({ items, decoys }) => ({
        items: Array.from({ length: items }, (_, i) => ({ id: `item-${i}` })),
        decoys: Array.from({ length: decoys }, (_, i) => ({ id: `decoy-${i}` })),
      }));
    fc.assert(
      fc.property(poolArb, seedArb, (pool, seed) => {
        const a = chooseGoBagItems(seed, pool);
        const b = chooseGoBagItems(seed, pool);
        return (
          a.items.length === 8 &&
          a.decoys.length === 4 &&
          new Set(ids(a.items)).size === 8 &&
          new Set(ids(a.decoys)).size === 4 &&
          JSON.stringify(a) === JSON.stringify(b) &&
          a.items.every((i) => pool.items.some((p) => p.id === i.id)) &&
          a.decoys.every((d) => pool.decoys.some((p) => p.id === d.id))
        );
      }),
      RUNS,
    );
  });
});
