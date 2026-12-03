import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { STRINGS } from "../../../src/i18n/index.ts";
import { candleLabel, candleMotion, candleState, candleStatusText, changeText, heightRatio, LOW_METER } from "../../../src/ui/components/candle.ts";

describe("Courage_Candle height (Requirement 5.1)", () => {
  it("is 0 at 0, 0.3 at 30, 0.31 at 31 and 1 at 100", () => {
    expect(heightRatio(0)).toBe(0);
    expect(heightRatio(30)).toBe(0.3);
    expect(heightRatio(31)).toBe(0.31);
    expect(heightRatio(100)).toBe(1);
  });

  it("is proportional to the meter and stays within 0 and 1", () => {
    fc.assert(
      fc.property(fc.integer({ min: -50, max: 150 }), (meter) => {
        const ratio = heightRatio(meter);
        expect(ratio).toBeGreaterThanOrEqual(0);
        expect(ratio).toBeLessThanOrEqual(1);
        if (meter >= 0 && meter <= 100) expect(ratio).toBeCloseTo(meter / 100, 10);
      }),
    );
  });
});

describe("Courage_Candle text (Requirements 5.2, 5.3, 5.4)", () => {
  it("reads 'Courage N of 100'", () => {
    expect(candleLabel(72)).toBe("Courage 72 of 100");
    expect(candleLabel(0)).toBe("Courage 0 of 100");
    expect(candleLabel(100)).toBe("Courage 100 of 100");
  });

  it("shows -N for damage and +N for restored points, and nothing for no change", () => {
    expect(changeText(100, 85)).toBe("-15");
    expect(changeText(40, 45)).toBe("+5");
    expect(changeText(40, 40)).toBe("");
  });

  it("keeps its strings in en.json", () => {
    for (const key of ["candle.label", "candle.low", "candle.out", "candle.lost", "candle.gained"]) expect(STRINGS[key], key).toBeDefined();
  });
});

describe("Courage_Candle Low and Out (Requirements 5.5, 5.7)", () => {
  it("is Low at 30 or below and above 0", () => {
    expect(candleState(LOW_METER)).toBe("low");
    expect(candleState(1)).toBe("low");
    expect(candleStatusText(30)).toBe("Low");
  });

  it("is not Low at 31", () => {
    expect(candleState(31)).toBe("ok");
    expect(candleStatusText(31)).toBe("");
  });

  it("is Out at 0", () => {
    expect(candleState(0)).toBe("out");
    expect(candleStatusText(0)).toBe("Out");
  });

  it("is Low exactly for meters 1 to 30", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), (m) => {
        expect(candleState(m) === "low").toBe(m >= 1 && m <= 30);
      }),
    );
  });
});

describe("Courage_Candle reduced motion (Requirements 5.6, 5.7)", () => {
  it("never animates or flickers under reduced motion, yet still reports Low", () => {
    expect(candleMotion("low", true)).toEqual({ animateHeight: false, flicker: false });
    expect(candleStatusText(20)).toBe("Low");
  });

  it("flickers only while Low when motion is allowed", () => {
    expect(candleMotion("low", false)).toEqual({ animateHeight: true, flicker: true });
    expect(candleMotion("ok", false).flicker).toBe(false);
    expect(candleMotion("out", false).flicker).toBe(false);
  });
});
