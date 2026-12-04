// Feature: showtime, Property 13: no giveaway in the options (task 2.8).
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { catalogs, strings } from "../helpers/sim-fixtures.ts";

/** Lower-case words with punctuation dropped, so "Drive around it," and "drive around it" match. */
const words = (s: string): string[] => s.toLowerCase().replace(/[^a-z0-9'\s-]/g, " ").split(/\s+/).filter((w) => w !== "");
const phrase = (s: string): string => ` ${words(s).join(" ")} `;

/** The negation phrases of Requirement 18.15. */
const NEGATIONS = ["not a", "not an", "not the", "do not rely on", "never"] as const;
/** A run of this many words copied from a wrong option counts as quoting it, unless all are STOP_WORDS. */
const QUOTE_WORDS = 2;
const STOP_WORDS = new Set(["a", "an", "the", "in", "on", "of", "to", "or", "and", "it", "is", "be", "for", "at", "by", "with", "your", "you"]);

/** True when `text` contains the whole text of `other` (case and punctuation aside). */
const containsWhole = (text: string, other: string): boolean => phrase(text).includes(phrase(other));

/**
 * True when the correct text uses a negation phrase followed by words of the wrong option:
 * the whole wrong text, or a run of QUOTE_WORDS words (not only stop words) that also appears in the wrong option.
 */
function negationQuotes(correct: string, wrong: string): boolean {
  const c = words(correct);
  const wrongPhrase = phrase(wrong);
  for (const neg of NEGATIONS) {
    const n = neg.split(" ");
    for (let i = 0; i + n.length <= c.length; i++) {
      if (n.some((w, k) => c[i + k] !== w)) continue;
      const after = c.slice(i + n.length);
      if (after.length > 0 && ` ${after.join(" ")} `.includes(wrongPhrase)) return true;
      for (let j = 0; j + QUOTE_WORDS <= after.length; j++) {
        const run = after.slice(j, j + QUOTE_WORDS);
        if (run.some((w) => !STOP_WORDS.has(w)) && wrongPhrase.includes(` ${run.join(" ")} `)) return true;
      }
    }
  }
  return false;
}

/** Every giveaway problem of one question, as readable lines. */
function giveaways(q: (typeof catalogs.decisions)[number]): string[] {
  const text = (id: string): string => strings[q.options.find((o) => o.id === id)!.textKey] as string;
  const correct = text(q.correctOptionId);
  const out: string[] = [];
  for (const o of q.options.filter((x) => x.id !== q.correctOptionId)) {
    const wrong = text(o.id);
    if (containsWhole(correct, wrong)) out.push(`${q.id}: the correct option contains wrong option ${o.id}`);
    if (containsWhole(wrong, correct)) out.push(`${q.id}: wrong option ${o.id} contains the correct option`);
    if (negationQuotes(correct, wrong)) out.push(`${q.id}: the correct option negates the words of wrong option ${o.id}`);
  }
  return out;
}

const wordArb = fc.constantFrom("drive", "around", "the", "water", "closed", "attic", "fan", "window", "car", "stay", "inside");
const textArb = fc.array(wordArb, { minLength: 3, maxLength: 7 }).map((ws) => ws.join(" "));

describe("no giveaway in the options", () => {
  // Feature: showtime, Property 13: No giveaway in the options
  // **Validates: Requirements 18.15, 18.16, 29.19**
  it("no correct option contains or negates a wrong option, and no wrong option contains the correct one", () => {
    expect(catalogs.decisions.length).toBeGreaterThan(0);
    fc.assert(
      fc.property(fc.constantFrom(...catalogs.decisions), (q) => giveaways(q).length === 0),
      { numRuns: 300 },
    );
    const all = catalogs.decisions.flatMap(giveaways);
    expect(all, all.join("\n")).toEqual([]);
  });

  // The detector itself: any wrong text quoted after a negation phrase, or contained whole, is caught.
  it("the check catches every negated or contained wrong option", () => {
    fc.assert(
      fc.property(fc.constantFrom(...NEGATIONS), textArb, textArb, (neg, wrong, extra) => {
        const negated = `${neg} ${wrong}`;
        return negationQuotes(negated, wrong) && containsWhole(`${extra} ${wrong}`, wrong) && containsWhole(`${wrong}, ${extra}`, wrong);
      }),
      { numRuns: 300 },
    );
  });

  it("flags the old giveaways and not a negation that shares no word pair with a wrong option", () => {
    expect(negationQuotes("Never drive around barricades", "Drive slowly through the water")).toBe(false);
    expect(negationQuotes("Never leave people or pets in a closed car", "Yes, for a minute while I run into the shop")).toBe(false);
    expect(negationQuotes("Never drive around the barricade", "Drive around it, just this once")).toBe(true);
    expect(negationQuotes("Do not rely on a fan as your primary cooling device", "Rely on a fan alone")).toBe(true);
    expect(negationQuotes("The highest level, and not a closed attic", "Up into a closed attic")).toBe(true);
  });
});
