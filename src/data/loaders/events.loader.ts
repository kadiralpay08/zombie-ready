// Event_Catalog loader. The catalog is declarative: predicates are referenced by id and
// implemented in src/sim, which has a test that every id below is implemented. Pure.
import { BOOLEAN_ITEM_IDS } from "../../model/inventory.ts";
import type { BooleanItemId } from "../../model/inventory.ts";
import { PLAN_ITEM_IDS } from "../../model/plan.ts";
import type { PlanItemId } from "../../model/plan.ts";
import { isGuidanceUrl } from "../guidance.ts";
import { assertCatalog, check, isRecord } from "./validate.ts";

export const APPLIES_WHEN_IDS = [
  "always",
  "twoOrMorePeople",
  "infant",
  "glasses",
  "medication",
  "device",
  "threatEnabled",
] as const;
export type AppliesWhenId = (typeof APPLIES_WHEN_IDS)[number];

export const REQUIREMENT_IDS = [
  "radioOrAlerts",
  "meetingPlaceAndContact",
  "flashlightsAndBatteries",
  "powerBank",
  "infantSupplies",
  "foodAndCanOpener",
  "water",
  "firstAidKit",
  "spareGlasses",
  "medicationPlan",
  "devicePlan",
  "shutoffsAndWrench",
  "evacuationItems",
  "masksAndSheeting",
  "blanketsAndClothes",
  "sanitation",
  "coDetectors",
  "whistle",
  "none",
] as const;
export type RequirementId = (typeof REQUIREMENT_IDS)[number];

export const TIER_CONDITION_IDS = [
  "noFlashlights",
  "notEnoughFlashlightsOrNoBatteries",
  "lessThanThreeDaysOfFood",
  "noCanOpener",
] as const;
export type TierConditionId = (typeof TIER_CONDITION_IDS)[number];

export const STORY_MAX_LENGTH = 280;

export type DamageRule =
  | { readonly kind: "flat"; readonly amount: number }
  | { readonly kind: "tiered"; readonly tiers: readonly { readonly condition: TierConditionId; readonly amount: number }[] }
  | { readonly kind: "proportionalWater"; readonly maxAmount: number }
  | { readonly kind: "evacuationItems"; readonly perItem: number; readonly cap: number }
  | { readonly kind: "none" };

export type FixQuantity =
  | { readonly kind: "none" }
  | { readonly kind: "water" }
  | { readonly kind: "perSurvivor"; readonly id: "flashlights" | "blankets" }
  | { readonly kind: "fixed"; readonly amount: number; readonly unitKey: string };

export type FixAction =
  | { readonly set: "item"; readonly id: BooleanItemId; readonly petsOnly?: boolean }
  | { readonly set: "plan"; readonly id: PlanItemId; readonly petsOnly?: boolean }
  | { readonly set: "perSurvivor"; readonly id: "flashlights" | "blankets" }
  | { readonly set: "atLeast"; readonly id: "daysOfFood"; readonly value: number }
  | { readonly set: "waterNeed" };

export interface EventFix {
  readonly textKey: string;
  readonly sourceUrl: string;
  readonly quantity: FixQuantity;
  readonly actions: readonly FixAction[];
}

export interface EventDefinition {
  readonly id: string;
  readonly hour: number;
  readonly titleKey: string;
  readonly appliesWhen: AppliesWhenId;
  readonly requirement: RequirementId;
  readonly damageRule: DamageRule;
  /** Medication or medical-device event: the fix is always to talk to a provider. */
  readonly medical: boolean;
  readonly storyKeys: readonly string[];
  readonly realLifeLineKey: string;
  readonly realLifeSourceUrl: string;
  /** Null only for the Dawn event, which cannot fail. */
  readonly fix: EventFix | null;
}

const includes = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);
const positiveInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0;
const PROVIDER = /doctor|pharmacist|medical provider/i;

function parseDamageRule(raw: unknown, id: string): DamageRule {
  check(isRecord(raw), "events", id, "damageRule must be an object");
  switch (raw.kind) {
    case "flat":
      check(positiveInt(raw.amount), "events", id, "flat damage must be a positive whole number");
      return { kind: "flat", amount: raw.amount };
    case "tiered": {
      const tiers = raw.tiers;
      check(Array.isArray(tiers) && tiers.length > 0, "events", id, "tiered damage needs tiers");
      const parsed = tiers.map((t: unknown) => {
        check(isRecord(t) && includes(TIER_CONDITION_IDS, t.condition), "events", id, "unknown tier condition");
        check(positiveInt(t.amount), "events", id, "tier amount must be a positive whole number");
        return { condition: t.condition, amount: t.amount };
      });
      for (let i = 1; i < parsed.length; i++) {
        check(parsed[i - 1]!.amount > parsed[i]!.amount, "events", id, "tiers must be listed highest damage first");
      }
      return { kind: "tiered", tiers: parsed };
    }
    case "proportionalWater":
      check(positiveInt(raw.maxAmount), "events", id, "maxAmount must be a positive whole number");
      return { kind: "proportionalWater", maxAmount: raw.maxAmount };
    case "evacuationItems":
      check(positiveInt(raw.perItem) && positiveInt(raw.cap), "events", id, "perItem and cap must be positive whole numbers");
      return { kind: "evacuationItems", perItem: raw.perItem, cap: raw.cap };
    case "none":
      return { kind: "none" };
    default:
      check(false, "events", id, "unknown damageRule kind");
  }
}

