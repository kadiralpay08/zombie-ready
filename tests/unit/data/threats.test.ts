import { describe, expect, it } from "vitest";
import eventsJson from "../../../src/data/events.json";
import threatsJson from "../../../src/data/threats.json";
import en from "../../../src/i18n/en.json";
import { loadEvents } from "../../../src/data/loaders/events.loader.ts";
import { loadThreats } from "../../../src/data/loaders/threats.loader.ts";
import { bundledCatalogs } from "../../../src/data/catalogs.ts";

const strings: Record<string, string> = en;
const events = loadEvents(eventsJson, strings);
// `any` is deliberate: these tests mutate raw JSON into invalid shapes the types forbid.
type Raw = Array<Record<string, any>>;
const clone = (): Raw => structuredClone(threatsJson) as Raw;

describe("threats catalog", () => {
  it("loads all eight threats", () => {
    expect(loadThreats(threatsJson, events, strings).map((t) => t.id)).toEqual([
      "hurricane", "tornado", "flood", "wildfire", "earthquake", "winterStorm", "heatWave", "powerOutage",
    ]);
  });

  it("flood adds the line about flooded roads to the evacuation card", () => {
    const flood = loadThreats(threatsJson, events, strings).find((t) => t.id === "flood")!;
    expect(strings[flood.extraRealLifeLineKeys["evacuation-order"]!]).toMatch(/don't drive into flooded areas/);
  });

  it.each([
    ["an unknown event", (c: Raw) => { c[0]!.modifiers = [{ eventId: "nope", multiplier: 2 }]; }, /unknown event/],
    ["both multiplier and fixed damage", (c: Raw) => { c[0]!.modifiers = [{ eventId: "the-warning", multiplier: 2, fixedDamage: 3 }]; }, /exactly one/],
    ["enabling an always-on event", (c: Raw) => { c[0]!.enablesEventIds = ["the-warning"]; }, /cannot enable/],
    ["a missing threat", (c: Raw) => { c.pop(); }, /missing/],
  ])("rejects %s", (_n, mutate, reason) => {
    const c = clone();
    mutate(c);
    expect(() => loadThreats(c, events, strings)).toThrow(reason);
  });

  it("the bundled catalogs load together", () => {
    const c = bundledCatalogs(strings);
    expect([c.items.length, c.events.length, c.threats.length]).toEqual([32, 19, 8]);
  });
});