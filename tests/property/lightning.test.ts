import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { createLightning, lightningTick, LIGHTNING_MIN_GAP_MS } from "../../src/sim/lightning.ts";
import type { LightningFlash } from "../../src/sim/lightning.ts";

// A tick: time step in ms (frame-like, or a big jump) and whether reduced motion is set.
const tick = fc.record({
  dt: fc.oneof({ weight: 6, arbitrary: fc.integer({ min: 0, max: 50 }) }, { weight: 1, arbitrary: fc.integer({ min: 0, max: 20_000 }) }),
  reduced: fc.oneof({ weight: 5, arbitrary: fc.constant(false) }, { weight: 1, arbitrary: fc.constant(true) }),
});

describe("lightning scheduler", () => {
  // Feature: showtime, Property 31: Lightning scheduler respects the flash limits
  // For all time sequences, the lightning scheduler produces at most 2 flashes per event, never more
  // than 3 flashes in any one second, and no flash while reduced motion is set.
  // **Validates: Requirements 13.6, 13.7, 16.3**
  it("Property 31: respects the flash limits", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0xffffffff }),
        fc.integer({ min: 0, max: 5000 }),
        fc.array(tick, { minLength: 1, maxLength: 400 }),
        (seed, firstDelayMs, ticks) => {
          let state = createLightning({ seed, now: 0, firstDelayMs });
          let now = 0;
          const flashes: LightningFlash[] = [];
          for (const { dt, reduced } of ticks) {
            now += dt;
            const out = lightningTick(state, now, reduced);
            state = out.state;
            if (reduced) {
              expect(out.flashes).toEqual([]);
              expect(out.level).toBe(0);
            }
            flashes.push(...out.flashes);
          }

          const perEvent = new Map<number, number[]>();
          for (const f of flashes) perEvent.set(f.event, [...(perEvent.get(f.event) ?? []), f.at]);
          for (const times of perEvent.values()) expect(times.length).toBeLessThanOrEqual(2);

          const firsts = [...perEvent.values()].map((t) => Math.min(...t)).sort((a, b) => a - b);
          for (let i = 1; i < firsts.length; i++) expect((firsts[i] ?? 0) - (firsts[i - 1] ?? 0)).toBeGreaterThanOrEqual(LIGHTNING_MIN_GAP_MS);

          const at = flashes.map((f) => f.at).sort((a, b) => a - b);
          for (let i = 0; i + 3 < at.length; i++) expect((at[i + 3] ?? 0) - (at[i] ?? 0)).toBeGreaterThanOrEqual(1000);
        },
      ),
      { numRuns: 300 },
    );
  });
});
