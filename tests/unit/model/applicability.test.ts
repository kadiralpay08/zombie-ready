import { describe, expect, it } from "vitest";
import { itemApplies } from "../../../src/model/applicability.ts";
import { household } from "../../helpers/sim-fixtures.ts";

// Playtest fix 3: items that cannot apply are hidden.
describe("itemApplies", () => {
  const plain = household(["adult", "child"]);
  const full = household(
    ["infant", { type: "adult", flags: { wearsGlassesOrContacts: true, medicationNeedsRefrigeration: true, takesMedication: true, usesPoweredMedicalDevice: true } }],
    ["dog"],
  );
  const conditional = [
    "petFoodAndWater",
    "petFriendlyDestination",
    "infantSupplies",
    "spareGlasses",
    "medicationPlanConfirmed",
    "refrigeratedMedicinePlanConfirmed",
    "devicePowerPlanConfirmed",
  ];

  it.each(conditional)("hides %s when nobody needs it and shows it when someone does", (id) => {
    expect(itemApplies(id, plain)).toBe(false);
    expect(itemApplies(id, full)).toBe(true);
  });

  it("asks about daily medication without asking about refrigeration", () => {
    const daily = household([{ type: "adult", flags: { takesMedication: true } }]);
    expect(itemApplies("medicationPlanConfirmed", daily)).toBe(true);
    expect(itemApplies("refrigeratedMedicinePlanConfirmed", daily)).toBe(false);
  });

  it.each(["water", "radio", "whistle", "familyMeetingPlace", "carHalfFull"])("always shows %s", (id) => {
    expect(itemApplies(id, plain)).toBe(true);
  });
});