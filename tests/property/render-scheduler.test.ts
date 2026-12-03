import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { INITIAL_SCHEDULER, step } from "../../src/sim/render-scheduler.ts";
import type { SchedulerContext, SchedulerInput } from "../../src/sim/render-scheduler.ts";

const INPUTS: readonly SchedulerInput[] = [
  "invalidate",
  "animationStart",
  "animationEnd",
  "ambientOn",
  "ambientOff",
  "hidden",
  "visible",
  "reducedMotionOn",
  "reducedMotionOff",
  "frame",
];
// Frames are the most common input in a real session, so weight them up.
const input = fc.oneof({ weight: 3, arbitrary: fc.constant<SchedulerInput>("frame") }, { weight: 4, arbitrary: fc.constantFrom(...INPUTS) });

describe("Render_Scheduler", () => {
  // Feature: showtime, Property 28: Render_Scheduler renders on change, never while idle or hidden
  // For all input sequences, the Render_Scheduler renders no frame while idle or hidden, renders at
  // least one frame after an invalidate while visible, and never runs continuously from an
  // Ambient_Loop while reduced motion is on.
  // **Validates: Requirements 46.2, 46.3, 46.6, 15.11, 55.1**
  it("Property 28: renders on change, never while idle or hidden", () => {
    fc.assert(
      fc.property(fc.boolean(), fc.array(input, { maxLength: 80 }), (startReduced, inputs) => {
        let state = INITIAL_SCHEDULER;
        let ctx: SchedulerContext = { reduced: startReduced, visible: true };
        let owed = false; // an invalidate while visible that no frame has drawn yet
        for (const i of inputs) {
          if (i === "hidden") ctx = { ...ctx, visible: false };
          if (i === "visible") ctx = { ...ctx, visible: true };
          if (i === "reducedMotionOn") ctx = { ...ctx, reduced: true };
          if (i === "reducedMotionOff") ctx = { ...ctx, reduced: false };

          const before = state;
          const out = step(state, i, ctx);
          state = out.state;

          // Never while idle or hidden.
          if (before.mode === "idle" || !ctx.visible) expect(out.render).toBe(false);
          if (!ctx.visible) expect(out.requestNext).toBe(false);
          if (i !== "frame") expect(out.render).toBe(false);

          // At least one frame after an invalidate while visible.
          if (i === "hidden") owed = false;
          if (i === "invalidate" && ctx.visible) {
            expect(out.requestNext).toBe(true);
            expect(step(state, "frame", ctx).render).toBe(true);
            owed = true;
          }
          if (i === "frame" && ctx.visible && owed) {
            expect(out.render).toBe(true);
            owed = false;
          }

          // No continuous running from an Ambient_Loop under reduced motion: with no one-shot
          // animation running, a rendered frame never asks for another one.
          if (i === "frame" && ctx.reduced && state.animations === 0) expect(out.requestNext).toBe(false);
        }
      }),
      { numRuns: 500 },
    );
  });
});
