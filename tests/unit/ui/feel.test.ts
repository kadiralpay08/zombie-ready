import { describe, expect, it } from "vitest";
import { HEARTBEAT_METER, isHeartbeatMeter, isTension, tickValues, tookDamage } from "../../../src/ui/components/feel.ts";

describe("game feel helpers", () => {
  it("detects damage only on a drop", () => {
    expect(tookDamage(80, 70)).toBe(true);
    expect(tookDamage(70, 70)).toBe(false);
    expect(tookDamage(70, 80)).toBe(false);
  });
  it("plays the heartbeat only when the meter is low and above 0", () => {
    expect(isHeartbeatMeter(HEARTBEAT_METER - 1)).toBe(true);
    expect(isHeartbeatMeter(HEARTBEAT_METER)).toBe(false);
    expect(isHeartbeatMeter(0)).toBe(false);
  });
  it("shows tension in the last 3 seconds", () => {
    expect(isTension(4)).toBe(false);
    expect(isTension(3)).toBe(true);
    expect(isTension(1)).toBe(true);
    expect(isTension(0)).toBe(false);
  });
  it("ticks down to the exact end value without repeats", () => {
    const v = tickValues(70, 55);
    expect(v[v.length - 1]).toBe(55);
    expect(new Set(v).size).toBe(v.length);
    expect(v.every((n, i) => i === 0 || n < (v[i - 1] as number))).toBe(true);
    expect(tickValues(50, 50)).toEqual([50]);
  });
});
