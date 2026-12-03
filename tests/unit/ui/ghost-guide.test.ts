import { describe, expect, it } from "vitest";
import { STRINGS, t } from "../../../src/i18n/index.ts";
import {
  BUBBLE_MAX,
  BUBBLE_MIN,
  GHOST_OUTCOMES,
  combinedAnnouncement,
  expressionFor,
  ghostLine,
  ghostLineKeys,
  ghostOutcomeForEvent,
  pickGhostLineKey,
} from "../../../src/ui/components/ghost-guide.ts";
import { WICK_EXPRESSIONS, wickSvg } from "../../../src/ui/svg/art.ts";

describe("Ghost_Guide lines in en.json", () => {
  it("has several lines for every outcome", () => {
    for (const outcome of GHOST_OUTCOMES) expect(ghostLineKeys(outcome).length, outcome).toBeGreaterThanOrEqual(3);
  });

  it("every ghost line is 1 to 120 characters", () => {
    const keys = Object.keys(STRINGS).filter((k) => k.startsWith("ghost.line."));
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      const length = STRINGS[key]!.length;
      expect(length, key).toBeGreaterThanOrEqual(BUBBLE_MIN);
      expect(length, key).toBeLessThanOrEqual(BUBBLE_MAX);
    }
  });

  it("every ghost line key belongs to a known outcome", () => {
    const known = new Set(GHOST_OUTCOMES.flatMap((o) => ghostLineKeys(o)));
    for (const key of Object.keys(STRINGS).filter((k) => k.startsWith("ghost.line."))) expect(known.has(key), key).toBe(true);
  });
});

describe("Ghost_Guide line selection", () => {
  it("maps an Event outcome to pass, fail or zombified", () => {
    expect(ghostOutcomeForEvent({ passed: true, meterAfter: 80 })).toBe("pass");
    expect(ghostOutcomeForEvent({ passed: false, meterAfter: 60 })).toBe("fail");
    expect(ghostOutcomeForEvent({ passed: false, meterAfter: 0 })).toBe("zombified");
  });

  it("picks a line written for the outcome, the same one every time", () => {
    for (const outcome of GHOST_OUTCOMES) {
      for (let variant = 0; variant < 6; variant++) {
        const key = pickGhostLineKey(outcome, variant, "lights-out");
        expect(key.startsWith(`ghost.line.${outcome}.`)).toBe(true);
        expect(pickGhostLineKey(outcome, variant, "lights-out")).toBe(key);
      }
    }
  });

  it("different seeds can pick different lines", () => {
    const keys = new Set(Array.from({ length: 40 }, (_, v) => pickGhostLineKey("pass", v, "the-warning")));
    expect(keys.size).toBeGreaterThan(1);
  });

  it("cheers on pass or correct, winces on fail, zombified or wrong, and is neutral when unanswered", () => {
    expect(expressionFor("pass")).toBe("cheer");
    expect(expressionFor("correct")).toBe("cheer");
    expect(expressionFor("fail")).toBe("wince");
    expect(expressionFor("zombified")).toBe("wince");
    expect(expressionFor("wrong")).toBe("wince");
    expect(expressionFor("unanswered")).toBe("neutral");
  });

  it("gives no advice, so no source links are needed", () => {
    expect(ghostLine("fail", 0, "x").sourceUrls).toEqual([]);
  });
});

describe("Ghost_Guide art and announcement", () => {
  it("Wick is aria-hidden inline SVG with no text, and each expression differs", () => {
    const drawings = new Set(WICK_EXPRESSIONS.map((e) => wickSvg(e)));
    expect(drawings.size).toBe(WICK_EXPRESSIONS.length);
    for (const e of WICK_EXPRESSIONS) {
      const markup = wickSvg(e);
      expect(markup).toContain('aria-hidden="true"');
      expect(markup).not.toMatch(/<text\b|<title\b/);
    }
  });

  it("the card announcement and the bubble go out as one message, with the bubble text once", () => {
    const card = t("night.announce", { hour: 3, title: "Lights out", outcome: "PASS", meter: 90 });
    const line = ghostLine("pass", 1, "lights-out").text;
    const message = combinedAnnouncement(card, line);
    expect(message.startsWith(card)).toBe(true);
    expect(message.split(line)).toHaveLength(2);
    expect(message.split(card)).toHaveLength(2);
  });
});
