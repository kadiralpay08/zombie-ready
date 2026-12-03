import { describe, expect, it } from "vitest";
import { DECISION_BONUS, decisionBonus, quickThinkingGain, type RunSummary } from "../../src/sim/decisions";
import { chooseDecisionQuestions, decisionSlotsFor, seededSample } from "../../src/sim/selection";

describe("decisionBonus", () => {
  it("adds 5 for a correct answer", () => {
    expect(DECISION_BONUS).toBe(5);
    expect(decisionBonus("correct", 50)).toBe(5);
  });
  it("is capped at 100", () => {
    expect(decisionBonus("correct", 98)).toBe(2);
    expect(decisionBonus("correct", 100)).toBe(0);
  });
  it("never revives a meter at 0", () => {
    expect(decisionBonus("correct", 0)).toBe(0);
  });
  it("is 0 for wrong, unanswered and missing answers", () => {
    expect(decisionBonus("wrong", 50)).toBe(0);
    expect(decisionBonus("unanswered", 50)).toBe(0);
    expect(decisionBonus(undefined, 50)).toBe(0);
  });
});

describe("quickThinkingGain", () => {
  const run = (hoursSurvived: number, outcome: "zombified" | "dawn", finalMeter: number): RunSummary => ({
    hoursSurvived,
    outcome,
    finalMeter,
  });
  it("reports extra hours", () => {
    expect(quickThinkingGain(run(14, "zombified", 0), run(20, "zombified", 0))).toEqual({ kind: "hours", amount: 6 });
  });
  it("reports meter at dawn when both reach dawn", () => {
    expect(quickThinkingGain(run(72, "dawn", 40), run(72, "dawn", 50))).toEqual({ kind: "meter", amount: 10 });
  });
  it("reports none when nothing changed", () => {
    expect(quickThinkingGain(run(14, "zombified", 0), run(14, "zombified", 0))).toEqual({ kind: "none", amount: 0 });
    expect(quickThinkingGain(run(72, "dawn", 40), run(72, "dawn", 40))).toEqual({ kind: "none", amount: 0 });
  });
});

describe("seededSample", () => {
  const pool = Array.from({ length: 12 }, (_, i) => ({ id: `q${i}` }));
  it("is deterministic for the same seed and purpose", () => {
    expect(seededSample("abc", "p", pool, 5)).toEqual(seededSample("abc", "p", pool, 5));
  });
  it("has no repeats and respects count and pool size", () => {
    for (const seed of [1, 2, "x", "night-9"]) {
      const ids = seededSample(seed, "p", pool, 8).map((x) => x.id);
      expect(new Set(ids).size).toBe(8);
      expect(seededSample(seed, "p", pool, 99)).toHaveLength(12);
    }
  });
  it("varies with seed and purpose", () => {
    const a = seededSample("a", "p", pool, 12).map((x) => x.id).join();
    expect(seededSample("b", "p", pool, 12).map((x) => x.id).join()).not.toBe(a);
    expect(seededSample("a", "other", pool, 12).map((x) => x.id).join()).not.toBe(a);
  });
});

describe("chooseDecisionQuestions", () => {
  const catalog = [
    ...Array.from({ length: 5 }, (_, i) => ({ id: `h${i}`, threat: "hurricane" as const })),
    ...Array.from({ length: 5 }, (_, i) => ({ id: `g${i}`, threat: "general" as const })),
    { id: "t0", threat: "tornado" as const },
  ];
  const schedule = [{ threat: "hurricane" as const, hours: [30, 10, 20, 50] }];
  it("gives ascending slot hours", () => {
    expect(decisionSlotsFor("hurricane", schedule)).toEqual([10, 20, 30, 50]);
  });
  it("picks one distinct question per slot from the threat and general pool, same every time", () => {
    const a = chooseDecisionQuestions("seed", "hurricane", catalog, schedule);
    expect(a).toHaveLength(4);
    expect(new Set(a.map((q) => q.id)).size).toBe(4);
    expect(a.every((q) => q.threat !== "tornado")).toBe(true);
    expect(chooseDecisionQuestions("seed", "hurricane", catalog, schedule)).toEqual(a);
  });
});
