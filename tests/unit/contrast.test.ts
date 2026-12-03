import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, stripCssComments } from "./helpers/source-files.ts";

// Requirement 11.2 and 11.4: WCAG 2.1 contrast for every color pair the app uses.
const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const tokens = Object.fromEntries([...css.matchAll(/--(color-[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1]!, m[2]!]));

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// [foreground, background, minimum ratio, where it is used]
const PAIRS: Array<[string, string, number, string]> = [
  ["color-ink", "color-paper", 4.5, "body text"],
  ["color-ink", "color-paper-shade", 4.5, "text on cards, notice and autopsy rows"],
  ["color-ink", "color-white", 4.5, "text in inputs and wallet cards"],
  ["color-ink-muted", "color-paper", 4.5, "hints and disabled buttons"],
  ["color-ink-muted", "color-paper-shade", 4.5, "hints on cards"],
  ["color-link", "color-paper", 4.5, "links"],
  ["color-link", "color-paper-shade", 4.5, "source links on cards"],
  ["color-fail", "color-paper", 4.5, "error text"],
  ["color-fail", "color-paper-shade", 4.5, "FAIL stamps on cards"],
  ["color-pass", "color-paper", 4.5, "PASS and DAWN stamps"],
  ["color-pass", "color-paper-shade", 4.5, "PASS and DONE stamps on cards"],
  ["color-paper", "color-ink", 4.5, "primary and current-step buttons"],
  ["color-focus", "color-paper", 3, "focus ring"],
  ["color-focus", "color-paper-shade", 3, "focus ring on cards"],
  ["color-ink", "color-paper", 3, "control borders"],
  ["color-black", "color-white", 4.5, "printed text"],
];

describe("color contrast", () => {
  it.each(PAIRS)("%s on %s is at least %d:1 (%s)", (fg, bg, min) => {
    expect(tokens[fg], fg).toBeDefined();
    expect(tokens[bg], bg).toBeDefined();
    expect(contrast(tokens[fg]!, tokens[bg]!)).toBeGreaterThanOrEqual(min);
  });

  it("matches known reference values", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });
});