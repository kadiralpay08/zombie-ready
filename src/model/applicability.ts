// Which supply and plan items can apply to a household (playtest fix 3). Items that cannot
// apply are hidden, but their saved values are kept unchanged. Pure.
import { hasFlag, hasType } from "./household.ts";
import type { Household } from "./household.ts";

export function itemApplies(itemId: string, household: Household): boolean {
  switch (itemId) {
    case "petFoodAndWater":
    case "petFriendlyDestination":
      return household.pets.length > 0;
    case "infantSupplies":
      return hasType(household, "infant");
    case "spareGlasses":
      return hasFlag(household, "wearsGlassesOrContacts");
    case "medicationPlanConfirmed":
      return hasFlag(household, "takesMedication");
    case "refrigeratedMedicinePlanConfirmed":
      return hasFlag(household, "medicationNeedsRefrigeration");
    case "devicePowerPlanConfirmed":
      return hasFlag(household, "usesPoweredMedicalDevice");
    default:
      return true;
  }
}