// Showtime task 2.9: length balance across the catalog and the Shortened_Correct_Options.
// Validates: Requirements 18.2, 18.3, 29.2, 29.15, 29.20
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogs, strings } from "../helpers/sim-fixtures.ts";

interface PinnedQuestion {
  readonly id: string;
  readonly correctOptionId: string;
  readonly explanationKey: string;
  readonly sourceUrls: readonly string[];
}
interface Shortened {
  readonly id: string;
  readonly oldText: string;
  readonly newText: string;
}
const PINNED = JSON.parse(readFileSync("tests/fixtures/pinned-decisions.json", "utf8")) as {
  readonly questions: readonly PinnedQuestion[];
  readonly shortened: readonly Shortened[];
};

const guidanceRaw = readFileSync("docs/official-guidance.md", "utf8");
const lower = (s: string): string => s.toLowerCase().replace(/\s+/g, " ").trim();
const guidance = lower(guidanceRaw);

/**
 * The progress logs that may list a Shortened_Correct_Option: docs/progress-log.md and every
 * Lane_Log under docs/progress-log/ (Lane A folds the Lane_Logs in later, Requirement 58.8).
 */
const LOG_FILES = [
  "docs/progress-log.md",
  ...readdirSync("docs/progress-log").filter((f) => f.endsWith(".md")).map((f) => join("docs/progress-log", f)),
];
const logLines = LOG_FILES.flatMap((f) => readFileSync(f, "utf8").split(/\r?\n/));

/** The cells of a Markdown table row, with surrounding backticks removed. */
const cells = (line: string): string[] =>
  line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim().replace(/^`(.*)`$/, "$1"));

/** The table row that lists a Shortened_Correct_Option: id, old text, new text, guidance sentence. */
function logRow(s: Shortened): string[] | undefined {
  return logLines.map(cells).find((c) => c.length >= 4 && c[0] === s.id && c[1] === s.oldText && c[2] === s.newText);
}

/**
 * True when `excerpt` is contiguous, same-order, word-for-word text of `sentence`, allowing only
 * the case of the first letter and dropped punctuation at either cut (Requirement 18.12, 18.13).
 */
function isExcerpt(excerpt: string, sentence: string): boolean {
  const cut = excerpt.replace(/^[\s.,;:!?]+|[\s.,;:!?]+$/g, "");
  if (cut === "") return false;
  const first = cut.slice(0, 1);
  for (const candidate of new Set([cut, first.toLowerCase() + cut.slice(1), first.toUpperCase() + cut.slice(1)])) {
    let from = sentence.indexOf(candidate);
    while (from !== -1) {
      const before = sentence.slice(0, from);
      const after = sentence.slice(from + candidate.length);
      // Whole words only: the cut may not split a word.
      if (!/[A-Za-z0-9'-]$/.test(before) && !/^[A-Za-z0-9'-]/.test(after)) return true;
      from = sentence.indexOf(candidate, from + 1);
    }
  }
  return false;
}

const textOf = (q: (typeof catalogs.decisions)[number], optionId: string): string =>
  strings[q.options.find((o) => o.id === optionId)!.textKey] as string;

describe("length balance across the Decision_Catalog (Requirement 18.2, 18.3, 29.2)", () => {
  const lengths = catalogs.decisions.map((q) => ({
    correct: textOf(q, q.correctOptionId).length,
    wrong: q.options.filter((o) => o.id !== q.correctOptionId).map((o) => textOf(q, o.id).length),
  }));
  const half = catalogs.decisions.length / 2;

  it("the correct option is the strictly longest option in at most half the questions", () => {
    const longest = lengths.filter((l) => l.wrong.every((w) => l.correct > w)).length;
    expect(longest, `correct option strictly longest in ${longest} of ${catalogs.decisions.length}`).toBeLessThanOrEqual(half);
  });

  it("the correct option is the strictly shortest option in at most half the questions", () => {
    const shortest = lengths.filter((l) => l.wrong.every((w) => l.correct < w)).length;
    expect(shortest, `correct option strictly shortest in ${shortest} of ${catalogs.decisions.length}`).toBeLessThanOrEqual(half);
  });
});

describe("Shortened_Correct_Options (Requirement 18.12 to 18.14, 18.17, 29.15, 29.20)", () => {
  it("the fixture lists at least one Shortened_Correct_Option", () => {
    expect(PINNED.shortened.length).toBeGreaterThan(0);
  });

  for (const s of PINNED.shortened) {
    describe(s.id, () => {
      const q = catalogs.decisions.find((d) => d.id === s.id);
      const pin = PINNED.questions.find((p) => p.id === s.id);

      it("is the shown correct option text", () => {
        expect(q, `question ${s.id} is missing`).toBeDefined();
        expect(textOf(q!, q!.correctOptionId), `${s.id}: en.json differs from the fixture's new text`).toBe(s.newText);
      });

      it("is listed with its old text, new text and guidance sentence in a progress log", () => {
        const row = logRow(s);
        expect(row, `${s.id}: no progress-log row lists "${s.oldText}" -> "${s.newText}" with its sentence (files: ${LOG_FILES.join(", ")})`).toBeDefined();
        expect(row![3]!.length, `${s.id}: the guidance sentence cell is empty`).toBeGreaterThan(0);
      });

      it("is a contiguous, same-order excerpt of a guidance sentence", () => {
        const sentence = logRow(s)?.[3] ?? "";
        expect(guidance.includes(lower(sentence)), `${s.id}: sentence not in docs/official-guidance.md: ${sentence}`).toBe(true);
        expect(isExcerpt(s.newText, sentence), `${s.id}: "${s.newText}" is not a word-for-word excerpt of "${sentence}"`).toBe(true);
      });

      it("keeps its explanation key, correct option id and source URLs", () => {
        expect(pin, `question ${s.id} is not pinned`).toBeDefined();
        expect(q!.explanationKey, `${s.id}: explanationKey changed`).toBe(pin!.explanationKey);
        expect(q!.correctOptionId, `${s.id}: correctOptionId changed`).toBe(pin!.correctOptionId);
        expect(q!.sourceUrls, `${s.id}: sourceUrls changed`).toEqual(pin!.sourceUrls);
      });
    });
  }

  it("the excerpt check accepts a cut excerpt and rejects added, changed, reordered or split words", () => {
    const sentence = "If air conditioning is not available at home, find a cooling center.";
    expect(isExcerpt("Find a cooling center", sentence)).toBe(true);
    expect(isExcerpt("find a cooling center.", sentence)).toBe(true);
    expect(isExcerpt("Find a nearby cooling center", sentence)).toBe(false);
    expect(isExcerpt("Find a cool center", sentence)).toBe(false);
    expect(isExcerpt("A cooling center find", sentence)).toBe(false);
    expect(isExcerpt("ooling center", sentence)).toBe(false);
  });
});

describe("source URLs of the rewritten questions (Requirement 29.20)", () => {
  it("every source URL of every question is a section URL of docs/official-guidance.md", () => {
    for (const q of catalogs.decisions) {
      for (const url of q.sourceUrls) expect(guidanceRaw, `${q.id}: ${url}`).toContain(`(${url})`);
    }
  });
});
