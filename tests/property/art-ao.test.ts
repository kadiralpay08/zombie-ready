import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../src/data/loaders/room-map.loader.ts";
import { roomBox } from "../../src/sim/house-layout.ts";
import { AO_MIN, aoFactor } from "../../src/ui/three/art/ao.ts";
import type { Rect } from "../../src/ui/three/art/ao.ts";
import { FLICKER_MAX, FLICKER_MIN, flicker } from "../../src/ui/three/art/art-math.ts";

const RUNS = { numRuns: 300 };
const coord = fc.double({ min: -30, max: 30, noNaN: true, noDefaultInfinity: true });
const room = fc.constantFrom(...STAGE_ROOM_IDS);
const rect: fc.Arbitrary<Rect> = fc
  .tuple(coord, coord, fc.double({ min: 0.05, max: 4, noNaN: true }), fc.double({ min: 0.05, max: 4, noNaN: true }))
  .map(([x, z, w, d]) => ({ x0: x, z0: z, x1: x + w, z1: z + d }));

describe("Baked_AO", () => {
  // Feature: art-pass, Property 1: the Baked_AO factor stays in [0.55, 1]
  // For all points, rooms, footprint lists and wall options, aoFactor is a finite number in
  // [AO_MIN, 1], so it never brightens a color and never turns it black.
  // **Validates: Requirements 3.1, 3.3**
  it("Property 1: stays in [AO_MIN, 1]", () => {
    fc.assert(
      fc.property(coord, coord, coord, room, fc.array(rect, { maxLength: 5 }), fc.boolean(), (x, y, z, r, prints, walls) => {
        const f = aoFactor({ x, y, z }, roomBox(r), prints, { walls });
        expect(Number.isFinite(f)).toBe(true);
        expect(f).toBeGreaterThanOrEqual(AO_MIN);
        expect(f).toBeLessThanOrEqual(1);
      }),
      RUNS,
    );
  });

  // Feature: art-pass, Property 2: footprints only darken
  // For all points and footprint lists, adding a footprint never raises the factor.
  // **Validates: Requirements 3.2, 3.3**
  it("Property 2: adding a footprint never brightens", () => {
    fc.assert(
      fc.property(coord, fc.double({ min: -0.1, max: 3, noNaN: true }), coord, room, fc.array(rect, { maxLength: 4 }), rect, (x, y, z, r, prints, extra) => {
        const b = roomBox(r);
        expect(aoFactor({ x, y, z }, b, [...prints, extra])).toBeLessThanOrEqual(aoFactor({ x, y, z }, b, prints) + 1e-12);
      }),
      RUNS,
    );
  });
});

describe("candle flicker", () => {
  // Feature: art-pass, Property 3: the candle flicker is calm
  // For all times and seeds, the flicker level is in [0.8, 1], and over any 16 ms step it changes
  // by less than 0.03, so it never flashes.
  // **Validates: Requirements 10.5**
  it("Property 3: stays in range and changes smoothly", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1e7, noNaN: true }), fc.integer({ min: 0, max: 10000 }), (t, seed) => {
        const a = flicker(t, seed);
        const b = flicker(t + 16, seed);
        expect(a).toBeGreaterThanOrEqual(FLICKER_MIN);
        expect(a).toBeLessThanOrEqual(FLICKER_MAX);
        expect(Math.abs(a - b)).toBeLessThan(0.03);
      }),
      RUNS,
    );
  });
});
