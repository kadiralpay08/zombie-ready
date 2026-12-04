// Feature: showtime, Property 11: option lengths are balanced (task 2.6).
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { MAX_LENGTH_RATIO, isBalanced, lengthRatio } from "../../src/data/loaders/decisions.loader.ts";
import { seededOptionOrder } from "../../src/sim/selection.ts";
import { catalogs, strings } from "../helpers/sim-fixtures.ts";
import { seedArb } from "./arbitraries.ts";

const questionArb = fc.constantFrom(...catalogs.decisions);
const finalTexts = (keys: readonly { textKey: string }[]): string[] => keys.map((o) => strings[o.textKey] as string);

describe("balanced option lengths", () => {
  // Feature: showtime, Property 11: Option lengths are balanced
  // **Validates: Requirements 18.1, 29.1**
  it("every Decision_Question has a Length_Ratio of 1.2 or less, in every seeded order", () => {
    expect(catalogs.decisions.length).toBeGreaterThan(0);
    fc.assert(
      fc.property(questionArb, seedArb, (q, seed) => {
        const shown = finalTexts(seededOptionOrder(seed, q.id, q.options));
        return shown.length === 3 && isBalanced(shown) && lengthRatio(shown) <= MAX_LENGTH_RATIO + 1e-12;
      }),
      { numRuns: 300 },
    );
  });

  it("names each question whose lengths are unbalanced", () => {
    const unbalanced = catalogs.decisions
      .map((q) => ({ id: q.id, ratio: lengthRatio(finalTexts(q.options)) }))
      .filter((r) => r.ratio > MAX_LENGTH_RATIO + 1e-12)
      .map((r) => `${r.id} (${r.ratio.toFixed(2)})`);
    expect(unbalanced, `Length_Ratio above ${MAX_LENGTH_RATIO}: ${unbalanced.join(", ")}`).toEqual([]);
  });
});
