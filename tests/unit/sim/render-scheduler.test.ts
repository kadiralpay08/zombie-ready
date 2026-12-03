import { describe, expect, it } from "vitest";
import { INITIAL_SCHEDULER, step } from "../../../src/sim/render-scheduler.ts";
import type { SchedulerContext, SchedulerInput, SchedulerState } from "../../../src/sim/render-scheduler.ts";

const VIS: SchedulerContext = { reduced: false, visible: true };

function run(inputs: readonly SchedulerInput[], ctx: SchedulerContext = VIS, from: SchedulerState = INITIAL_SCHEDULER) {
  let state = from;
  const renders: boolean[] = [];
  for (const input of inputs) {
    const s = step(state, input, ctx);
    state = s.state;
    if (input === "frame") renders.push(s.render);
  }
  return { state, renders };
}

describe("Render_Scheduler (Requirement 46)", () => {
  it("renders nothing while idle", () => {
    expect(run(["frame", "frame"]).renders).toEqual([false, false]);
  });

  it("renders exactly one frame after an invalidate, then goes idle", () => {
    const s = step(INITIAL_SCHEDULER, "invalidate", VIS);
    expect(s).toMatchObject({ render: false, requestNext: true, state: { mode: "once" } });
    const r = run(["invalidate", "frame", "frame"]);
    expect(r.renders).toEqual([true, false]);
    expect(r.state.mode).toBe("idle");
  });

  it("runs every frame during an animation and renders one settled frame after it ends", () => {
    const r = run(["animationStart", "frame", "frame", "animationEnd", "frame", "frame"]);
    expect(r.renders).toEqual([true, true, true, false]);
  });

  it("runs an Ambient_Loop with full motion but not under reduced motion", () => {
    expect(run(["ambientOn", "frame", "frame", "frame"]).renders).toEqual([true, true, true]);
    const reduced = run(["ambientOn", "invalidate", "frame", "frame"], { reduced: true, visible: true });
    expect(reduced.renders).toEqual([true, false]);
  });

  it("stops while hidden and renders one frame when visible again", () => {
    const hidden: SchedulerContext = { reduced: false, visible: false };
    const a = run(["ambientOn", "frame"]);
    const h = step(a.state, "hidden", hidden);
    expect(h).toMatchObject({ render: false, requestNext: false });
    expect(step(h.state, "frame", hidden).render).toBe(false);
    expect(step(h.state, "invalidate", hidden).requestNext).toBe(false);
    const v = step(h.state, "visible", VIS);
    expect(v.requestNext).toBe(true);
    expect(step(v.state, "frame", VIS).render).toBe(true);
  });

  it("never counts animations below zero", () => {
    expect(run(["animationEnd", "animationEnd"]).state.animations).toBe(0);
  });
});
