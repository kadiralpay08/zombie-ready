import { describe, expect, it } from "vitest";
import {
  LITERS_PER_GALLON,
  ceilToTenth,
  displayWater,
  displayWaterNeeded,
  gallonsToUnit,
  roundToTenth,
  unitToGallons,
  waterNeedGallons,
} from "../../../src/model/units.ts";

describe("units", () => {
  it("water need is survivors × 1 gallon × 3 days", () => {
    expect(waterNeedGallons(0)).toBe(0);
    expect(waterNeedGallons(1)).toBe(3);
    expect(waterNeedGallons(4)).toBe(12);
  });

  it("converts between gallons and liters", () => {
    expect(gallonsToUnit(1, "metric")).toBe(LITERS_PER_GALLON);
    expect(gallonsToUnit(12, "us")).toBe(12);
    expect(unitToGallons(LITERS_PER_GALLON, "metric")).toBe(1);
  });

  it("rounds display values to the nearest tenth", () => {
    expect(roundToTenth(45.42)).toBe(45.4);
    expect(roundToTenth(0.05)).toBe(0.1);
    expect(displayWater(12, "metric")).toBe(45.4);
    expect(displayWater(12, "us")).toBe(12);
  });

  it("rounds needed amounts up to the next tenth", () => {
    expect(ceilToTenth(45.42)).toBe(45.5);
    expect(ceilToTenth(12)).toBe(12);
    expect(ceilToTenth(0.3)).toBe(0.3);
    expect(displayWaterNeeded(12, "metric")).toBe(45.5);
    expect(displayWaterNeeded(3, "us")).toBe(3);
  });
});