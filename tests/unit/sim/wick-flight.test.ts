import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  MANEUVERS,
  MANEUVER_GAP_MIN_S,
  MANEUVER_MS,
  MAX_FLIGHT_RADIUS,
  REST_OFFSET,
  SPIN_MS,
  clampToBounds,
  floatBob,
  maneuverAt,
  maneuverKind,
  spinAt,
  wickOffset,
  wickYaw,
} from "../../../src/sim/wick-flight.ts";

const seed = fc.integer({ min: 0, max: 0xffffffff });

describe("Wick's flight (round 3 Requirement 26)", () => {
  it("every maneuver lasts 2.5 s or less, and the list has the four named ones", () => {
    expect([...MANEUVERS].sort()).toEqual(["figureEight", "loop", "peek", "swoop"]);
    for (const m of MANEUVERS) expect(MANEUVER_MS[m]).toBeLessThanOrEqual(2500);
  });

  it("starts a maneuver every 4 to 7 seconds, never the same kind twice in a row", () => {
    for (const s of [1, 7, 42, 99]) {
      let last: string | null = null;
      let starts = 0;
      let prevEnd = 0;
      for (let t = 0; t < 120_000; t += 20) {
        const m = maneuverAt(t, s);
        if (m && m.progress < 0.01 && m.kind !== last) {
          expect(t - prevEnd).toBeGreaterThanOrEqual(MANEUVER_GAP_MIN_S * 1000 - 60);
          last = m.kind;
          starts++;
          prevEnd = t + MANEUVER_MS[m.kind];
        }
      }
      expect(starts).toBeGreaterThan(8);
      for (let k = 1; k < 30; k++) expect(maneuverKind(s, k)).not.toBe(maneuverKind(s, k - 1));
    }
  });

  it("holds the rest slot with no bob and no maneuver under reduced motion", () => {
    for (let t = 0; t < 60_000; t += 777) expect(wickOffset(t, 5, true)).toEqual(REST_OFFSET);
  });

  it("floats with a bob at rest and spins for 700 ms when an item is found", () => {
    expect(Math.abs(floatBob(600, 3))).toBeGreaterThan(0);
    expect(spinAt(-1)).toBeNull();
    expect(spinAt(SPIN_MS)).toBeNull();
    expect(spinAt(SPIN_MS / 2)?.yaw).toBeGreaterThan(0);
    expect(spinAt(SPIN_MS - 1)?.yaw).toBeCloseTo(Math.PI * 2, 1);
  });

  it("faces where he goes while moving and the Player when talking or still", () => {
    expect(wickYaw(2, 0, 0, 1, false)).toBeCloseTo(Math.PI / 2);
    expect(wickYaw(2, 0, 0, 1, true)).toBeCloseTo(0);
    expect(wickYaw(0.01, 0, 1, 0, false)).toBeCloseTo(Math.PI / 2);
    expect(wickYaw(0.01, 0, 1, 0, false, 0.5)).toBe(0.5);
    expect(wickYaw(0.01, 0, 1, 0, true, 0.5)).toBeCloseTo(Math.PI / 2);
  });

  it("clamps a point to the room", () => {
    expect(clampToBounds(-5, 9, { x0: 0, x1: 4, z0: -5, z1: -0.3 })).toEqual({ x: 0, z: -0.3 });
  });
});

describe("Wick's flight properties", () => {
  it("never strays beyond MAX_FLIGHT_RADIUS and is continuous in time", () => {
    fc.assert(
      fc.property(seed, fc.double({ min: 0, max: 120_000, noNaN: true }), (s, t) => {
        const a = wickOffset(t, s, false);
        const b = wickOffset(t + 16, s, false);
        expect(Math.hypot(a.r, a.f)).toBeLessThanOrEqual(MAX_FLIGHT_RADIUS + 1e-9);
        expect(a.u).toBeGreaterThan(0.1);
        expect(Math.hypot(a.r - b.r, a.f - b.f, a.u - b.u)).toBeLessThan(0.12);
      }),
      { numRuns: 300 },
    );
  });

  it("starts every maneuver at the rest slot (apart from the bob)", () => {
    fc.assert(
      fc.property(seed, (s) => {
        let seen = 0;
        for (let t = 0; t < 60_000 && seen < 3; t += 10) {
          const m = maneuverAt(t, s);
          if (m && m.progress < 0.005) {
            seen++;
            const o = wickOffset(t, s, false);
            expect(Math.abs(o.r - REST_OFFSET.r)).toBeLessThan(0.1);
            expect(Math.abs(o.f - REST_OFFSET.f)).toBeLessThan(0.1);
            expect(Math.abs(o.u - REST_OFFSET.u)).toBeLessThan(0.1);
          }
        }
      }),
      { numRuns: 30 },
    );
  });
});
