import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ALL_ART } from "../../../src/ui/svg/art.ts";
import { ROOT, listFiles } from "../helpers/source-files.ts";

// Requirement 12.1, 12.2 and 10.12: hand-drawn inline SVG, accessible, no raster or stock art.
describe("inline SVG art", () => {
  it.each(Object.entries(ALL_ART))("%s is decorative and hidden from screen readers and print", (_name, markup) => {
    expect(markup.startsWith("<svg")).toBe(true);
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('focusable="false"');
    expect(markup).toContain("data-decorative");
  });

  it.each(Object.entries(ALL_ART))("%s has no color values, raster images, text or links", (_name, markup) => {
    expect(markup).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
    expect(markup).not.toMatch(/<(image|img|text|a|foreignObject|title)\b/);
    expect(markup).not.toMatch(/href=|base64/);
  });

  it("the app ships no raster images or stock art", () => {
    const raster = listFiles(resolve(ROOT, "src"), [".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp"]);
    expect(raster.map((f) => relative(ROOT, f))).toEqual([]);
  });

  it("no source file loads an image from another site", () => {
    for (const file of listFiles(resolve(ROOT, "src"), [".ts", ".css", ".html"])) {
      expect(readFileSync(file, "utf8"), relative(ROOT, file)).not.toMatch(/<img[^>]+src=["']https?:/);
    }
  });
});