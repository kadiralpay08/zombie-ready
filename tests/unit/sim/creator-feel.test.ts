import { describe, expect, it } from "vitest";
import { GREET_MS, POOF_MS, POP_MS, greetPose, nudgeToward, poofScale, popScale } from "../../../src/sim/creator-stage.ts";

describe("creator stage feel motions", () => {
  it("pops from 0, overshoots, and settles at 1", () => {
    expect(popScale(0)).toBe(0);
    expect(popScale(POP_MS)).toBe(1);
    const peak = Math.max(...Array.from({ length: 45 }, (_, i) => popScale(i * 10)));
    expect(peak).toBeGreaterThan(1.05);
    expect(peak).toBeLessThan(1.3);
    expect(POP_MS).toBeLessThanOrEqual(600);
  });

  it("poofs from full size to nothing", () => {
    expect(poofScale(0)).toBe(1);
    expect(poofScale(POOF_MS)).toBe(0);
    expect(poofScale(POOF_MS / 2)).toBeLessThan(1);
  });

  it("people tilt and pets hop, both returning to rest", () => {
    const p = Array.from({ length: 52 }, (_, i) => greetPose("survivor", i * 10));
    expect(Math.max(...p.map((x) => Math.abs(x.tilt)))).toBeGreaterThan(0.05);
    const pet = Array.from({ length: 52 }, (_, i) => greetPose("pet", i * 10));
    expect(Math.max(...pet.map((x) => x.lift))).toBeGreaterThan(0.1);
    expect(greetPose("pet", GREET_MS)).toEqual({ tilt: 0, lift: 0 });
    expect(GREET_MS).toBeLessThanOrEqual(600);
  });

  it("nudges the camera a little toward a point and keeps the target", () => {
    const goal = { position: { x: 0, y: 0, z: 10 }, target: { x: 0, y: 0, z: 0 } };
    const n = nudgeToward(goal, { x: 0, y: 0, z: 0 }, 0.1);
    expect(n.position.z).toBeCloseTo(9);
    expect(n.target).toEqual(goal.target);
  });
});
