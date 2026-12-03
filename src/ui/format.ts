// Display text built from model values. All words come from en.json.
import type { Household, Pet, Survivor, SurvivorType } from "../model/household.ts";
import { survivorLabel } from "../model/household.ts";
import type { ThreatId } from "../model/threat.ts";
import { displayWaterNeeded } from "../model/units.ts";
import type { UnitSystem } from "../model/units.ts";
import type { TailoredQuantity } from "../sim/autopsy.ts";
import { t } from "../i18n/index.ts";

export const survivorTypeLabel = (type: SurvivorType): string => t(`survivor.type.${type}`);
export const threatLabel = (id: ThreatId): string => t(`threat.${id}.label`);
export const unitWord = (unit: UnitSystem): string => t(`item.water.unit.${unit}`);

export function labelOf(household: Household, survivor: Survivor): string {
  return survivorLabel(household, survivor, survivorTypeLabel);
}

/** "dog 1", "cat 1", "dog 2": pets are numbered per type. */
export function petLabel(household: Household, pet: Pet): string {
  const n = household.pets.filter((p) => p.type === pet.type).findIndex((p) => p.id === pet.id) + 1;
  return `${t(`pet.type.${pet.type}`)} ${n}`;
}

/** The name used in a story line: a survivor's name, a generated label, or "the family". */
export function storyName(household: Household, eventIndex: number): string {
  const survivors = household.survivors;
  if (survivors.length === 0) return t("night.family");
  const s = survivors[eventIndex % survivors.length]!;
  return labelOf(household, s);
}

/** Flag notes for wallet cards and the plan page. Empty string when there are none. */
export function medicalNotes(survivor: Survivor): string {
  const f = survivor.flags;
  const notes: string[] = [];
  if (f.wearsGlassesOrContacts) notes.push(t("manual.medical.glasses"));
  if (f.takesMedication) notes.push(t("manual.medical.medication"));
  if (f.medicationNeedsRefrigeration) notes.push(t("manual.medical.refrigerated"));
  if (f.usesPoweredMedicalDevice) notes.push(t("manual.medical.device"));
  return notes.join("; ");
}

export function quantityText(q: TailoredQuantity, unit: UnitSystem): string | null {
  switch (q.kind) {
    case "none":
      return null;
    case "water":
      return t("quantity.amount", { n: displayWaterNeeded(q.gallons, unit), unit: unitWord(unit) });
    case "count":
      return t(`quantity.${q.itemId}`, { n: q.amount });
    case "fixed":
      return t("quantity.amount", { n: q.amount, unit: t(q.unitKey) });
  }
}

/** A source URL shown as readable text, for example "www.ready.gov/kit". */
export function sourceText(url: string): string {
  return url.replace(/^https?:\/\//, "");
}