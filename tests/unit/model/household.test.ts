import { describe, expect, it } from "vitest";
import {
  EMPTY_HOUSEHOLD,
  addPet,
  addSurvivor,
  removePet,
  removeSurvivor,
  setSurvivorFlag,
  survivorLabel,
  unnamedNumber,
  updatePet,
  updateSurvivor,
} from "../../../src/model/household.ts";

const typeLabel = (t: string) => t;

describe("household", () => {
  it("adds survivors and pets with unique ids", () => {
    let h = addSurvivor(EMPTY_HOUSEHOLD, { type: "adult", name: "Ana" });
    h = addSurvivor(h, { type: "child", name: null });
    h = addPet(h, "dog");
    h = addPet(h, "cat");
    expect(h.survivors.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(h.pets.map((p) => [p.id, p.type])).toEqual([["p1", "dog"], ["p2", "cat"]]);
  });

  it("never reuses an id after a removal", () => {
    let h = addSurvivor(EMPTY_HOUSEHOLD, { type: "adult", name: null });
    h = addSurvivor(h, { type: "adult", name: null });
    h = removeSurvivor(h, "s1");
    h = addSurvivor(h, { type: "teen", name: null });
    expect(h.survivors.map((s) => s.id)).toEqual(["s2", "s3"]);
  });

  it("edits and removes only the targeted entry", () => {
    let h = addSurvivor(EMPTY_HOUSEHOLD, { type: "adult", name: "Ana" });
    h = addSurvivor(h, { type: "teen", name: "Bo" });
    h = addPet(h, "dog");
    h = addPet(h, "other");
    const edited = updateSurvivor(h, "s2", { name: "Bea", type: "adult" });
    expect(edited.survivors[0]).toEqual(h.survivors[0]);
    expect(edited.survivors[1]).toMatchObject({ name: "Bea", type: "adult" });
    expect(updatePet(h, "p1", "cat").pets).toEqual([{ ...h.pets[0], type: "cat" }, h.pets[1]]);
    expect(removePet(h, "p1").pets).toEqual([h.pets[1]]);
    expect(removeSurvivor(h, "s1").survivors).toEqual([h.survivors[1]]);
  });

  it("numbers unnamed survivors per type in household order", () => {
    let h = addSurvivor(EMPTY_HOUSEHOLD, { type: "child", name: null });
    h = addSurvivor(h, { type: "adult", name: null });
    h = addSurvivor(h, { type: "child", name: "Cleo" });
    h = addSurvivor(h, { type: "child", name: null });
    const labels = h.survivors.map((s) => survivorLabel(h, s, typeLabel));
    expect(labels).toEqual(["child 1", "adult 1", "Cleo", "child 2"]);
    expect(unnamedNumber(h, "s3")).toBeNull();
  });

  it("changes only the chosen flag", () => {
    const h = addSurvivor(EMPTY_HOUSEHOLD, { type: "adult", name: null });
    const r = setSurvivorFlag(h, "s1", "wearsGlassesOrContacts", true);
    expect(r.refused).toBeNull();
    expect(r.household.survivors[0]?.flags).toEqual({
      wearsGlassesOrContacts: true,
      takesMedication: false,
      medicationNeedsRefrigeration: false,
      usesPoweredMedicalDevice: false,
    });
  });

  it("refrigerated medication also sets daily medication", () => {
    const h = addSurvivor(EMPTY_HOUSEHOLD, { type: "olderAdult", name: null });
    const r = setSurvivorFlag(h, "s1", "medicationNeedsRefrigeration", true);
    expect(r.household.survivors[0]?.flags).toMatchObject({
      takesMedication: true,
      medicationNeedsRefrigeration: true,
    });
  });

  it("refuses to clear daily medication while refrigeration is set", () => {
    const h0 = addSurvivor(EMPTY_HOUSEHOLD, { type: "adult", name: null });
    const h1 = setSurvivorFlag(h0, "s1", "medicationNeedsRefrigeration", true).household;
    const r = setSurvivorFlag(h1, "s1", "takesMedication", false);
    expect(r.refused).toBe("refrigerationRequiresMedication");
    expect(r.household).toBe(h1);
  });

  it("couples flags passed when adding a survivor", () => {
    const h = addSurvivor(EMPTY_HOUSEHOLD, {
      type: "adult",
      name: null,
      flags: { medicationNeedsRefrigeration: true },
    });
    expect(h.survivors[0]?.flags.takesMedication).toBe(true);
  });
});