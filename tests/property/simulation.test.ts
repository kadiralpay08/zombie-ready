import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "vitest";
import fc from "fast-check";
import { buildAutopsy } from "../../src/sim/autopsy.ts";
import { runSimulation, totalDamage } from "../../src/sim/engine.ts";
import type { SimulationResult } from "../../src/sim/engine.ts";
import { applyFixes } from "../../src/sim/fixes.ts";
import { catalogs } from "../helpers/sim-fixtures.ts";
import { improve, improvementArb, seedArb, simInputArb } from "./arbitraries.ts";

const RUNS = { numRuns: 300 };
const GUIDANCE = readFileSync(resolve(import.meta.dirname, "../../docs/official-guidance.md"), "utf8");
const run = (i: Parameters<typeof runSimulation>[0], seed?: number | string) => runSimulation(i, catalogs, seed);
const withoutVariants = (r: SimulationResult) => ({
  ...r,
  cardEvents: r.cardEvents.map(({ storyVariantIndex: _s, ...e }) => e),
  allEvents: r.allEvents.map(({ storyVariantIndex: _s, ...e }) => e),
});

describe("simulation properties", () => {
  // Property 1 (Requirement 13.4, 8.14)
  it("adding any one supply or plan item never reduces hours survived or raises total damage", () => {
    fc.assert(
      fc.property(simInputArb, improvementArb, (input, change) => {
        const before = run(input);
        const after = run(improve(input, change));
        return after.hoursSurvived >= before.hoursSurvived && totalDamage(after) <= totalDamage(before);
      }),
      RUNS,
    );
  });

  // Property 2 (Requirement 13.5, 8.13)
  it("hours survived is a whole number from 0 to 72", () => {
    fc.assert(
      fc.property(simInputArb, (input) => {
        const h = run(input).hoursSurvived;
        return Number.isInteger(h) && h >= 0 && h <= 72;
      }),
      RUNS,
    );
  });

  // Property 3 (Requirement 13.6, 8.5)
  it("the seed never changes the outcome", () => {
    fc.assert(
      fc.property(simInputArb, seedArb, seedArb, (input, a, b) => {
        const ra = withoutVariants(run(input, a));
        const rb = withoutVariants(run(input, b));
        return JSON.stringify(ra) === JSON.stringify(rb);
      }),
      RUNS,
    );
  });

  // Property 4 (Requirement 13.7, 8.15)
  it("applying every autopsy fix reaches dawn with zero failed events", () => {
    fc.assert(
      fc.property(simInputArb, (input) => {
        const ids = buildAutopsy(run(input), input, catalogs.events).map((a) => a.eventId);
        const r = run(applyFixes(input, ids, catalogs.events));
        return r.outcome === "dawn" && r.hoursSurvived === 72 && r.allEvents.every((e) => e.passed);
      }),
      RUNS,
    );
  });

  // Property 5 (Requirement 13.8, 8.18)
  it("every failed event in an autopsy has a fix whose source URL appears in the guidance doc", () => {
    fc.assert(
      fc.property(simInputArb, (input) => {
        const result = run(input);
        const autopsy = buildAutopsy(result, input, catalogs.events);
        const failed = result.allEvents.filter((e) => !e.passed).length;
        return autopsy.length === failed && autopsy.every((a) => a.fixSourceUrls.length > 0 && a.fixSourceUrls.every((u) => GUIDANCE.includes(u)));
      }),
      RUNS,
    );
  });

  // Playtest fix 6: every cause of death names at least one thing that is actually missing,
  // and none of the listed parts is something the household already has.
  it("every autopsy entry lists only missing parts, and at least one", () => {
    fc.assert(
      fc.property(simInputArb, (input) => {
        const autopsy = buildAutopsy(run(input), input, catalogs.events);
        return autopsy.every(
          (a) =>
            a.missing.length > 0 &&
            a.missing.every((p) => {
              switch (p.kind) {
                case "item":
                  return !input.inventory.has[p.id];
                case "plan":
                  return !input.plan.items[p.id];
                case "perSurvivor":
                  return p.have < p.amount;
                case "daysOfFood":
                  return p.have < p.amount;
                case "water":
                  return p.haveGallons < p.gallons;
              }
            }),
        );
      }),
      RUNS,
    );
  });

  // Property 7 (Requirement 13.10, 8.7, 8.19, 8.11)
  it("damage and meter are whole numbers in range, and events after death leave the meter and hours alone", () => {
    fc.assert(
      fc.property(simInputArb, (input) => {
        const r = run(input);
        let meter = 100;
        for (const e of r.allEvents) {
          if (!Number.isInteger(e.roundedDamage) || e.roundedDamage < 0) return false;
          if (!Number.isInteger(e.meterAfter) || e.meterAfter < 0 || e.meterAfter > 100) return false;
          if (e.isPostDeath) {
            if (e.meterAfter !== 0 || e.hour < r.hoursSurvived) return false;
          } else {
            meter = Math.max(0, meter - e.roundedDamage);
            if (e.meterAfter !== meter) return false;
          }
        }
        const cards = r.allEvents.filter((e) => !e.isPostDeath);
        return JSON.stringify(cards) === JSON.stringify(r.cardEvents) && r.finalMeter === meter;
      }),
      RUNS,
    );
  });
});