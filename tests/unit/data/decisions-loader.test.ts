import { describe, expect, it } from "vitest";
import eventsJson from "../../../src/data/events.json";
import en from "../../../src/i18n/en.json";
import { loadEvents } from "../../../src/data/loaders/events.loader.ts";
import { MAX_LENGTH_RATIO, THREAT_SECTION_URLS, isBalanced, lengthRatio, loadDecisions } from "../../../src/data/loaders/decisions.loader.ts";
import { loadDecisionSchedule } from "../../../src/data/loaders/decision-schedule.loader.ts";
import { CatalogValidationError } from "../../../src/data/loaders/validate.ts";
import { loadCatalogs } from "../../../src/data/catalogs.ts";
import roomMapJson from "../../../src/data/room-map.json";
import itemsJson from "../../../src/data/items.json";
import threatsJson from "../../../src/data/threats.json";
import { THREAT_IDS } from "../../../src/model/threat.ts";

const baseStrings: Record<string, string> = en;
const events = loadEvents(eventsJson, baseStrings);

// Fixture strings and questions: the real content arrives in task 8.3.
const strings: Record<string, string> = { ...baseStrings };
type Raw = Record<string, unknown>;
function question(id: string, threat: string, url: string): Raw {
  for (const k of ["p", "a", "b", "c", "x"]) strings[`fx.${id}.${k}`] = `text ${id} ${k}`;
  return {
    id,
    threat,
    promptKey: `fx.${id}.p`,
    options: [
      { id: "a", textKey: `fx.${id}.a` },
      { id: "b", textKey: `fx.${id}.b` },
      { id: "c", textKey: `fx.${id}.c` },
    ],
    correctOptionId: "b",
    explanationKey: `fx.${id}.x`,
    room: "kitchen",
    sourceUrls: [url],
  };
}
function validCatalog(): Raw[] {
  const out: Raw[] = [];
  for (let i = 0; i < 3; i++) out.push(question(`general-${i}`, "general", "https://www.ready.gov/kit"));
  for (const t of THREAT_IDS) {
    for (let i = 0; i < 3; i++) out.push(question(`${t}-${i}`, t, THREAT_SECTION_URLS[t][0]!));
  }
  return out;
}
const validSchedule = (): Raw[] => THREAT_IDS.map((threat) => ({ threat, hours: [5, 27, 52] }));

function rejection(fn: () => unknown): CatalogValidationError {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(CatalogValidationError);
    return e as CatalogValidationError;
  }
  throw new Error("expected rejection");
}
const decisionsError = (c: unknown): CatalogValidationError => rejection(() => loadDecisions(c, strings));
const scheduleError = (c: unknown): CatalogValidationError => rejection(() => loadDecisionSchedule(c, events));

describe("decision catalog loader", () => {
  it("accepts a valid catalog", () => {
    expect(loadDecisions(validCatalog(), strings)).toHaveLength(27);
  });

  const breakers: [string, (q: Raw) => void, string][] = [
    ["threat", (q) => (q.threat = "zombie"), "threat"],
    ["two options", (q) => (q.options = (q.options as unknown[]).slice(0, 2)), "three options"],
    ["duplicate option ids", (q) => (q.options = (q.options as Raw[]).map((o) => ({ ...o, id: "a" }))), "unique"],
    ["correct option", (q) => (q.correctOptionId = "z"), "correctOptionId"],
    ["promptKey", (q) => (q.promptKey = "nope.key"), "promptKey"],
    ["option textKey", (q) => (((q.options as Raw[])[0] as Raw).textKey = "nope.key"), "textKey"],
    ["explanationKey", (q) => (q.explanationKey = "nope.key"), "explanationKey"],
    ["room", (q) => (q.room = "attic"), "room"],
    ["empty sources", (q) => (q.sourceUrls = []), "sourceUrls"],
    ["non-guidance url", (q) => (q.sourceUrls = ["https://example.com"]), "guidance URL"],
    ["repeated url", (q) => (q.sourceUrls = ["https://www.ready.gov/kit", "https://www.ready.gov/kit"]), "twice"],
    [
      "Length_Ratio above 1.2",
      (q) => {
        const key = "fx.long-option";
        strings[key] = "a much longer option text than the other two";
        ((q.options as Raw[])[0] as Raw).textKey = key;
      },
      "Length_Ratio",
    ],
  ];
  for (const [name, mutate, fragment] of breakers) {
    it(`rejects a broken ${name}, naming the catalog and entry`, () => {
      const c = validCatalog();
      mutate(c[4]!);
      const e = decisionsError(c);
      expect(e.catalogName).toBe("decisions");
      expect(e.entryId).toBe(c[4]!.id);
      expect(e.message).toContain("decisions");
      expect(e.reason).toContain(fragment);
    });
  }

  it("rejects a duplicate id", () => {
    const c = validCatalog();
    c[1]!.id = c[0]!.id;
    expect(decisionsError(c).reason).toBe("duplicate id");
  });

  it("rejects fewer than 3 questions for a Threat or for general", () => {
    const noTornado = validCatalog().filter((q) => q.id !== "tornado-2");
    expect(decisionsError(noTornado).entryId).toBe("tornado");
    const noGeneral = validCatalog().filter((q) => q.id !== "general-2");
    expect(decisionsError(noGeneral).entryId).toBe("general");
  });

  it("rejects a Threat whose questions miss its guidance section", () => {
    const c = validCatalog();
    for (const q of c) if (q.threat === "wildfire") q.sourceUrls = ["https://www.ready.gov/kit"];
    const e = decisionsError(c);
    expect(e.entryId).toBe("wildfire");
  });

  it("accepts the floods section for a hurricane", () => {
    const c = validCatalog();
    for (const q of c) if (q.threat === "hurricane") q.sourceUrls = ["https://www.ready.gov/floods"];
    expect(() => loadDecisions(c, strings)).not.toThrow();
  });
});

