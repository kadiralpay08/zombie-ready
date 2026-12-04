// Display text built from model values. All words come from en.json.
import type { Household, Pet, Survivor, SurvivorType } from "../model/household.ts";
import { survivorLabel } from "../model/household.ts";
import type { ThreatId } from "../model/threat.ts";
import { displayWater, displayWaterNeeded } from "../model/units.ts";
import type { UnitSystem } from "../model/units.ts";
import type { ItemCatalogEntry } from "../data/loaders/items.loader.ts";
import type { MissingPart } from "../sim/fixes.ts";
import { capitalizeLabel as capitalizeFirst } from "../sim/label.ts";
import { t } from "../i18n/index.ts";

export const survivorTypeLabel = (type: SurvivorType): string => t(`survivor.type.${type}`);
export const threatLabel = (id: ThreatId): string => t(`threat.${id}.label`);
export const unitWord = (unit: UnitSystem): string => t(`item.water.unit.${unit}`);

/** A survivor's name, or a generated label such as "adult 1" ("Adult 1" at the start of a sentence). */
export function labelOf(household: Household, survivor: Survivor, sentenceStart = false): string {
  const label = survivorLabel(household, survivor, survivorTypeLabel);
  return sentenceStart ? capitalizeFirst(label) : label;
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
  // A generated label is capitalized wherever it stands ("Adult 1"); a typed name stays as typed (showtime Requirement 5).
  return s.name === null ? capitalizeFirst(labelOf(household, s)) : labelOf(household, s);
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

/** Text for one missing part of a fix, using the catalog's guidance-worded labels. */
export function missingText(part: MissingPart, unit: UnitSystem, items: readonly ItemCatalogEntry[]): string {
  const label = (id: string): string => {
    const item = items.find((i) => i.id === id);
    return item === undefined ? id : t(item.labelKey);
  };
  switch (part.kind) {
    case "item":
    case "plan":
      return label(part.id);
    case "perSurvivor":
      return t(`missing.perSurvivor.${part.id}`, { n: part.amount, have: part.have });
    case "daysOfFood":
      return t("missing.daysOfFood", { n: part.amount, have: part.have });
    case "water":
      return t("missing.water", {
        amount: displayWaterNeeded(part.gallons, unit),
        unit: unitWord(unit),
        have: displayWater(part.haveGallons, unit),
      });
  }
}

/**
 * Upper-case the first letter, for a generated label at the start of a sentence ("Adult 1").
 * The one pure function behind it is `capitalizeLabel` in src/sim/label.ts, so every screen shows the same text.
 */
export { capitalizeFirst };

/**
 * Put a survivor's name or label into a story template. Where "{name}" starts a sentence,
 * a generated label is capitalized ("Adult 1 looks around"); elsewhere it is left as is.
 */
export function fillStory(template: string, name: string): string {
  // Not an optional group: JavaScript treats an optional group that matches "" as unmatched.
  return template.replace(/(^|[.!?]["”]?\s+)\{name\}|\{name\}/g, (_m, start: string | undefined) =>
    start === undefined ? name : start + capitalizeFirst(name),
  );
}
/** A source URL shown as readable text, for example "www.ready.gov/kit". */
export function sourceText(url: string): string {
  return url.replace(/^https?:\/\//, "");
}