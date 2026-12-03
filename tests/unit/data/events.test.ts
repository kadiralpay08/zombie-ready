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
      for (const url of e.realLifeSourceUrls) expect(url).toMatch(/^https:\/\/www\.ready\.gov\//);
      if (e.id !== "dawn") for (const url of e.fix!.sourceUrls) expect(url, e.id).toMatch(/^https:\/\/www\.ready\.gov\//);
    }
  });

  it("medical fixes tell people to talk to a provider", () => {
    const medical = events.filter((e) => e.medical);
    expect(medical.map((e) => e.id)).toEqual(["medicine-check", "device-down"]);
    for (const e of medical) expect(strings[e.fix!.textKey]).toMatch(/doctor|pharmacist|medical provider/i);
  });

  it("every event has passing stories, and every event that can fail has failure stories", () => {
    for (const e of events) {
      expect(e.passStoryKeys.length, e.id).toBeGreaterThan(0);
      expect(e.storyKeys.length > 0, e.id).toBe(e.id !== "dawn");
    }
  });

  // Playtest fix 9: lines that draw on two guidance sections link both.
  it.each([
    ["the-warning", ["kit", "plan"]],
    ["scattered", ["plan", "evacuation"]],
    ["lights-out", ["power-outages", "kit"]],
    ["hiss-in-the-kitchen", ["safety-skills", "kit"]],
    ["evacuation-order", ["evacuation", "kit"]],
    ["medicine-check", ["kit", "power-outages"]],
  ])("the %s fix links %j", (id, sections) => {
    const e = events.find((x) => x.id === id)!;
    expect(e.fix!.sourceUrls).toEqual(sections.map((s) => `https://www.ready.gov/${s}`));
  });

  it("no string uses wording the guidance does not", () => {
    for (const [k, v] of Object.entries(strings)) expect(v, k).not.toMatch(/out-of-area|spare supply/i);
  });

  it("story lines are 1 to 280 characters and free of gore words", () => {
    for (const e of events) {
      for (const key of [...e.storyKeys, ...e.passStoryKeys]) {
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
    ["a non-guidance fix URL", (c: Raw) => { c[0]!.fix.sourceUrls = ["https://example.com"]; }, "fix.sourceUrls"],
    ["a duplicated source URL", (c: Raw) => { c[0]!.realLifeSourceUrls = ["https://www.ready.gov/kit", "https://www.ready.gov/kit"]; }, "twice"],
    ["no passing story", (c: Raw) => { c[0]!.passStoryKeys = []; }, "passed hour"],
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