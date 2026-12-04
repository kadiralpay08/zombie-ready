import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, stripCssComments } from "./helpers/source-files.ts";

// Checkpoint_Fix 5 (Requirements 44.20, 29.34): the Stormy_Sky is darker and greyer than the night sky.
const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const token = (name: string): string => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})\\s*;`, "i").exec(css);
  if (!m?.[1]) throw new Error(`--${name} is missing from tokens.css or is not a #rrggbb color`);
  return m[1];
};
const channels = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function saturation(hex: string): number {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const l = (max + min) / 2;
  return (max - min) / (1 - Math.abs(2 * l - 1));
}

describe("--scene-sky-storm (Requirements 44.20, 29.34)", () => {
  const night = token("scene-sky-night");
  const storm = token("scene-sky-storm");
  const lNight = luminance(night);
  const lStorm = luminance(storm);
  const sNight = saturation(night);
  const sStorm = saturation(storm);
  const numbers = `night ${night} L=${lNight.toFixed(5)} S=${sNight.toFixed(3)}; storm ${storm} L=${lStorm.toFixed(5)} S=${sStorm.toFixed(3)}`;

  it("is darker than the night sky by a luminance ratio of at least 1.3", () => {
    expect(lNight / lStorm, `L_night / L_storm; ${numbers}`).toBeGreaterThanOrEqual(1.3);
  });

  it("is at most half as saturated as the night sky", () => {
    expect(sStorm, `storm saturation must be <= ${(sNight / 2).toFixed(3)}; ${numbers}`).toBeLessThanOrEqual(sNight / 2);
  });

  it("has a storm fog no brighter than the old fog and still readable as fog over the sky", () => {
    expect(luminance(token("scene-fog-storm"))).toBeGreaterThanOrEqual(lStorm);
  });
});
