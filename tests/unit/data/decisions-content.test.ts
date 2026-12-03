// Bundled Decision_Catalog and Decision_Schedule content (task 8.7).
// Validates: Requirements 6.6, 6.7, 22.11
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bundledCatalogs } from "../../../src/data/catalogs.ts";
import { THREAT_SECTION_URLS } from "../../../src/data/loaders/decisions.loader.ts";
import { MAX_SLOT_HOUR, MIN_SLOT_HOUR } from "../../../src/data/loaders/decision-schedule.loader.ts";
import { THREAT_IDS } from "../../../src/model/threat.ts";
import en from "../../../src/i18n/en.json";

const catalogs = bundledCatalogs(en as Record<string, string>);
const guidanceDoc = readFileSync("docs/official-guidance.md", "utf8");

describe("bundled decision questions", () => {
  it("gives every Threat at least 3 questions, one citing a mapped section", () => {
    for (const threat of THREAT_IDS) {
      const qs = catalogs.decisions.filter((q) => q.threat === threat);
      expect(qs.length, threat).toBeGreaterThanOrEqual(3);
      for (const q of qs) {
        expect(q.sourceUrls.some((u) => THREAT_SECTION_URLS[threat].includes(u)), q.id).toBe(true);
      }
    }
  });

  it("covers generator, flood water and gas smell in the general questions", () => {
    const general = catalogs.decisions.filter((q) => q.threat === "general");
    expect(general.length).toBeGreaterThanOrEqual(3);
    const urls = (needle: string) => general.some((q) => q.sourceUrls.includes(`https://www.ready.gov/${needle}`));
    expect(urls("power-outages")).toBe(true);
    expect(urls("floods")).toBe(true);
    expect(urls("safety-skills")).toBe(true);
  });

  it("cites only URLs that appear in docs/official-guidance.md", () => {
    for (const q of catalogs.decisions) {
      for (const url of q.sourceUrls) expect(guidanceDoc, `${q.id} ${url}`).toContain(`(${url})`);
    }
  });
});

describe("bundled decision schedule", () => {
  it("has valid hours for all eight Threats", () => {
    expect(catalogs.decisionSchedule).toHaveLength(THREAT_IDS.length);
    const eventHours = new Set(catalogs.events.map((e) => e.hour));
    for (const { threat, hours } of catalogs.decisionSchedule) {
      expect([3, 4], threat).toContain(hours.length);
      hours.forEach((h, i) => {
        expect(Number.isInteger(h)).toBe(true);
        expect(h).toBeGreaterThanOrEqual(MIN_SLOT_HOUR);
        expect(h).toBeLessThanOrEqual(MAX_SLOT_HOUR);
        expect(eventHours.has(h)).toBe(false);
        if (i > 0) expect(h).toBeGreaterThan(hours[i - 1]!);
      });
    }
  });
});