function parseQuantity(raw: unknown, id: string, strings: Readonly<Record<string, string>>): FixQuantity {
  check(isRecord(raw), "events", id, "fix.quantity must be an object");
  switch (raw.kind) {
    case "none":
    case "water":
      return { kind: raw.kind };
    case "perSurvivor":
      check(raw.id === "flashlights" || raw.id === "blankets", "events", id, "perSurvivor quantity must be flashlights or blankets");
      return { kind: "perSurvivor", id: raw.id };
    case "fixed":
      check(positiveInt(raw.amount), "events", id, "fixed quantity must be a positive whole number");
      check(typeof raw.unitKey === "string" && raw.unitKey in strings, "events", id, "fixed quantity unitKey is missing from en.json");
      return { kind: "fixed", amount: raw.amount, unitKey: raw.unitKey };
    default:
      check(false, "events", id, "unknown fix.quantity kind");
  }
}

function parseAction(raw: unknown, id: string): FixAction {
  check(isRecord(raw), "events", id, "fix action must be an object");
  const petsOnly = raw.petsOnly === true ? { petsOnly: true } : {};
  switch (raw.set) {
    case "item":
      check(includes(BOOLEAN_ITEM_IDS, raw.id), "events", id, `unknown item in fix action: ${String(raw.id)}`);
      return { set: "item", id: raw.id, ...petsOnly };
    case "plan":
      check(includes(PLAN_ITEM_IDS, raw.id), "events", id, `unknown plan item in fix action: ${String(raw.id)}`);
      return { set: "plan", id: raw.id, ...petsOnly };
    case "perSurvivor":
      check(raw.id === "flashlights" || raw.id === "blankets", "events", id, "perSurvivor action must be flashlights or blankets");
      return { set: "perSurvivor", id: raw.id };
    case "atLeast":
      check(raw.id === "daysOfFood" && positiveInt(raw.value), "events", id, "atLeast action must set daysOfFood to a whole number");
      return { set: "atLeast", id: "daysOfFood", value: raw.value };
    case "waterNeed":
      return { set: "waterNeed" };
    default:
      check(false, "events", id, "unknown fix action");
  }
}

export function loadEvents(raw: unknown, strings: Readonly<Record<string, string>>): EventDefinition[] {
  const hasString = (key: unknown): key is string => typeof key === "string" && key in strings;
  const events = assertCatalog("events", raw, (entry, id): EventDefinition => {
    check(isRecord(entry), "events", id, "expected an object");
    check(typeof entry.id === "string" && entry.id !== "", "events", id, "missing id");
    const { hour, titleKey, appliesWhen, requirement, medical, storyKeys, realLifeLineKey, realLifeSourceUrl } = entry;
    check(typeof hour === "number" && Number.isInteger(hour) && hour >= 0 && hour <= 72, "events", id, "hour must be a whole number from 0 to 72");
    check(hasString(titleKey), "events", id, "titleKey is missing from en.json");
    check(includes(APPLIES_WHEN_IDS, appliesWhen), "events", id, "unknown appliesWhen");
    check(includes(REQUIREMENT_IDS, requirement), "events", id, "unknown requirement");
    check(typeof medical === "boolean", "events", id, "medical must be true or false");
    const damageRule = parseDamageRule(entry.damageRule, id);
    check((damageRule.kind === "none") === (requirement === "none"), "events", id, 'only the "none" requirement may have no damage');
    check(Array.isArray(storyKeys) && storyKeys.length > 0, "events", id, "needs at least one story variant");
    for (const key of storyKeys) {
      check(hasString(key), "events", id, `story key ${String(key)} is missing from en.json`);
      const length = [...(strings[key] ?? "")].length;
      check(length >= 1 && length <= STORY_MAX_LENGTH, "events", id, `story ${key} must be 1 to ${STORY_MAX_LENGTH} characters`);
    }
    check(hasString(realLifeLineKey), "events", id, "realLifeLineKey is missing from en.json");
    check(typeof realLifeSourceUrl === "string" && isGuidanceUrl(realLifeSourceUrl), "events", id, "realLifeSourceUrl is not a guidance URL");
    let fix: EventFix | null = null;
    if (damageRule.kind === "none") {
      check(entry.fix === null, "events", id, "an event that cannot fail has no fix");
    } else {
      const f = entry.fix;
      check(isRecord(f), "events", id, "every event that can fail needs a fix");
      check(hasString(f.textKey), "events", id, "fix.textKey is missing from en.json");
      check(typeof f.sourceUrl === "string" && isGuidanceUrl(f.sourceUrl), "events", id, "fix.sourceUrl is not a guidance URL");
      check(Array.isArray(f.actions) && f.actions.length > 0, "events", id, "fix needs at least one action");
      if (medical) check(PROVIDER.test(strings[f.textKey] ?? ""), "events", id, "a medical fix must say to talk to a doctor, pharmacist or medical provider");
      fix = {
        textKey: f.textKey,
        sourceUrl: f.sourceUrl,
        quantity: parseQuantity(f.quantity, id, strings),
        actions: f.actions.map((a: unknown) => parseAction(a, id)),
      };
    }
    return {
      id: entry.id,
      hour,
      titleKey,
      appliesWhen,
      requirement,
      damageRule,
      medical,
      storyKeys: storyKeys as string[],
      realLifeLineKey,
      realLifeSourceUrl,
      fix,
    };
  });
  for (let i = 1; i < events.length; i++) {
    check(events[i - 1]!.hour <= events[i]!.hour, "events", events[i]!.id, "events must be listed in ascending hour order");
  }
  return events;
}