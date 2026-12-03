// Scoring rules for one event: who it applies to, whether the household passes, and the
// damage after threat modifiers, rounded half up (Requirement 8.7 to 8.10). Pure.
import type { AppliesWhenId, DamageRule, EventDefinition, RequirementId, TierConditionId } from "../data/loaders/events.loader.ts";
import type { ThreatCatalogEntry } from "../data/loaders/threats.loader.ts";
import { hasFlag, hasType } from "../model/household.ts";
import type { Household } from "../model/household.ts";
import type { Inventory } from "../model/inventory.ts";
import type { Plan } from "../model/plan.ts";
import type { ThreatId } from "../model/threat.ts";
import { waterNeedGallons } from "../model/units.ts";

export interface SimInput {
  readonly household: Household;
  readonly inventory: Inventory;
  readonly plan: Plan;
  readonly threat: ThreatId;
}

const people = (i: SimInput): number => i.household.survivors.length;
const hasPets = (i: SimInput): boolean => i.household.pets.length > 0;

/**
 * Round to the nearest whole number with halves rounding up. Damage is never negative.
 * The small tolerance absorbs floating-point noise, so a product such as 25 × 1.3 that the
 * brief means as 32.5 always rounds to 33.
 */
export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5 + 1e-9);
}

export const APPLIES_WHEN: Readonly<
  Record<AppliesWhenId, (input: SimInput, eventId: string, threat: ThreatCatalogEntry) => boolean>
> = {
  always: () => true,
  twoOrMorePeople: (i) => people(i) >= 2,
  infant: (i) => hasType(i.household, "infant"),
  glasses: (i) => hasFlag(i.household, "wearsGlassesOrContacts"),
  medication: (i) => hasFlag(i.household, "takesMedication"),
  device: (i) => hasFlag(i.household, "usesPoweredMedicalDevice"),
  threatEnabled: (_i, eventId, threat) => threat.enablesEventIds.includes(eventId),
};

export const TIER_CONDITIONS: Readonly<Record<TierConditionId, (input: SimInput) => boolean>> = {
  noFlashlights: (i) => i.inventory.flashlights === 0,
  notEnoughFlashlightsOrNoBatteries: (i) => i.inventory.flashlights < people(i) || !i.inventory.has.extraBatteries,
  lessThanThreeDaysOfFood: (i) => i.inventory.daysOfFood < 3,
  noCanOpener: (i) => !i.inventory.has.canOpener,
};

/**
 * Number of missing evacuation items: packed go-bag, local maps, cash, important documents
 * and a car at least half full, plus, with pets, a pet-friendly destination and pet food
 * and extra water for the pet (Requirement 8.10).
 */
export function evacuationMissing(i: SimInput): number {
  const { has } = i.inventory;
  const plan = i.plan.items;
  const ready = [has.goBag, has.localMaps, has.cash, has.importantDocuments, plan.carHalfFull];
  if (hasPets(i)) ready.push(plan.petFriendlyDestination, has.petFoodAndWater);
  return ready.filter((ok) => !ok).length;
}

export const REQUIREMENTS: Readonly<Record<RequirementId, (input: SimInput) => boolean>> = {
  radioOrAlerts: (i) => i.inventory.has.radio || i.plan.items.emergencyAlertsOn,
  meetingPlaceAndContact: (i) => i.plan.items.familyMeetingPlace && i.plan.items.outOfAreaContact,
  flashlightsAndBatteries: (i) =>
    !TIER_CONDITIONS.noFlashlights(i) && !TIER_CONDITIONS.notEnoughFlashlightsOrNoBatteries(i),
  powerBank: (i) => i.inventory.has.powerBank,
  infantSupplies: (i) => i.inventory.has.infantSupplies,
  foodAndCanOpener: (i) => !TIER_CONDITIONS.lessThanThreeDaysOfFood(i) && !TIER_CONDITIONS.noCanOpener(i),
  water: (i) => i.inventory.waterGallons >= waterNeedGallons(people(i)),
  firstAidKit: (i) => i.inventory.has.firstAidKit,
  spareGlasses: (i) => i.inventory.has.spareGlasses,
  // Talked to a doctor or pharmacist about the prescription supply, plus, with refrigerated
  // medication, a power outage plan for it from the medical provider.
  medicationPlan: (i) =>
    i.inventory.has.medicationPlanConfirmed &&
    (!hasFlag(i.household, "medicationNeedsRefrigeration") || i.inventory.has.refrigeratedMedicinePlanConfirmed),
  devicePlan: (i) => i.inventory.has.devicePowerPlanConfirmed,
  shutoffsAndWrench: (i) => i.plan.items.knowsShutoffs && i.inventory.has.wrenchOrPliers,
  evacuationItems: (i) => evacuationMissing(i) === 0,
  masksAndSheeting: (i) => i.inventory.has.dustMasks && i.inventory.has.shelterInPlaceKit,
  blanketsAndClothes: (i) => i.inventory.blankets >= people(i) && i.inventory.has.changeOfClothes,
  sanitation: (i) => i.inventory.has.sanitationSupplies && i.inventory.has.soapOrSanitizer,
  coDetectors: (i) => i.plan.items.coDetectorsEveryLevel,
  whistle: (i) => i.inventory.has.whistle,
  none: () => true,
};

/** Damage of a failed event before threat modifiers and rounding. */
export function rawDamage(rule: DamageRule, i: SimInput): number {
  switch (rule.kind) {
    case "flat":
      return rule.amount;
    case "tiered":
      for (const tier of rule.tiers) if (TIER_CONDITIONS[tier.condition](i)) return tier.amount;
      return 0;
    case "proportionalWater": {
      const need = waterNeedGallons(people(i));
      if (need <= 0) return 0;
      const have = Math.min(Math.max(i.inventory.waterGallons, 0), need);
      return rule.maxAmount * (1 - have / need);
    }
    case "evacuationItems":
      return Math.min(rule.cap, rule.perItem * evacuationMissing(i));
    case "none":
      return 0;
  }
}

/**
 * Damage subtracted for one event: 0 when it passes; otherwise the raw damage times the
 * threat's multiplier, or the threat's fixed damage when it sets one, rounded half up.
 */
export function eventDamage(event: EventDefinition, i: SimInput, threat: ThreatCatalogEntry, passed: boolean): number {
  if (passed) return 0;
  const raw = rawDamage(event.damageRule, i);
  if (raw <= 0) return 0;
  const modifier = threat.modifiers.find((m) => m.eventId === event.id);
  if (modifier !== undefined && "fixedDamage" in modifier) return modifier.fixedDamage;
  const multiplier = modifier !== undefined && "multiplier" in modifier ? modifier.multiplier : 1;
  return roundHalfUp(raw * multiplier);
}