import { describe, expect, it } from "vitest";
import eventsJson from "../../../src/data/events.json";
import en from "../../../src/i18n/en.json";
import { loadEvents } from "../../../src/data/loaders/events.loader.ts";
import { CatalogValidationError } from "../../../src/data/loaders/validate.ts";

const strings: Record<string, string> = en;
// `any` is deliberate: these tests mutate raw JSON into invalid shapes the types forbid.
type Raw = Array<Record<string, any>>;
const clone = (): Raw => structuredClone(eventsJson) as Raw;
const reasonFor = (raw: unknown, s: Record<string, string> = strings): string => {
  try {
    loadEvents(raw, s);
  } catch (e) {
    if (e instanceof CatalogValidationError) return `${e.entryId}: ${e.reason}`;
    throw e;
  }
  throw new Error("expected a rejection");
};
const GORE = /\b(blood|bloody|gore|guts|brains? (?:spill|splatter)|dismember|decapitat|corpse|kill|dead body|bite[sn]?|eaten)\b/i;

describe("events catalog", () => {
  const events = loadEvents(eventsJson, strings);

  it("has the 19 rows of the scenario brief in hour order", () => {
    expect(events).toHaveLength(19);
    expect(events.map((e) => e.hour)).toEqual([0, 1, 3, 6, 8, 10, 14, 18, 20, 24, 24, 30, 36, 44, 50, 56, 62, 68, 72]);
  });

  it("every fix and real-life line links a guidance URL", () => {
    for (const e of events) {
      expect(e.realLifeSourceUrl).toMatch(/^https:\/\/www\.ready\.gov\//);
      if (e.id !== "dawn") expect(e.fix?.sourceUrl, e.id).toMatch(/^https:\/\/www\.ready\.gov\//);
    }
  });

  it("medical fixes tell people to talk to a provider", () => {
    const medical = events.filter((e) => e.medical);
    expect(medical.map((e) => e.id)).toEqual(["medicine-check", "device-down"]);
    for (const e of medical) expect(strings[e.fix!.textKey]).toMatch(/doctor|pharmacist|medical provider/i);
  });

  it("story lines are 1 to 280 characters and free of gore words", () => {
    for (const e of events) {
      for (const key of e.storyKeys) {
        const text = strings[key]!;
        expect(text.length, key).toBeGreaterThan(0);
        expect(text.length, key).toBeLessThanOrEqual(280);
        expect(text, key).not.toMatch(GORE);
      }
    }
  });

  it.each([
    ["an hour above 72", (c: Raw) => { c[0]!.hour = 73; }, "hour"],
    ["an unknown requirement", (c: Raw) => { c[0]!.requirement = "magic"; }, "unknown requirement"],
    ["a non-guidance fix URL", (c: Raw) => { c[0]!.fix.sourceUrl = "https://example.com"; }, "fix.sourceUrl"],
    ["an unknown fix item", (c: Raw) => { c[0]!.fix.actions = [{ set: "item", id: "jetpack" }]; }, "unknown item"],
    ["tiers in the wrong order", (c: Raw) => { c[2]!.damageRule.tiers.reverse(); }, "highest damage first"],
    ["a missing fix", (c: Raw) => { c[0]!.fix = null; }, "needs a fix"],
    ["events out of order", (c: Raw) => { c.reverse(); }, "ascending hour"],
  ])("rejects %s and names the entry", (_n, mutate, reason) => {
    const c = clone();
    mutate(c);
    expect(reasonFor(c)).toContain(reason);
  });

  it("rejects a story that is too long", () => {
    const s = { ...strings, "event.the-warning.story.1": "x".repeat(281) };
    expect(reasonFor(eventsJson, s)).toContain("the-warning: story");
  });

  it("rejects a medical fix that does not mention a provider", () => {
    const s = { ...strings, "event.medicine-check.fix": "Buy more pills." };
    expect(reasonFor(eventsJson, s)).toContain("medicine-check: a medical fix");
  });
});