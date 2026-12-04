import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { TRACK_LABEL_HOURS, assignLanes, hourPosition, laneCount } from "../../../src/sim/timeline.ts";

const RUNS = { numRuns: 300 };

describe("hourPosition", () => {
  it("maps 0 to 0, 72 to 100 and clamps outside", () => {
    expect(hourPosition(0)).toBe(0);
    expect(hourPosition(36)).toBe(50);
    expect(hourPosition(72)).toBe(100);
    expect(hourPosition(-5)).toBe(0);
    expect(hourPosition(200)).toBe(100);
    expect(hourPosition(Number.NaN)).toBe(0);
    expect(hourPosition(Number.POSITIVE_INFINITY)).toBe(100);
    expect(TRACK_LABEL_HOURS).toEqual([0, 24, 48, 72]);
  });

  it("is nondecreasing and bounded", () => {
    fc.assert(
      fc.property(fc.double({ noNaN: true }), fc.double({ noNaN: true }), (a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(hourPosition(lo)).toBeLessThanOrEqual(hourPosition(hi));
        expect(hourPosition(a)).toBeGreaterThanOrEqual(0);
        expect(hourPosition(a)).toBeLessThanOrEqual(100);
      }),
      RUNS,
    );
  });
});

describe("assignLanes", () => {
  it("puts close markers on separate lanes and far ones on lane 0", () => {
    expect(assignLanes([{ hour: 0 }, { hour: 24 }, { hour: 48 }], 5)).toEqual([0, 0, 0]);
    expect(assignLanes([{ hour: 24 }, { hour: 24 }, { hour: 25 }, { hour: 40 }], 5)).toEqual([0, 1, 2, 0]);
    expect(assignLanes([], 5)).toEqual([]);
    expect(laneCount(assignLanes([{ hour: 24 }, { hour: 24 }], 5))).toBe(2);
    expect(laneCount([])).toBe(0);
  });

  it("never leaves two markers of one lane closer than the gap", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 72 }), { maxLength: 30 }), fc.double({ min: 0.5, max: 20, noNaN: true }), (hours, gap) => {
        const markers = hours.map((hour) => ({ hour }));
        const lanes = assignLanes(markers, gap);
        expect(lanes).toHaveLength(markers.length);
        expect(assignLanes(markers, gap)).toEqual(lanes);
        for (let i = 0; i < markers.length; i++) {
          for (let j = i + 1; j < markers.length; j++) {
            if (lanes[i] !== lanes[j]) continue;
            expect(Math.abs(hourPosition(hours[i]!) - hourPosition(hours[j]!))).toBeGreaterThanOrEqual(gap);
          }
        }
      }),
      RUNS,
    );
  });
});
