import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../../../src/i18n/en.json";
import { bundledCatalogs } from "../../../src/data/catalogs.ts";
import type { DamageRule } from "../../../src/data/loaders/events.loader.ts";

// Requirement 8.3 and 3.5: the catalogs reproduce the Scenario_Brief tables exactly.
// The brief's prose columns are mapped through fixed tables below, so editing the brief
// without updating the catalogs (or these tables) fails this test.
const BRIEF = readFileSync(resolve(import.meta.dirname, "../../../docs/scenario-brief.md"), "utf8");
const strings: Record<string, string> = en;
const { events, threats } = bundledCatalogs(strings);

function tableAfter(heading: RegExp | null): string[][] {
  const lines = BRIEF.split(/\r?\n/);
  let start = 0;
  if (heading) start = lines.findIndex((l) => heading.test(l));
  expect(start, `heading ${String(heading)}`).toBeGreaterThanOrEqual(0);
  const rows: string[][] = [];
  let inTable = false;
  for (const line of lines.slice(start)) {
    if (line.trim().startsWith("|")) {
      inTable = true;
      const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      if (!cells.every((c) => /^-+$/.test(c))) rows.push(cells);
    } else if (inTable) break;
  }
  return rows.slice(1); // drop the header row
}

const APPLIES: Record<string, string> = {
  always: "always",
  "": "always",
  "2+ people": "twoOrMorePeople",
  "infant in household": "infant",
  "someone wears glasses or contacts": "glasses",
  "someone takes daily prescription medication": "medication",
  "someone uses a powered medical device": "device",
};

const PASSES: Record<string, string> = {
  "a battery-powered or hand crank radio and a NOAA Weather Radio with tone alert, OR emergency alerts turned on": "radioOrAlerts",
  "a family meeting place AND an out-of-state contact in your communication plan": "meetingPlaceAndContact",
  "a flashlight for every person AND extra batteries": "flashlightsAndBatteries",
  "a backup battery / power bank": "powerBank",
  "infant formula, bottles, diapers, wipes": "infantSupplies",
  "several days (3 for this scenario) of non-perishable food AND a manual can opener": "foodAndCanOpener",
  "water: 1 gallon (3.8 L) per person per day × 3 days": "water",
  "first aid kit": "firstAidKit",
  "spare glasses / contact lens solution": "spareGlasses",
  "has talked to a doctor or pharmacist about their prescription supply; if the medication needs refrigeration, has a power outage plan for refrigerated medicine from their medical provider": "medicationPlan",
  "a power-outage plan agreed with their medical provider": "devicePlan",
  "has found and tagged the main water shut-off valve and knows how to turn off the gas at the outside main valve, AND has a wrench or pliers": "shutoffsAndWrench",
  "packed go-bag, local maps, cash, important documents (saved electronically or waterproof), car kept at least half full; if pets: a pet-friendly destination and pet food and extra water for your pet": "evacuationItems",
  "dust masks AND plastic sheeting, scissors, duct tape": "masksAndSheeting",
  "a sleeping bag or warm blanket per person AND a change of clothes and sturdy shoes": "blanketsAndClothes",
  "moist towelettes, garbage bags, plastic ties, and soap, hand sanitizer and disinfecting wipes": "sanitation",
  "carbon monoxide detectors on every level": "coDetectors",
  "a whistle": "whistle",
  "meter above 0": "none",
};

const THREAT_NAMES: Record<string, string> = {
  hurricane: "hurricane", tornado: "tornado", flood: "flood", wildfire: "wildfire", earthquake: "earthquake",
  "winter storm": "winterStorm", "heat wave": "heatWave", "power outage": "powerOutage",
};

const SHORT_EVENT: Record<string, string> = {
  evacuation: "evacuation-order",
  generator: "the-generator-in-the-garage",
  "the warning": "the-warning",
  "bad air": "bad-air",
  "a cut": "a-cut-while-barricading",
  "hiss in the kitchen": "hiss-in-the-kitchen",
  "the cold night": "the-cold-night",
  "the taps run dry": "the-taps-run-dry",
};

