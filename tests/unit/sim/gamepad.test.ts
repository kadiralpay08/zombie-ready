import { describe, expect, it } from "vitest";
import { NO_EDGES, PAD_DEADZONE, mapGamepad } from "../../../src/sim/gamepad.ts";

const pad = (axes: number[] = [0, 0, 0, 0], pressed: number[] = []) => ({ axes, buttons: Array.from({ length: 17 }, (_, i) => pressed.includes(i)) });

describe("mapGamepad", () => {
  it("rests inside the dead zone", () => {
    const out = mapGamepad(pad([PAD_DEADZONE - 0.01, -(PAD_DEADZONE - 0.01), 0, 0]));
    expect([out.dx, out.dz, out.search, out.close, out.nudge, out.run]).toEqual([0, 0, false, false, 0, false]);
  });
  it("walks with the left stick like the arrow keys (up is -z)", () => {
    expect(mapGamepad(pad([1, 0])).dx).toBe(1);
    expect(mapGamepad(pad([-0.8, 0])).dx).toBe(-1);
    expect(mapGamepad(pad([0, -1])).dz).toBe(-1);
    expect(mapGamepad(pad([0, 0.9])).dz).toBe(1);
  });
  it("walks with the d-pad, which wins over the stick", () => {
    const out = mapGamepad(pad([-1, 1], [15, 12]));
    expect([out.dx, out.dz]).toEqual([1, -1]);
    expect(mapGamepad(pad([0, 0], [14])).dx).toBe(-1);
    expect(mapGamepad(pad([0, 0], [13])).dz).toBe(1);
  });
  it("fires A (search) and B (close) once per press", () => {
    const first = mapGamepad(pad([0, 0, 0, 0], [0, 1]), NO_EDGES);
    expect([first.search, first.close]).toEqual([true, true]);
    const held = mapGamepad(pad([0, 0, 0, 0], [0, 1]), first.edges);
    expect([held.search, held.close]).toEqual([false, false]);
    const again = mapGamepad(pad(), held.edges);
    expect(mapGamepad(pad([0, 0, 0, 0], [0]), again.edges).search).toBe(true);
  });
  it("turns the view with the right stick or the shoulders, once per push", () => {
    const right = mapGamepad(pad([0, 0, 0.9, 0]));
    expect(right.nudge).toBe(1);
    expect(mapGamepad(pad([0, 0, 0.9, 0]), right.edges).nudge).toBe(0);
    expect(mapGamepad(pad([0, 0, -0.9, 0])).nudge).toBe(-1);
    expect(mapGamepad(pad([0, 0, 0.3, 0])).nudge).toBe(0);
    expect(mapGamepad(pad([0, 0, 0, 0], [4])).nudge).toBe(-1);
    expect(mapGamepad(pad([0, 0, 0, 0], [5])).nudge).toBe(1);
  });
  it("runs while a trigger is down", () => {
    expect(mapGamepad(pad([0, 0], [7])).run).toBe(true);
    expect(mapGamepad(pad([0, 0], [6])).run).toBe(true);
  });
  it("survives missing and non-finite values", () => {
    const out = mapGamepad({ axes: [Number.NaN], buttons: [] });
    expect([out.dx, out.dz, out.search, out.nudge]).toEqual([0, 0, false, 0]);
  });
});
