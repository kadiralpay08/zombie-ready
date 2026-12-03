// Pure helpers for Decision_Answers (game-feel Requirements 7, 8). No DOM, no network.

export type DecisionOutcome = "correct" | "wrong" | "unanswered";
/** Keyed by Decision_Slot hour. */
export type DecisionAnswers = Readonly<Record<number, DecisionOutcome>>;

export const DECISION_BONUS = 5;

/** Meter points restored by one answer. Never revives a meter at 0; capped so the meter stays <= 100. */
export function decisionBonus(outcome: DecisionOutcome | undefined, meterBefore: number): number {
  if (meterBefore <= 0 || outcome !== "correct") return 0;
  return Math.max(0, Math.min(DECISION_BONUS, 100 - meterBefore));
}

export interface RunSummary {
  readonly hoursSurvived: number;
  readonly outcome: "zombified" | "dawn";
  readonly finalMeter: number;
}

/** Requirement 8.12: "+N hours", else "+N meter at dawn" when both reach Dawn, else "+0 hours". */
export function quickThinkingGain(
  without: RunSummary,
  withAnswers: RunSummary,
): { kind: "hours" | "meter" | "none"; amount: number } {
  const hours = withAnswers.hoursSurvived - without.hoursSurvived;
  if (hours > 0) return { kind: "hours", amount: hours };
  if (without.outcome === "dawn" && withAnswers.outcome === "dawn") {
    const meter = withAnswers.finalMeter - without.finalMeter;
    if (meter > 0) return { kind: "meter", amount: meter };
  }
  return { kind: "none", amount: 0 };
}
