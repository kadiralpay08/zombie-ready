// The verdict of one Event_Card: PASS, FAIL or ZOMBIFIED. Pure (Requirements 4.10, 27.1).

export type Verdict = "pass" | "fail" | "zombified";

/** The part of an Event outcome the verdict reads. */
export interface VerdictInput {
  readonly passed: boolean;
  readonly meterAfter: number;
}

/** `zombified` exactly when the Survival_Meter after the Event is 0, otherwise `pass` or `fail`. */
export function verdict(outcome: VerdictInput): Verdict {
  if (outcome.meterAfter === 0) return "zombified";
  return outcome.passed ? "pass" : "fail";
}
