// Feature: game-feel, Property 8: every shown source URL is in the guidance document (task 8.15).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { THREAT_IDS } from "../../src/model/threat.ts";
import { chooseDecisionQuestions } from "../../src/sim/selection.ts";
import { catalogs } from "../helpers/sim-fixtures.ts";
import { seedArb } from "./arbitraries.ts";

const guidance = readFileSync("docs/official-guidance.md", "utf8");
const inGuidance = (url: string): boolean => guidance.includes(`(${url})`);

describe("source URLs trace to docs/official-guidance.md", () => {
  // Feature: game-feel, Property 8: every shown source URL is in the guidance document
  // **Validates: Requirements 6.6, 18.1, 22.2**
  it("every Decision_Question sourceUrl is a section URL of the guidance file", () => {
    expect(catalogs.decisions.length).toBeGreaterThan(0);
    fc.assert(
      fc.property(fc.constantFrom(...catalogs.decisions), (q) => q.sourceUrls.length > 0 && q.sourceUrls.every(inGuidance)),
      { numRuns: 100 },
    );
  });

  // Feature: game-feel, Property 8: chosen questions carry a guidance URL for their correct answer and reveal
  it("for any threat and seed, each chosen question has a correct option and at least one guidance URL", () => {
    fc.assert(
      fc.property(fc.constantFrom(...THREAT_IDS), seedArb, (threat, seed) => {
        const chosen = chooseDecisionQuestions(seed, threat, catalogs.decisions, catalogs.decisionSchedule);
        return (
          chosen.length > 0 &&
          chosen.every(
            (q) => q.options.some((o) => o.id === q.correctOptionId) && q.sourceUrls.some(inGuidance),
          )
        );
      }),
      { numRuns: 200 },
    );
  });

  // Feature: game-feel, Property 8: item catalog source URLs
  it("every item catalog sourceUrl is in the guidance file", () => {
    fc.assert(
      fc.property(fc.constantFrom(...catalogs.items), (item) => inGuidance(item.sourceUrl)),
      { numRuns: 100 },
    );
  });

  // Feature: game-feel, Property 8: go-bag kit item source URLs
  it("every go-bag kit item sourceUrl is in the guidance file", () => {
    expect(catalogs.goBag.items.length).toBeGreaterThan(0);
    fc.assert(
      fc.property(fc.constantFrom(...catalogs.goBag.items), (item) => inGuidance(item.sourceUrl)),
      { numRuns: 100 },
    );
  });
});
