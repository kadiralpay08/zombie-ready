// Showtime Requirement 20: pinned content. The Showtime overhaul must not change the engine
// numbers, the three game catalogs or the safety text of the Decision_Catalog. Every failure
// message names the pinned item that changed. Only the wrong-option texts, the
// Shortened_Correct_Options (listed in tests/fixtures/pinned-decisions.json) and the
// `winter-storm-heating` prompt may differ from the recorded values.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import itemsJson from "../../src/data/items.json";
import type { Household } from "../../src/model/household.ts";
import { emptyInventory } from "../../src/model/inventory.ts";
import type { Inventory } from "../../src/model/inventory.ts";
import type { Plan } from "../../src/model/plan.ts";
import type { ThreatId } from "../../src/model/threat.ts";
import { buildAutopsy } from "../../src/sim/autopsy.ts";
import { DECISION_BONUS } from "../../src/sim/decisions.ts";
import type { DecisionAnswers, DecisionOutcome } from "../../src/sim/decisions.ts";
import { SCENARIO_HOURS, START_METER, runSimulation } from "../../src/sim/engine.ts";
import type { SimulationResult } from "../../src/sim/engine.ts";
import { applyFixes } from "../../src/sim/fixes.ts";
import type { Seed } from "../../src/sim/seed.ts";
import { balanceFamily, catalogs, input, strings } from "../helpers/sim-fixtures.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const readText = (path: string): string => readFileSync(resolve(ROOT, path), "utf8");

// ---------------------------------------------------------------------------------------------
// Requirement 20.1, 20.2, 20.11: catalog files pinned by SHA-256.
// Line endings are normalized to LF before hashing, so a Windows checkout with CRLF
// (core.autocrlf=true) and an LF checkout give the same hash. Any other byte change fails.
// ---------------------------------------------------------------------------------------------
const PINNED_HASHES: Readonly<Record<string, string>> = {
  "src/data/events.json": "000981a584cbfd1cb2becd87c67066a06201d5f098a29d4ec1ec948977688b43",
  "src/data/threats.json": "eae7266d3f8f497a3e8ee07ddc54ef17960cf3251336dfeb63cf59b4e48969a6",
  "src/data/items.json": "3ab01a55d5fb1e6565bb4c52d6ec603d4c80c90ecd1aa574db281857a9ce2f5c",
};

function sha256Normalized(path: string): string {
  return createHash("sha256").update(readText(path).replace(/\r\n/g, "\n"), "utf8").digest("hex");
}

describe("pinned catalog files (Requirement 20.1, 20.2, 20.11)", () => {
  for (const [path, hash] of Object.entries(PINNED_HASHES)) {
    it(`${path} is unchanged`, () => {
      expect(sha256Normalized(path), `${path} changed: its SHA-256 no longer matches the pinned hash`).toBe(hash);
    });
  }
});

// ---------------------------------------------------------------------------------------------
// Requirement 20.11: the Supplies_Hunt reads item labels and source links only from items.json.
// No other data file under src/data may hold an item label key, or give an item its own label
// or source URL.
// ---------------------------------------------------------------------------------------------
const ITEM_IDS = new Set(itemsJson.map((i) => i.id));
const ITEM_LABEL_KEYS = new Set(itemsJson.map((i) => i.labelKey));
/**
 * The game-feel Go_Bag pool. Its entries point at an item by `itemId` but carry their own
 * `goBag.*` label keys and source URLs for the go-bag mini-game, which the Supplies_Hunt never
 * reads. It is exempt from the "own label or source URL" rule only; it may still not hold an
 * item label key.
 */
const OWN_SOURCE_EXEMPT = new Set(["go-bag-items.json"]);
const OWN_FIELDS = ["labelKey", "sourceUrl", "sourceUrls"] as const;

function dataJsonFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const full = join(dir, d.name);
    if (d.isDirectory()) return dataJsonFiles(full);
    return d.name.endsWith(".json") ? [full] : [];
  });
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const holdsOwnField = (v: unknown): boolean => isObject(v) && OWN_FIELDS.some((f) => f in v);

