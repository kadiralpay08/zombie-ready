import { describe, expect, it } from "vitest";
import { hasString, t } from "../../../src/i18n/index.ts";
import { readFileSync } from "node:fs";

// The dev playgrounds build their heading, title and intro from a key prefix (src/ui/playground-entry.ts).
// A wrong prefix once showed raw keys; this test resolves every string of every playground.
const PREFIXES = { walk: "walk.playground", night: "walk.night", characters: "character.lineup" } as const;

describe("playground strings", () => {
  it("resolves heading, docTitle and intro of every playground kind to real text", () => {
    for (const [kind, prefix] of Object.entries(PREFIXES)) {
      for (const part of ["heading", "docTitle", "intro"]) {
        const key = `${prefix}.${part}`;
        expect(hasString(key), `${kind}: ${key}`).toBe(true);
        const text = t(key);
        expect(text, key).not.toBe(key);
        expect(text.trim().length, key).toBeGreaterThan(3);
      }
    }
  });

  it("matches the prefixes used by playground-entry.ts", () => {
    const src = readFileSync("src/ui/playground-entry.ts", "utf8");
    expect(src).toContain('kind === "walk" ? "walk.playground" : kind === "night" ? "walk.night" : "character.lineup"');
  });

  it("has no raw key shown by any walk, night or lineup string", () => {
    const json = JSON.parse(readFileSync("src/i18n/en.json", "utf8")) as Record<string, string>;
    for (const [key, value] of Object.entries(json)) {
      if (/^(walk\.|character\.lineup)/.test(key)) {
        expect(value.length, key).toBeGreaterThan(0);
        expect(value, key).not.toMatch(/\bE to search|Press E\b/);
      }
    }
  });
});