describe("decision schedule loader", () => {
  it("accepts a valid schedule", () => {
    const s = loadDecisionSchedule(validSchedule(), events);
    expect(s).toHaveLength(8);
    for (const e of s) expect([3, 4]).toContain(e.hours.length);
  });

  it("accepts 4 ascending hours", () => {
    const s = validSchedule();
    s[0]!.hours = [5, 27, 52, 69];
    expect(loadDecisionSchedule(s, events)[0]!.hours).toEqual([5, 27, 52, 69]);
  });

  const breakers: [string, number[], string][] = [
    ["too few hours", [5, 27], "3 or 4"],
    ["too many hours", [5, 27, 52, 60, 66], "3 or 4"],
    ["hour below 2", [1, 27, 52], "from 2 to 70"],
    ["hour above 70", [5, 27, 71], "from 2 to 70"],
    ["fractional hour", [5, 27.5, 52], "whole number"],
    ["descending hours", [52, 27, 5], "ascending"],
    ["repeated hour", [5, 27, 27], "ascending"],
    ["event hour", [5, 27, 36], "Event's hour"],
  ];
  for (const [name, hours, fragment] of breakers) {
    it(`rejects ${name}, naming the catalog and Threat`, () => {
      const s = validSchedule();
      s[2]!.hours = hours;
      const e = scheduleError(s);
      expect(e.catalogName).toBe("decisionSchedule");
      expect(e.entryId).toBe("flood");
      expect(e.reason).toContain(fragment);
    });
  }

  it("rejects an unknown, duplicate or missing Threat", () => {
    const unknown = validSchedule();
    unknown[0]!.threat = "zombie";
    expect(scheduleError(unknown).entryId).toBe("zombie");
    const dup = validSchedule();
    dup[1]!.threat = "hurricane";
    expect(scheduleError(dup).reason).toBe("duplicate threat");
    expect(scheduleError(validSchedule().slice(1)).reason).toContain("no schedule");
  });
});

describe("loadCatalogs wiring", () => {
  const base = { items: itemsJson, events: eventsJson, threats: threatsJson, roomMap: roomMapJson };

  it("leaves decisions empty when none are supplied", () => {
    const c = loadCatalogs(base, baseStrings);
    expect(c.decisions).toEqual([]);
    expect(c.decisionSchedule).toEqual([]);
  });

  it("rejects the whole catalog set when supplied decisions are broken", () => {
    const bad = validCatalog();
    bad[0]!.correctOptionId = "z";
    expect(() => loadCatalogs({ ...base, decisions: bad }, strings)).toThrow(CatalogValidationError);
    const c = loadCatalogs({ ...base, decisions: validCatalog(), decisionSchedule: validSchedule() }, strings);
    expect(c.decisions).toHaveLength(27);
  });
});

describe("Length_Ratio (showtime Requirement 18.1, 18.9, 18.10)", () => {
  it("accepts a ratio of exactly 1.2 and rejects anything above it", () => {
    expect(isBalanced(["x".repeat(24), "x".repeat(20), "x".repeat(22)])).toBe(true);
    expect(isBalanced(["x".repeat(25), "x".repeat(20), "x".repeat(22)])).toBe(false);
    expect(lengthRatio(["x".repeat(24), "x".repeat(20)])).toBeCloseTo(MAX_LENGTH_RATIO, 10);
  });

  it("counts every character, spaces included", () => {
    // 9 characters each with the spaces; without them the first would be 5 and the pair unbalanced.
    expect(isBalanced(["a b c d e", "abcdefghi"])).toBe(true);
  });
});