function itemOwnershipProblems(file: string, node: unknown, path: string, out: string[]): void {
  const exempt = OWN_SOURCE_EXEMPT.has(file);
  if (typeof node === "string") {
    if (ITEM_LABEL_KEYS.has(node)) out.push(`${file} ${path} holds the item label key ${node}`);
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((child, i) => itemOwnershipProblems(file, child, `${path}[${i}]`, out));
    return;
  }
  if (!isObject(node)) return;
  const ref = [node.itemId, node.id].find((v): v is string => typeof v === "string" && ITEM_IDS.has(v));
  if (ref !== undefined && !exempt && holdsOwnField(node)) {
    out.push(`${file} ${path} gives item ${ref} its own label key or source URL`);
  }
  for (const [key, value] of Object.entries(node)) {
    const isUrl = typeof value === "string" && /^https?:\/\//.test(value);
    if (ITEM_IDS.has(key) && !exempt && (isUrl || holdsOwnField(value))) {
      out.push(`${file} ${path}.${key} gives item ${key} its own label key or source URL`);
    }
    if (ITEM_LABEL_KEYS.has(key)) out.push(`${file} ${path} uses the item label key ${key} as a key`);
    itemOwnershipProblems(file, value, `${path}.${key}`, out);
  }
}

describe("item labels and source links live only in items.json (Requirement 20.11)", () => {
  it("no other data file under src/data holds an item label key or item source URL", () => {
    const dataDir = resolve(ROOT, "src/data");
    const files = dataJsonFiles(dataDir).map((f) => relative(dataDir, f).replace(/\\/g, "/"));
    expect(files, "src/data/items.json is missing").toContain("items.json");
    for (const name of OWN_SOURCE_EXEMPT) expect(files, `exempt file ${name} no longer exists`).toContain(name);
    const problems: string[] = [];
    for (const file of files.filter((f) => f !== "items.json")) {
      itemOwnershipProblems(file, JSON.parse(readText(`src/data/${file}`)) as unknown, "$", problems);
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Requirement 20.3: Scenario_Brief damage values, applicability and threat modifiers by literal
// values, and the three balance targets.
// ---------------------------------------------------------------------------------------------
const EVENT_PINS = [
  { id: "the-warning", hour: 0, appliesWhen: "always", requirement: "radioOrAlerts", damageRule: { kind: "flat", amount: 10 } },
  { id: "scattered", hour: 1, appliesWhen: "twoOrMorePeople", requirement: "meetingPlaceAndContact", damageRule: { kind: "flat", amount: 15 } },
  {
    id: "lights-out", hour: 3, appliesWhen: "always", requirement: "flashlightsAndBatteries",
    damageRule: { kind: "tiered", tiers: [{ condition: "noFlashlights", amount: 10 }, { condition: "notEnoughFlashlightsOrNoBatteries", amount: 5 }] },
  },
  { id: "phone-at-4", hour: 6, appliesWhen: "always", requirement: "powerBank", damageRule: { kind: "flat", amount: 10 } },
  { id: "the-hungry-baby", hour: 8, appliesWhen: "infant", requirement: "infantSupplies", damageRule: { kind: "flat", amount: 20 } },
  {
    id: "dinner-in-the-dark", hour: 10, appliesWhen: "always", requirement: "foodAndCanOpener",
    damageRule: { kind: "tiered", tiers: [{ condition: "lessThanThreeDaysOfFood", amount: 20 }, { condition: "noCanOpener", amount: 10 }] },
  },
  { id: "the-taps-run-dry", hour: 14, appliesWhen: "always", requirement: "water", damageRule: { kind: "proportionalWater", maxAmount: 35 } },
  { id: "a-cut-while-barricading", hour: 18, appliesWhen: "always", requirement: "firstAidKit", damageRule: { kind: "flat", amount: 10 } },
  { id: "lost-glasses", hour: 20, appliesWhen: "glasses", requirement: "spareGlasses", damageRule: { kind: "flat", amount: 8 } },
  { id: "medicine-check", hour: 24, appliesWhen: "medication", requirement: "medicationPlan", damageRule: { kind: "flat", amount: 25 } },
  { id: "device-down", hour: 24, appliesWhen: "device", requirement: "devicePlan", damageRule: { kind: "flat", amount: 30 } },
  { id: "hiss-in-the-kitchen", hour: 30, appliesWhen: "threatEnabled", requirement: "shutoffsAndWrench", damageRule: { kind: "flat", amount: 15 } },
  { id: "evacuation-order", hour: 36, appliesWhen: "always", requirement: "evacuationItems", damageRule: { kind: "evacuationItems", perItem: 5, cap: 25 } },
  { id: "bad-air", hour: 44, appliesWhen: "threatEnabled", requirement: "masksAndSheeting", damageRule: { kind: "flat", amount: 10 } },
  { id: "the-cold-night", hour: 50, appliesWhen: "always", requirement: "blanketsAndClothes", damageRule: { kind: "flat", amount: 10 } },
  { id: "staying-clean", hour: 56, appliesWhen: "always", requirement: "sanitation", damageRule: { kind: "flat", amount: 8 } },
  { id: "the-generator-in-the-garage", hour: 62, appliesWhen: "always", requirement: "coDetectors", damageRule: { kind: "flat", amount: 15 } },
  { id: "signal-the-rescuers", hour: 68, appliesWhen: "always", requirement: "whistle", damageRule: { kind: "flat", amount: 5 } },
  { id: "dawn", hour: 72, appliesWhen: "always", requirement: "none", damageRule: { kind: "none" } },
] as const;

const THREAT_PINS = [
  {
    id: "hurricane",
    modifiers: [{ eventId: "evacuation-order", multiplier: 1.3 }, { eventId: "the-generator-in-the-garage", multiplier: 1.5 }],
    enablesEventIds: ["hiss-in-the-kitchen"],
    extraRealLifeLineKeys: {},
  },
  { id: "tornado", modifiers: [{ eventId: "the-warning", multiplier: 2 }], enablesEventIds: ["hiss-in-the-kitchen"], extraRealLifeLineKeys: {} },
  {
    id: "flood",
    modifiers: [{ eventId: "evacuation-order", multiplier: 1.3 }],
    enablesEventIds: ["hiss-in-the-kitchen"],
    extraRealLifeLineKeys: { "evacuation-order": "threat.flood.evacuation-order.realLife" },
  },
  {
    id: "wildfire",
    modifiers: [{ eventId: "bad-air", fixedDamage: 25 }, { eventId: "evacuation-order", multiplier: 1.3 }],
    enablesEventIds: ["bad-air"],
    extraRealLifeLineKeys: {},
  },
  {
    id: "earthquake",
    modifiers: [{ eventId: "a-cut-while-barricading", multiplier: 1.5 }, { eventId: "hiss-in-the-kitchen", multiplier: 1.5 }],
    enablesEventIds: ["hiss-in-the-kitchen", "bad-air"],
    extraRealLifeLineKeys: {},
  },
  {
    id: "winterStorm",
    modifiers: [{ eventId: "the-cold-night", fixedDamage: 25 }, { eventId: "the-generator-in-the-garage", multiplier: 1.5 }],
    enablesEventIds: [],
    extraRealLifeLineKeys: {},
  },
  { id: "heatWave", modifiers: [{ eventId: "the-taps-run-dry", multiplier: 1.5 }], enablesEventIds: [], extraRealLifeLineKeys: {} },
  { id: "powerOutage", modifiers: [], enablesEventIds: ["hiss-in-the-kitchen", "bad-air"], extraRealLifeLineKeys: {} },
] as const;

describe("pinned Scenario_Brief numbers (Requirement 20.3)", () => {
  it("keeps the meter start, the scenario length and the decision bonus", () => {
    expect(START_METER, "START_METER changed").toBe(100);
    expect(SCENARIO_HOURS, "SCENARIO_HOURS changed").toBe(72);
    expect(DECISION_BONUS, "DECISION_BONUS changed").toBe(5);
  });

  it("keeps the event list and order", () => {
    expect(catalogs.events.map((e) => e.id), "the Event_Catalog event list or order changed").toEqual(EVENT_PINS.map((e) => e.id));
  });

  for (const pin of EVENT_PINS) {
    it(`keeps the hour, applicability and damage of event ${pin.id}`, () => {
      const ev = catalogs.events.find((e) => e.id === pin.id);
      expect(ev, `event ${pin.id} is missing`).toBeDefined();
      expect(ev!.hour, `event ${pin.id}: hour changed`).toBe(pin.hour);
      expect(ev!.appliesWhen, `event ${pin.id}: applicability changed`).toBe(pin.appliesWhen);
      expect(ev!.requirement, `event ${pin.id}: requirement changed`).toBe(pin.requirement);
      expect(ev!.damageRule, `event ${pin.id}: damage values changed`).toEqual(pin.damageRule);
    });
  }

  it("keeps the threat list", () => {
    expect(catalogs.threats.map((t) => t.id), "the Threat_Catalog threat list or order changed").toEqual(THREAT_PINS.map((t) => t.id));
  });

  for (const pin of THREAT_PINS) {
    it(`keeps the modifiers and enabled events of threat ${pin.id}`, () => {
      const threat = catalogs.threats.find((t) => t.id === pin.id);
      expect(threat, `threat ${pin.id} is missing`).toBeDefined();
      expect(threat!.modifiers, `threat ${pin.id}: modifiers changed`).toEqual(pin.modifiers);
      expect(threat!.enablesEventIds, `threat ${pin.id}: enabled events changed`).toEqual(pin.enablesEventIds);
      expect(threat!.extraRealLifeLineKeys, `threat ${pin.id}: extra real-life lines changed`).toEqual(pin.extraRealLifeLineKeys);
    });
  }
});

describe("pinned balance targets (Requirement 20.3)", () => {
  it("2 adults, 2 kids and a dog, nothing prepared, hurricane: zombified at hour 14", () => {
    const r = runSimulation(input(balanceFamily(), "hurricane"), catalogs);
    expect(r.outcome, "balance target 1 (unprepared hurricane family): outcome changed").toBe("zombified");
    expect(r.hoursSurvived, "balance target 1 (unprepared hurricane family): zombify hour changed").toBe(14);
  });

  it("the same family with every fix applied sees Dawn", () => {
    const i = input(balanceFamily(), "hurricane");
    const ids = buildAutopsy(runSimulation(i, catalogs), i, catalogs.events).map((a) => a.eventId);
    const r = runSimulation(applyFixes(i, ids, catalogs.events), catalogs);
    expect(r.outcome, "balance target 2 (every fix applied): outcome changed").toBe("dawn");
    expect(r.hoursSurvived, "balance target 2 (every fix applied): hours survived changed").toBe(72);
  });

  it("partly prepared (water, food and flashlights only): zombified on day 2 to 3", () => {
    const inventory = { ...emptyInventory(), waterGallons: 12, daysOfFood: 3, flashlights: 4 };
    const r = runSimulation(input(balanceFamily(), "hurricane", inventory), catalogs);
    const msg = "balance target 3 (partly prepared family)";
    expect(r.outcome, `${msg}: outcome changed`).toBe("zombified");
    expect(r.hoursSurvived, `${msg}: zombify hour changed`).toBe(36);
    expect(r.hoursSurvived, `${msg}: no longer on day 2 to 3`).toBeGreaterThanOrEqual(24);
    expect(r.hoursSurvived, `${msg}: no longer on day 2 to 3`).toBeLessThan(72);
  });
});

// ---------------------------------------------------------------------------------------------
// Requirement 20.4, 20.5, 20.6, 20.9, 20.10 (and 18.18): the Decision_Catalog and Decision_Schedule.
// ---------------------------------------------------------------------------------------------
interface PinnedQuestion {
  readonly id: string;
  readonly threat: string;
  readonly room: string;
  readonly optionIds: readonly string[];
  readonly correctOptionId: string;
  readonly correctOptionTextKey: string;
  /** The literal correct option text before any shortening. */
  readonly correctOptionText: string;
  readonly promptKey: string;
  /** Null for the one question whose prompt may change (Requirement 19). */
  readonly prompt: string | null;
  readonly explanationKey: string;
  readonly explanation: string;
  readonly sourceUrls: readonly string[];
}

interface ShortenedCorrectOption {
  readonly id: string;
  readonly oldText: string;
  readonly newText: string;
}

interface PinnedDecisions {
  readonly promptExempt: readonly string[];
  readonly questions: readonly PinnedQuestion[];
  readonly schedule: readonly { readonly threat: string; readonly hours: readonly number[] }[];
  /** Requirement 18.18: every Shortened_Correct_Option with its old and new literal text. */
  readonly shortened: readonly ShortenedCorrectOption[];
}

const PINNED = JSON.parse(readText("tests/fixtures/pinned-decisions.json")) as PinnedDecisions;

describe("pinned Decision_Catalog (Requirement 20.4 to 20.6, 20.9, 20.10)", () => {
  it("only the winter-storm-heating prompt is exempt", () => {
    expect(PINNED.promptExempt, "the list of questions whose prompt may change was edited").toEqual(["winter-storm-heating"]);
  });

  it("keeps the question list and order", () => {
    expect(catalogs.decisions.map((q) => q.id), "the Decision_Catalog question list or order changed").toEqual(PINNED.questions.map((q) => q.id));
  });

  it("lists each Shortened_Correct_Option once, for a pinned question, with its recorded old text", () => {
    const ids = PINNED.shortened.map((s) => s.id);
    expect(new Set(ids).size, "a question is listed twice in the shortened list").toBe(ids.length);
    for (const s of PINNED.shortened) {
      const q = PINNED.questions.find((p) => p.id === s.id);
      expect(q, `shortened entry ${s.id} names no pinned question`).toBeDefined();
      expect(s.oldText, `${s.id}: the old text of the Shortened_Correct_Option changed`).toBe(q!.correctOptionText);
      expect(s.newText, `${s.id}: a Shortened_Correct_Option must differ from its old text`).not.toBe(s.oldText);
    }
  });

  for (const pin of PINNED.questions) {
    it(`keeps the pinned content of ${pin.id}`, () => {
      const q = catalogs.decisions.find((d) => d.id === pin.id);
      expect(q, `question ${pin.id} is missing`).toBeDefined();
      expect(q!.threat, `${pin.id}: threat changed`).toBe(pin.threat);
      expect(q!.room, `${pin.id}: room changed`).toBe(pin.room);
      expect(q!.options.map((o) => o.id), `${pin.id}: option ids changed`).toEqual(pin.optionIds);
      expect(q!.correctOptionId, `${pin.id}: correctOptionId changed`).toBe(pin.correctOptionId);
      expect(q!.sourceUrls, `${pin.id}: sourceUrls changed`).toEqual(pin.sourceUrls);
      expect(q!.explanationKey, `${pin.id}: explanation key changed`).toBe(pin.explanationKey);
      expect(strings[q!.explanationKey], `${pin.id}: explanation text changed`).toBe(pin.explanation);
      expect(q!.promptKey, `${pin.id}: prompt key changed`).toBe(pin.promptKey);
      if (PINNED.promptExempt.includes(pin.id)) {
        expect(pin.prompt, `${pin.id}: an exempt prompt must be recorded as null`).toBeNull();
      } else {
        expect(strings[q!.promptKey], `${pin.id}: prompt text changed`).toBe(pin.prompt);
      }
      const correct = q!.options.find((o) => o.id === q!.correctOptionId);
      expect(correct?.textKey, `${pin.id}: correct option text key changed`).toBe(pin.correctOptionTextKey);
      const text = strings[pin.correctOptionTextKey];
      const shortened = PINNED.shortened.find((s) => s.id === pin.id);
      if (shortened === undefined) {
        expect(text, `${pin.id}: correct option text changed (a Shortened_Correct_Option must be listed in the fixture)`).toBe(pin.correctOptionText);
      } else {
        expect(text, `${pin.id}: Shortened_Correct_Option text differs from its pinned new text`).toBe(shortened.newText);
      }
    });
  }

  it("keeps the Decision_Schedule", () => {
    expect(catalogs.decisionSchedule.map((e) => e.threat), "the Decision_Schedule threat list changed").toEqual(PINNED.schedule.map((e) => e.threat));
    for (const pin of PINNED.schedule) {
      const entry = catalogs.decisionSchedule.find((e) => e.threat === pin.threat);
      expect(entry?.hours, `Decision_Schedule for ${pin.threat} changed`).toEqual(pin.hours);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Requirement 20.8: engine output for a fixed Household, Inventory, Plan, Threat, Seed and
// Decision_Answers equals the recorded result.
// ---------------------------------------------------------------------------------------------
interface EngineFixture {
  readonly input: {
    readonly household: Household;
    readonly inventory: Inventory;
    readonly plan: Plan;
    readonly threat: ThreatId;
    readonly seed: Seed;
    /** JSON object keys are strings; converted to Decision_Slot hours below. */
    readonly decisionAnswers: Readonly<Record<string, DecisionOutcome>>;
  };
  readonly result: SimulationResult;
}

const ENGINE = JSON.parse(readText("tests/fixtures/pinned-engine-output.json")) as EngineFixture;

describe("pinned engine output (Requirement 20.8)", () => {
  it("runSimulation returns the recorded result for the fixed input", () => {
    const { household, inventory, plan, threat, seed } = ENGINE.input;
    const answers: DecisionAnswers = Object.fromEntries(Object.entries(ENGINE.input.decisionAnswers).map(([h, o]) => [Number(h), o]));
    const r = runSimulation({ household, inventory, plan, threat }, catalogs, seed, answers);
    const want = ENGINE.result;
    expect(r.outcome, "engine output: outcome changed").toBe(want.outcome);
    expect(r.hoursSurvived, "engine output: hours survived changed").toBe(want.hoursSurvived);
    expect(r.finalMeter, "engine output: final meter changed").toBe(want.finalMeter);
    expect(r.allEvents.map((e) => e.eventId), "engine output: evaluated event list changed").toEqual(want.allEvents.map((e) => e.eventId));
    r.allEvents.forEach((e, i) => expect(e, `engine output: event ${e.eventId} changed`).toEqual(want.allEvents[i]));
    expect(r.cardEvents.map((e) => e.eventId), "engine output: card event list changed").toEqual(want.cardEvents.map((e) => e.eventId));
    expect(r.decisionOutcomes, "engine output: decision slot outcomes changed").toEqual(want.decisionOutcomes);
    expect(r, "engine output changed").toEqual(want);
  });
});

// ---------------------------------------------------------------------------------------------
// Requirement 20.12 and 35.2: the Meeting_Items (10) and the Physical_Items (23).
// ---------------------------------------------------------------------------------------------
const MEETING_ITEMS = [
  "familyMeetingPlace",
  "outOfAreaContact",
  "emergencyAlertsOn",
  "knowsShutoffs",
  "carHalfFull",
  "petFriendlyDestination",
  "coDetectorsEveryLevel",
  "medicationPlanConfirmed",
  "refrigeratedMedicinePlanConfirmed",
  "devicePowerPlanConfirmed",
] as const;

const PHYSICAL_ITEMS = [
  "flashlights",
  "water",
  "daysOfFood",
  "blankets",
  "radio",
  "extraBatteries",
  "powerBank",
  "infantSupplies",
  "canOpener",
  "firstAidKit",
  "spareGlasses",
  "wrenchOrPliers",
  "goBag",
  "localMaps",
  "cash",
  "importantDocuments",
  "petFoodAndWater",
  "dustMasks",
  "shelterInPlaceKit",
  "changeOfClothes",
  "sanitationSupplies",
  "soapOrSanitizer",
  "whistle",
] as const;

describe("pinned Meeting_Item and Physical_Item lists (Requirement 20.12, 35.2)", () => {
  it("has 10 Meeting_Items and 23 Physical_Items", () => {
    expect(MEETING_ITEMS, "Meeting_Item count changed").toHaveLength(10);
    expect(PHYSICAL_ITEMS, "Physical_Item count changed").toHaveLength(23);
  });

  it("every Meeting_Item is an item of items.json", () => {
    for (const id of MEETING_ITEMS) expect(ITEM_IDS.has(id), `Meeting_Item ${id} is not in items.json`).toBe(true);
  });

  it("the Physical_Items are exactly the other items of items.json", () => {
    const meeting = new Set<string>(MEETING_ITEMS);
    const others = itemsJson.map((i) => i.id).filter((id) => !meeting.has(id));
    for (const id of others) expect(PHYSICAL_ITEMS as readonly string[], `item ${id} is neither a Meeting_Item nor a pinned Physical_Item`).toContain(id);
    for (const id of PHYSICAL_ITEMS) expect(others, `Physical_Item ${id} is missing from items.json or is a Meeting_Item`).toContain(id);
    expect(others, "the Physical_Item list or its order changed").toEqual([...PHYSICAL_ITEMS]);
  });
});
