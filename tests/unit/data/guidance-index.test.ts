import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import index from "../../../src/data/guidance-index.json";
import { GUIDANCE_SECTIONS, isGuidanceUrl } from "../../../src/data/guidance.ts";

const GUIDANCE = readFileSync(resolve(import.meta.dirname, "../../../docs/official-guidance.md"), "utf8");

/** Re-derive the index: every "## Title (url)" heading of the guidance doc. */
function deriveSections(markdown: string): Array<{ title: string; url: string }> {
  const out: Array<{ title: string; url: string }> = [];
  for (const m of markdown.matchAll(/^##\s+(.+?)\s+\((https?:\/\/[^)\s]+)\)\s*$/gm)) {
    out.push({ title: m[1] ?? "", url: m[2] ?? "" });
  }
  return out;
}

describe("guidance index", () => {
  it("matches the sections of docs/official-guidance.md exactly", () => {
    const fromDoc = deriveSections(GUIDANCE);
    const fromIndex = index.sections.map((s) => ({ title: s.title, url: s.url }));
    expect(fromIndex).toEqual(fromDoc);
  });

  it("has unique ids and URLs", () => {
    expect(new Set(GUIDANCE_SECTIONS.map((s) => s.id)).size).toBe(GUIDANCE_SECTIONS.length);
    expect(new Set(GUIDANCE_SECTIONS.map((s) => s.url)).size).toBe(GUIDANCE_SECTIONS.length);
  });

  it("recognizes only guidance URLs", () => {
    expect(isGuidanceUrl("https://www.ready.gov/kit")).toBe(true);
    expect(isGuidanceUrl("https://www.ready.gov/kit/")).toBe(false);
    expect(isGuidanceUrl("https://example.com/kit")).toBe(false);
  });

  it("recognizes the disaster-specific sections, such as earthquakes", () => {
    expect(isGuidanceUrl("https://www.ready.gov/earthquakes")).toBe(true);
    expect(GUIDANCE_SECTIONS.map((s) => s.id).slice(5)).toEqual([
      "earthquakes",
      "tornadoes",
      "floods",
      "hurricanes",
      "wildfires",
      "winter-weather",
      "extreme-heat",
    ]);
  });

  it("every indexed URL appears verbatim in the guidance doc", () => {
    for (const s of GUIDANCE_SECTIONS) expect(GUIDANCE.includes(s.url), s.url).toBe(true);
  });
});