/** The damage cell of a brief row, in the same comparable shape as comparable(). */
function expectedRule(text: string): unknown {
  const t = text.trim();
  if (t === "") return { kind: "none" };
  let m = /^up to (\d+), proportional to the shortfall/.exec(t);
  if (m) return { kind: "proportionalWater", maxAmount: Number(m[1]) };
  m = /^(\d+) per missing item, max (\d+)$/.exec(t);
  if (m) return { kind: "evacuationItems", perItem: Number(m[1]), cap: Number(m[2]) };
  if (/^\d+$/.test(t)) return { kind: "flat", amount: Number(t) };
  const amounts = [...t.matchAll(/(\d+) if /g)].map((x) => Number(x[1]));
  expect(amounts.length, `unrecognized damage text: ${t}`).toBeGreaterThan(1);
  return { kind: "tiered", amounts };
}

function comparable(rule: DamageRule): unknown {
  return rule.kind === "tiered" ? { kind: "tiered", amounts: rule.tiers.map((t) => t.amount) } : rule;
}

describe("catalogs match docs/scenario-brief.md", () => {
  const rows = tableAfter(null);

  it("has one catalog event per brief row, in the same order, with the same hour and title", () => {
    expect(rows.map((r) => [Number(r[0]), r[1]])).toEqual(events.map((e) => [e.hour, strings[e.titleKey]]));
  });

  it("matches every applies-when condition, requirement and damage value", () => {
    rows.forEach((row, i) => {
      const [, title, applies = "", passes = "", damage = ""] = row;
      const ev = events[i]!;
      if (applies.startsWith("threat is ")) {
        expect(ev.appliesWhen, title).toBe("threatEnabled");
        const named = applies.slice("threat is ".length).split(/, | or /).map((n) => THREAT_NAMES[n.trim()]);
        const enabling = threats.filter((t) => t.enablesEventIds.includes(ev.id)).map((t) => t.id);
        expect([...enabling].sort(), title).toEqual([...named].sort());
      } else {
        expect(APPLIES[applies], `unknown applies-when text: ${applies}`).toBeDefined();
        expect(ev.appliesWhen, title).toBe(APPLIES[applies]);
      }
      expect(PASSES[passes], `unknown passes text: ${passes}`).toBeDefined();
      expect(ev.requirement, title).toBe(PASSES[passes]);
      expect(comparable(ev.damageRule), title).toEqual(expectedRule(damage));
    });
  });

  it("matches every threat modifier", () => {
    const threatRows = tableAfter(/^## Threat modifiers/);
    expect(threatRows).toHaveLength(8);
    for (const [name = "", changes = ""] of threatRows) {
      const threat = threats.find((t) => t.id === THREAT_NAMES[name.toLowerCase()]);
      expect(threat, name).toBeDefined();
      const expected: Array<{ eventId: string; multiplier?: number; fixedDamage?: number }> = [];
      let flooded = false;
      for (const clause of changes.split(";").map((c) => c.trim())) {
        if (clause === "No changes") continue;
        let m = /^(.+?) ×([\d.]+)$/.exec(clause);
        if (m) {
          expected.push({ eventId: SHORT_EVENT[m[1]!.toLowerCase()] ?? `?${m[1]}`, multiplier: Number(m[2]) });
          continue;
        }
        m = /^(.+?): damage becomes (\d+)$/.exec(clause);
        if (m) {
          expected.push({ eventId: SHORT_EVENT[m[1]!.toLowerCase()] ?? `?${m[1]}`, fixedDamage: Number(m[2]) });
          continue;
        }
        if (/evacuation card's real-life line mentions not driving into flooded areas/.test(clause)) {
          flooded = true;
          continue;
        }
        throw new Error(`unrecognized modifier clause for ${name}: ${clause}`);
      }
      const byEvent = (a: { eventId: string }, b: { eventId: string }) => a.eventId.localeCompare(b.eventId);
      expect([...threat!.modifiers].sort(byEvent), name).toEqual(expected.sort(byEvent));
      expect("evacuation-order" in threat!.extraRealLifeLineKeys, name).toBe(flooded);
    }
  });
});