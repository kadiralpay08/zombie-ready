// Water units and the scenario's water need. Pure.
// Water is stored in US gallons at full precision and converted only for display.

export type UnitSystem = "us" | "metric";

/** Liters in one US gallon (exact by definition). */
export const LITERS_PER_GALLON = 3.785411784;

/** The scenario lasts three days (Scenario_Brief). */
export const SCENARIO_DAYS = 3;

/** Guidance: one gallon per person per day (ready.gov/kit). */
export const GALLONS_PER_PERSON_PER_DAY = 1;

/**
 * Water_Need: survivors × 1 gallon × 3 days. The guidance gives no quantity for pet
 * water, so pets never change this value.
 */
export function waterNeedGallons(survivorCount: number): number {
  return survivorCount * GALLONS_PER_PERSON_PER_DAY * SCENARIO_DAYS;
}

/** Convert stored gallons into the display unit without rounding. */
export function gallonsToUnit(gallons: number, unit: UnitSystem): number {
  return unit === "us" ? gallons : gallons * LITERS_PER_GALLON;
}

/** Convert an amount entered in the display unit into stored gallons without rounding. */
export function unitToGallons(amount: number, unit: UnitSystem): number {
  return unit === "us" ? amount : amount / LITERS_PER_GALLON;
}

/** Round to the nearest 0.1, halves away from zero. Display only. */
export function roundToTenth(value: number): number {
  return Math.round(value * 10 + Number.EPSILON * Math.sign(value)) / 10;
}

/**
 * Round up to the next 0.1, for quantities the household needs to buy (Requirement 5.5, 7.2).
 * A tiny tolerance keeps exact tenths (12.0, 45.4) from being pushed up by float noise.
 */
export function ceilToTenth(value: number): number {
  const scaled = value * 10;
  const nearest = Math.round(scaled);
  return (Math.abs(scaled - nearest) < 1e-9 ? nearest : Math.ceil(scaled)) / 10;
}

/** Stored gallons shown in the chosen unit, rounded to the nearest 0.1 (Requirement 2.4). */
export function displayWater(gallons: number, unit: UnitSystem): number {
  return roundToTenth(gallonsToUnit(gallons, unit));
}

/** A needed water amount in the chosen unit, rounded up to the next 0.1. */
export function displayWaterNeeded(gallons: number, unit: UnitSystem): number {
  return ceilToTenth(gallonsToUnit(gallons, unit));
}