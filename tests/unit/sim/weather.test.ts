import { describe, expect, it } from "vitest";
import {
  createLightning,
  LIGHTNING_FLASH_MS,
  LIGHTNING_MIN_GAP_MS,
  lightningTick,
  PARTICLE_BUDGET,
} from "../../../src/sim/weather.ts";
import type { LightningFlash, LightningState } from "../../../src/sim/weather.ts";

function simulate(state: LightningState, until: number, stepMs: number, reduced = false) {
  const flashes: LightningFlash[] = [];
  let lit = 0;
  let s = state;
  for (let t = 0; t <= until; t += stepMs) {
    const tick = lightningTick(s, t, reduced);
    s = tick.state;
    flashes.push(...tick.flashes);
    lit += tick.level;
  }
  return { flashes, lit, state: s };
}

describe("Particle_Budget", () => {
  it("is 60 above 480 px and 30 at 480 px or less", () => {
    expect(PARTICLE_BUDGET(1280)).toBe(60);
    expect(PARTICLE_BUDGET(481)).toBe(60);
    expect(PARTICLE_BUDGET(480)).toBe(30);
    expect(PARTICLE_BUDGET(390)).toBe(30);
  });
});

describe("lightning scheduler (Requirements 13.6, 13.7, 16.3)", () => {
  it("fires the first event after the first delay with 1 or 2 flashes", () => {
    const r = simulate(createLightning({ seed: 7, now: 0, firstDelayMs: 1000 }), 7000, 16);
    expect(r.flashes.length === 1 || r.flashes.length === 2).toBe(true);
    expect(r.flashes[0]?.at).toBeGreaterThanOrEqual(1000);
    expect(r.lit).toBeGreaterThan(0);
  });

  it("keeps events at least 8 seconds apart over a long storm", () => {
    const r = simulate(createLightning({ seed: 42, now: 0 }), 120_000, 16);
    const starts = [...new Set(r.flashes.map((f) => f.event))].map((e) => r.flashes.find((f) => f.event === e)?.at ?? 0);
    expect(starts.length).toBeGreaterThan(3);
    for (let i = 1; i < starts.length; i++) expect((starts[i] ?? 0) - (starts[i - 1] ?? 0)).toBeGreaterThanOrEqual(LIGHTNING_MIN_GAP_MS);
  });

  it("stops after maxEvents (the 3D_Proof shows one event)", () => {
    const r = simulate(createLightning({ seed: 3, now: 0, firstDelayMs: 0, maxEvents: 1 }), 60_000, 16);
    expect(new Set(r.flashes.map((f) => f.event))).toEqual(new Set([0]));
    expect(r.flashes.length).toBeLessThanOrEqual(2);
  });

  it("shows nothing under reduced motion", () => {
    const r = simulate(createLightning({ seed: 9, now: 0, firstDelayMs: 0 }), 60_000, 16, true);
    expect(r).toMatchObject({ flashes: [], lit: 0 });
  });

  it("a flash stays lit for its flash time only", () => {
    let s = createLightning({ seed: 1, now: 0, firstDelayMs: 0, maxEvents: 1 });
    const first = lightningTick(s, 0, false);
    s = first.state;
    expect(first.level).toBe(1);
    expect(lightningTick(s, LIGHTNING_FLASH_MS, false).level).toBe(0);
  });

  it("is deterministic for the same seed and times", () => {
    const a = simulate(createLightning({ seed: 5, now: 0 }), 40_000, 33);
    const b = simulate(createLightning({ seed: 5, now: 0 }), 40_000, 33);
    expect(a).toEqual(b);
  });
});
