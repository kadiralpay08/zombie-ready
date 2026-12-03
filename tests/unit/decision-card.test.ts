// Pure helpers of the Decision_Card (task 9.4; Requirements 7.3, 7.10, 7.14).
import { describe, expect, it } from "vitest";
import { COUNTDOWN_MS, MAX_STEP_MS, countdownStep, optionIndexForKey, secondsLeft } from "../../src/ui/components/decision-card.ts";

describe("countdownStep", () => {
  it("counts down while the document is visible", () => {
    expect(countdownStep(COUNTDOWN_MS, 100, false)).toBe(COUNTDOWN_MS - 100);
  });
  it("does not move while the document is hidden", () => {
    expect(countdownStep(4000, 100, true)).toBe(4000);
  });
  it("never takes more than one capped step and never goes below 0", () => {
    expect(countdownStep(COUNTDOWN_MS, 60_000, false)).toBe(COUNTDOWN_MS - MAX_STEP_MS);
    expect(countdownStep(50, 100, false)).toBe(0);
  });
});

describe("secondsLeft and keys", () => {
  it("shows 10 at the start and 0 at the end", () => {
    expect(secondsLeft(COUNTDOWN_MS)).toBe(10);
    expect(secondsLeft(1)).toBe(1);
    expect(secondsLeft(0)).toBe(0);
  });
  it("maps keys 1 to 3 to option indexes and ignores the rest", () => {
    expect([1, 2, 3].map((n) => optionIndexForKey(String(n), 3))).toEqual([0, 1, 2]);
    expect(optionIndexForKey("4", 3)).toBeNull();
    expect(optionIndexForKey("a", 3)).toBeNull();
    expect(optionIndexForKey("0", 3)).toBeNull();
  });
});
