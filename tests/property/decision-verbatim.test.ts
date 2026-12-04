// Feature: showtime, Property 12: every final correct option appears verbatim in the guidance (task 2.7).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { seededOptionOrder } from "../../src/sim/selection.ts";
import { catalogs, strings } from "../helpers/sim-fixtures.ts";
import { seedArb } from "./arbitraries.ts";

/** Case-insensitive, and whitespace differences only (Property 12). */
const normalize = (s: string): string => s.toLowerCase().replace(/\s+/g, " ").trim();
const guidance = normalize(readFileSync("docs/official-guidance.md", "utf8"));
const correctText = (q: (typeof catalogs.decisions)[number]): string =>
  strings[q.options.find((o) => o.id === q.correctOptionId)!.textKey] as string;

describe("correct options come word for word from the guidance", () => {
  // Feature: showtime, Property 12: Every final correct option appears verbatim in the guidance
  // **Validates: Requirements 18.12, 29.18**
  it("the final correct option text of every question is a substring of docs/official-guidance.md", () => {
    expect(catalogs.decisions.length).toBeGreaterThan(0);
    fc.assert(
      fc.property(fc.constantFrom(...catalogs.decisions), seedArb, (q, seed) => {
        // The text shown after the seeded shuffle is the same correct text.
        const shown = seededOptionOrder(seed, q.id, q.options).find((o) => o.id === q.correctOptionId)!;
        const text = strings[shown.textKey] as string;
        return text === correctText(q) && guidance.includes(normalize(text));
      }),
      { numRuns: 300 },
    );
  });

  it("names each question whose correct option is not in the guidance", () => {
    const missing = catalogs.decisions.filter((q) => !guidance.includes(normalize(correctText(q)))).map((q) => `${q.id}: "${correctText(q)}"`);
    expect(missing, `not word for word in docs/official-guidance.md:\n${missing.join("\n")}`).toEqual([]);
  });
});
