import { describe, it, expect } from "vitest";
import { evaluateBadges, type BadgeId, type MiniGameRecord } from "../../src/sim/badges";
import { foundKit, type MomentEnd } from "../../src/sim/flashlight";
import type { DecisionAnswers, RunSummary } from "../../src/sim/decisions";
import type { StarRating } from "../../src/sim/rating";

const dawn: RunSummary = { hoursSurvived: 72, outcome: "dawn", finalMeter: 80 };
const dead: RunSummary = { hoursSurvived: 14, outcome: "zombified", finalMeter: 0 };
const none: MiniGameRecord = { flashlightFound: null, goBag: null };
const slots = [10, 30, 50];
const allCorrect: DecisionAnswers = { 10: "correct", 30: "correct", 50: "correct" };
const noneEarned: ReadonlySet<BadgeId> = new Set();

interface Row {
  name: string;
  badge: BadgeId;
  earns: Parameters<typeof evaluateBadges>;
  misses: Parameters<typeof evaluateBadges>;
}

const rows: Row[] = [
  {
    name: "First_Dawn",
    badge: "firstDawn",
    earns: [dawn, 1 as StarRating, {}, slots, none, noneEarned],
    misses: [dead, 0 as StarRating, {}, slots, none, noneEarned],
  },
  {
    name: "Three_Stars",
    badge: "threeStars",
    earns: [{ ...dawn, finalMeter: 100 }, 3 as StarRating, {}, slots, none, noneEarned],
    misses: [dawn, 2 as StarRating, {}, slots, none, noneEarned],
  },
  {
    name: "Quick_Thinker",
    badge: "quickThinker",
    earns: [dead, 0 as StarRating, allCorrect, slots, none, noneEarned],
    misses: [dead, 0 as StarRating, { ...allCorrect, 30: "wrong" }, slots, none, noneEarned],
  },
  {
    name: "Quick_Thinker with no slots",
    badge: "quickThinker",
    earns: [dead, 0 as StarRating, allCorrect, slots, none, noneEarned],
    misses: [dead, 0 as StarRating, {}, [], none, noneEarned],
  },
  {
    name: "Quick_Thinker with an unanswered slot",
    badge: "quickThinker",
    earns: [dead, 0 as StarRating, allCorrect, slots, none, noneEarned],
    misses: [dead, 0 as StarRating, { 10: "correct", 30: "correct" }, slots, none, noneEarned],
  },
  {
    name: "Full_Go_Bag",
    badge: "fullGoBag",
    earns: [dead, 0 as StarRating, {}, slots, { ...none, goBag: { packed: 8, total: 8, decoyGrabs: 0 } }, noneEarned],
    misses: [dead, 0 as StarRating, {}, slots, { ...none, goBag: { packed: 8, total: 8, decoyGrabs: 1 } }, noneEarned],
  },
  {
    name: "Beam_Finder",
    badge: "beamFinder",
    earns: [dead, 0 as StarRating, {}, slots, { ...none, flashlightFound: true }, noneEarned],
    misses: [dead, 0 as StarRating, {}, slots, { ...none, flashlightFound: false }, noneEarned],
  },
];

describe("evaluateBadges", () => {
  for (const r of rows) {
    it(`${r.name}: earned when the rule holds, not otherwise`, () => {
      expect(evaluateBadges(...r.earns)).toContain(r.badge);
      expect(evaluateBadges(...r.misses)).not.toContain(r.badge);
    });
  }

  it("does not earn Full_Go_Bag or Beam_Finder when the mini-games did not play", () => {
    expect(evaluateBadges(dawn, 2, allCorrect, slots, none, noneEarned)).toEqual(["firstDawn", "quickThinker"]);
  });

  // Showtime Requirement 21.7: the beam and the Still_Kit_Choice both earn Beam_Finder.
  it("earns Beam_Finder for either way of finding the kit, and not for a skip, a timeout or Next", () => {
    const after = (end: MomentEnd) => evaluateBadges(dead, 0 as StarRating, {}, slots, { ...none, flashlightFound: foundKit(end) }, noneEarned);
    expect(after("found")).toEqual(["beamFinder"]);
    expect(after("picked")).toEqual(["beamFinder"]);
    for (const end of ["timeout", "skipped", "continued"] as const) expect(after(end)).toEqual([]);
  });

  it("does not return badges that are already earned", () => {
    const earned = new Set<BadgeId>(["firstDawn", "quickThinker"]);
    expect(evaluateBadges(dawn, 2, allCorrect, slots, none, earned)).toEqual([]);
    expect(evaluateBadges(dawn, 3, allCorrect, slots, none, new Set<BadgeId>(["firstDawn"]))).toEqual(["threeStars", "quickThinker"]);
  });
});
