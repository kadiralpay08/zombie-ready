import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  createLightning,
  effectiveLightning,
  LIGHTNING_AMBIENT_GAIN,
  LIGHTNING_AMBIENT_GAIN_LIMIT,
  LIGHTNING_FLASH_INTENSITY,
  LIGHTNING_MIN_GAP_MS,
  lightningFlashCount,
  lightningLook,
  lightningTick,
  withoutLightning,
} from "../../src/sim/lightning.ts";

const seeds = fc.integer({ min: 0, max: 0xffffffff });

describe("Lightning", () => {
  // Feature: showtime, Property 37: Lightning is seeded, lights the whole scene within bounds, and reverses
  // **Validates: Requirements 13.6, 13.7, 13.14, 13.15, 44.11, 29.35, 55.20**
  it("Property 37: flash counts are 1 or 2, a pure function of the Seed and index, and both occur in every 20 events", () => {
    fc.assert(
      fc.property(seeds, fc.integer({ min: 0, max: 5000 }), (seed, start) => {
        const counts = Array.from({ length: 20 }, (_, i) => lightningFlashCount(seed, start + i));
        for (const c of counts) expect([1, 2]).toContain(c);
        expect(counts).toContain(1);
        expect(counts).toContain(2);
        expect(Array.from({ length: 20 }, (_, i) => lightningFlashCount(seed, start + i))).toEqual(counts);
      }),
      { numRuns: 300 },
    );
  });

  it("Property 37: a scheduler flashes lightningFlashCount times per event, at most 8 s apart events never closer", () => {
    fc.assert(
      fc.property(seeds, (seed) => {
        let state = createLightning({ seed, now: 0, firstDelayMs: 0 });
        const perEvent = new Map<number, number[]>();
        for (let now = 0; now <= 200_000; now += 40) {
          const out = lightningTick(state, now, false);
          state = out.state;
          for (const f of out.flashes) perEvent.set(f.event, [...(perEvent.get(f.event) ?? []), f.at]);
        }
        expect(perEvent.size).toBeGreaterThanOrEqual(10);
        const starts: number[] = [];
        const lastEvent = Math.max(...perEvent.keys());
        for (const [event, times] of perEvent) {
          // The last event may be cut by the end of the run before its second flash.
          if (event === lastEvent) continue;
          expect(times.length).toBe(lightningFlashCount(seed, event));
          starts.push(Math.min(...times));
        }
        starts.sort((a, b) => a - b);
        for (let i = 1; i < starts.length; i++) expect((starts[i] ?? 0) - (starts[i - 1] ?? 0)).toBeGreaterThanOrEqual(LIGHTNING_MIN_GAP_MS);
      }),
      { numRuns: 20 },
    );
  });

  it("Property 37: the look lights the whole scene within bounds and is the identity at 0", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 5, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), fc.boolean(), (ambient, level, reduced) => {
        const look = lightningLook(ambient, level, reduced);
        expect(look.skyMix).toBeGreaterThanOrEqual(0);
        expect(look.skyMix).toBeLessThanOrEqual(1);
        expect(look.ambient).toBeGreaterThanOrEqual(ambient);
        expect(look.ambient).toBeLessThanOrEqual(ambient * LIGHTNING_AMBIENT_GAIN_LIMIT + 1e-12);
        expect(look.flashLight).toBeGreaterThanOrEqual(0);
        expect(look.flashLight).toBeLessThanOrEqual(LIGHTNING_FLASH_INTENSITY);
        if (reduced || level === 0) expect(look).toEqual(withoutLightning(ambient));
        else {
          expect(look.skyMix).toBeCloseTo(level, 12);
          expect(look.ambient).toBeCloseTo(ambient * (1 + (LIGHTNING_AMBIENT_GAIN - 1) * level), 9);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("Property 37: the look rises with the level, and an ended event returns to the current state", () => {
    fc.assert(
      fc.property(fc.double({ min: 0.01, max: 3, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (ambient, a, b) => {
        const lo = lightningLook(ambient, Math.min(a, b), false);
        const hi = lightningLook(ambient, Math.max(a, b), false);
        expect(hi.skyMix).toBeGreaterThanOrEqual(lo.skyMix);
        expect(hi.ambient).toBeGreaterThanOrEqual(lo.ambient);
        expect(hi.flashLight).toBeGreaterThanOrEqual(lo.flashLight);
        expect(lightningLook(ambient, 0, false)).toEqual(withoutLightning(ambient));
      }),
      { numRuns: 200 },
    );
  });
});

describe("Lightning unit tests (Requirement 29.35)", () => {
  it("the ambient gain is at most 3 and above 1", () => {
    expect(LIGHTNING_AMBIENT_GAIN).toBeGreaterThan(1);
    expect(LIGHTNING_AMBIENT_GAIN).toBeLessThanOrEqual(LIGHTNING_AMBIENT_GAIN_LIMIT);
    expect(LIGHTNING_AMBIENT_GAIN_LIMIT).toBe(3);
  });

  it("gives the same counts for the same Seed", () => {
    const a = Array.from({ length: 40 }, (_, i) => lightningFlashCount(12345, i));
    const b = Array.from({ length: 40 }, (_, i) => lightningFlashCount(12345, i));
    expect(a).toEqual(b);
  });

  it("every run of 20 consecutive events has both counts, for 100 generated Seeds", () => {
    for (let k = 0; k < 100; k++) {
      const seed = (Math.imul(k + 1, 2654435761) ^ (k * 97)) >>> 0;
      for (let start = 0; start < 60; start++) {
        const counts = new Set(Array.from({ length: 20 }, (_, i) => lightningFlashCount(seed, start + i)));
        expect([...counts].sort(), `seed ${seed} events ${start}..${start + 19}`).toEqual([1, 2]);
      }
    }
  });

  it("a level that is not a number, or any level under reduced motion, shows no lightning", () => {
    expect(effectiveLightning(Number.NaN, false)).toBe(0);
    expect(effectiveLightning(1, true)).toBe(0);
    expect(effectiveLightning(7, false)).toBe(1);
    expect(effectiveLightning(-2, false)).toBe(0);
  });
});
