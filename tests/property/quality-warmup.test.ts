import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { EMPTY_WARM_UP, MIN_SAMPLES, WARM_UP_MS, addFrame, windowReady } from "../../src/sim/quality.ts";
import type { FrameEvent, WarmUp } from "../../src/sim/quality.ts";

// A step of the generated stream: a rendered frame some milliseconds after the previous event
// (running or not, visible or not), or a gap (idle, hidden, a "once" render after idle).
type Step = { readonly kind: "rendered"; readonly dt: number; readonly running: boolean; readonly visible: boolean } | { readonly kind: "gap" };

const stepArb: fc.Arbitrary<Step> = fc.oneof(
  { weight: 8, arbitrary: fc.record({ kind: fc.constant("rendered" as const), dt: fc.integer({ min: 1, max: 120 }), running: fc.boolean(), visible: fc.boolean() }) },
  { weight: 3, arbitrary: fc.record({ kind: fc.constant("rendered" as const), dt: fc.integer({ min: 1, max: 60 }), running: fc.constant(true), visible: fc.constant(true) }) },
  { weight: 1, arbitrary: fc.constant({ kind: "gap" } as const) },
);

/** Turn the steps into frame events on a rising clock. */
function toEvents(steps: readonly Step[]): FrameEvent[] {
  let t = 1000;
  return steps.map((s) => {
    if (s.kind === "gap") return { kind: "gap" };
    t += s.dt;
    return { kind: "rendered", t, running: s.running, visible: s.visible };
  });
}

/** The reference: intervals between consecutive rendered events that are both running and visible, with no gap between. */
function expectedSamples(events: readonly FrameEvent[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < events.length; i++) {
    const a = events[i - 1];
    const b = events[i];
    if (a?.kind === "rendered" && b?.kind === "rendered" && a.running && a.visible && b.running && b.visible) out.push(b.t - a.t);
  }
  return out;
}

describe("Warm-up sampler", () => {
  // Feature: showtime, Property 38: The warm-up sampler only measures rendered, running, visible frames
  // For all sequences of frame events, every sample that addFrame records is the interval between
  // two consecutive rendered events that are both running and visible with no gap between them; no
  // sample is recorded otherwise; totalMs equals the sum of the samples; and windowReady is true
  // exactly when totalMs is at least 3000 and at least 20 samples are held.
  // **Validates: Requirements 56.6, 56.7, 56.16**
  it("Property 38: only measures rendered, running, visible frames", () => {
    fc.assert(
      fc.property(fc.array(stepArb, { maxLength: 200 }), (steps) => {
        const events = toEvents(steps);
        let w: WarmUp = EMPTY_WARM_UP;
        for (const e of events) {
          w = addFrame(w, e);
          const sum = w.samples.reduce((a, b) => a + b, 0);
          expect(w.totalMs).toBeCloseTo(sum, 6);
          expect(windowReady(w)).toBe(w.totalMs >= WARM_UP_MS && w.samples.length >= MIN_SAMPLES);
        }
        expect(w.samples).toEqual(expectedSamples(events));
      }),
      { numRuns: 400 },
    );
  });

  it("Property 38: a stream with no running, visible pair records nothing, as under reduced motion", () => {
    // Under reduced motion the scheduler is never running for an Ambient_Loop: frames come one at a
    // time for state changes, each after a gap, so no window ever fills (Requirement 56.16).
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 1, max: 5000 }), { maxLength: 200 }), fc.boolean(), (gaps, running) => {
        let w: WarmUp = EMPTY_WARM_UP;
        let t = 0;
        for (const dt of gaps) {
          t += dt;
          w = addFrame(w, { kind: "gap" });
          w = addFrame(w, { kind: "rendered", t, running, visible: true });
        }
        expect(w.samples).toEqual([]);
        expect(windowReady(w)).toBe(false);
      }),
      { numRuns: 200 },
    );
  });
});
