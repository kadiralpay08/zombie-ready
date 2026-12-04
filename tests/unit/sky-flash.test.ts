import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, stripCssComments } from "./helpers/source-files.ts";

// Requirement 13.7: the Lightning_Flash lifts the sky only as far as `--scene-sky-flash`, whose
// relative luminance stays below the WCAG 2.3.1 general-flash step against the sky it flashes over.
// WCAG 2.3.1 counts a general flash when the relative luminance changes by 0.1 or more (10 percent
// of the maximum) and the darker state is below 0.8. Both flashes of an event go from the stormy
// sky (or the clear night sky) to the flash sky and back.
const GENERAL_FLASH_STEP = 0.1;

const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const token = (name: string): string => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})\\s*;`, "i").exec(css);
  if (!m?.[1]) throw new Error(`--${name} is missing from tokens.css or is not a #rrggbb color`);
  return m[1];
};

export function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

describe("--scene-sky-flash (Requirement 13.7)", () => {
  for (const base of ["scene-sky-storm", "scene-sky-night"]) {
    it(`stays below the general-flash step against --${base}`, () => {
      const flash = relativeLuminance(token("scene-sky-flash"));
      const sky = relativeLuminance(token(base));
      const step = Math.abs(flash - sky);
      expect(step, `luminance flash ${flash.toFixed(4)} vs ${base} ${sky.toFixed(4)}: step ${step.toFixed(4)}`).toBeLessThan(GENERAL_FLASH_STEP);
    });
  }

  it("is brighter than the stormy sky, so the flash is visible", () => {
    expect(relativeLuminance(token("scene-sky-flash"))).toBeGreaterThan(relativeLuminance(token("scene-sky-storm")) * 3);
  });
});
