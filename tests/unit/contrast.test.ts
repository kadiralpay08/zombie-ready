import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, stripCssComments } from "./helpers/source-files.ts";

// Requirement 11.2 and 11.4: WCAG 2.1 contrast for every color pair the app uses.
const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const tokens = Object.fromEntries([...css.matchAll(/--((?:color|night|ghost|candle|flashlight)-[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1]!, m[2]!]));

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
  // Haunted-house palette (game-feel, requirements 17.3 and 20.7)
  ["night-text", "night-950", 4.5, "dark-scene text on the stage"],
  ["night-text", "night-900", 4.5, "dark-scene panel text"],
  ["night-text", "night-800", 4.5, "dark-scene panel and card text, countdown text"],
  ["night-text", "night-700", 4.5, "Timeline node text"],
  ["night-text-muted", "night-900", 4.5, "secondary text on dark panels"],
  ["night-text-muted", "night-800", 4.5, "secondary text on dark cards"],
  ["night-text-muted", "night-700", 4.5, "Timeline node secondary text"],
  ["candle-amber", "night-950", 4.5, "Courage_Candle text on the stage"],
  ["candle-amber", "night-900", 4.5, "Courage_Candle text on dark panels"],
  ["candle-amber", "night-800", 4.5, "Courage_Candle text and countdown on cards"],
  ["night-950", "ghost-green", 4.5, "Speech_Bubble text"],
  ["night-950", "ghost-purple", 4.5, "Speech_Bubble text, purple variant"],
  ["night-950", "flashlight-yellow", 4.5, "text on beam-lit surfaces"],
  ["night-950", "color-paper-shade", 3, "Still_Kit_Choice button boundary on the card (showtime 21.2)"],
  ["ghost-green", "night-900", 4.5, "Stamped_Labels and accents on dark panels"],
  ["ghost-purple", "night-900", 4.5, "accent text on dark panels"],
  ["night-pass", "night-900", 4.5, "PASS text on dark panels"],
  ["night-pass", "night-700", 4.5, "PASS Timeline node text"],
  ["night-fail", "night-900", 4.5, "FAIL text on dark panels"],
  ["night-fail", "night-700", 4.5, "FAIL Timeline node text"],
  ["night-focus", "night-950", 3, "focus indicator on the stage"],
  ["night-focus", "night-900", 3, "focus indicator on dark panels"],
  ["night-focus", "night-800", 3, "focus indicator on dark cards"],
  ["night-focus", "night-700", 3, "focus indicator on Timeline nodes"],
  ["candle-amber", "night-900", 3, "Courage_Candle flame against the stage"],
  ["ghost-green", "night-950", 4.5, "masthead title on the night page"],
  ["night-text-muted", "night-950", 4.5, "secondary text on the night page"],
  ["night-text", "night-950", 4.5, "tagline and gate message on the night page"],
  ["night-focus", "night-950", 3, "focus indicator on the step navigation"],
  ["ghost-purple-deep", "color-paper", 3, "fieldset boundaries on screen pages"],
  ["ghost-green-deep", "night-900", 3, "icon and control boundaries"],
  ["ghost-purple", "night-800", 3, "control boundaries on cards"],
  // Settings panel (game-feel task 9.3, requirements 16 and 17.3)
  ["night-text", "night-800", 4.5, "Settings button text on the night page"],
  ["night-text-muted", "night-950", 3, "Settings button boundary on the night page"],
  ["night-text", "night-900", 4.5, "Settings panel and state text on the stage"],
  ["night-text-muted", "night-900", 4.5, "Settings hints on the stage"],
  ["ghost-green", "night-900", 3, "Settings checkbox accent on the stage"],
  ["night-focus", "night-900", 3, "focus indicator in the stage Settings panel"],
  ["color-focus", "color-paper", 3, "focus indicator in the page Settings panel"],
  ["color-ink", "color-paper", 4.5, "Settings panel text and state pills on the page"],
  ["color-paper", "color-ink", 4.5, "Close settings button"],
  // Sound_Toggle (game-feel task 16.1, requirement 14.2)
  ["night-text", "night-800", 4.5, "Sound_Toggle text on the page and on the stage"],
  ["night-text-muted", "night-950", 3, "Sound_Toggle boundary on the night page"],
  ["night-text", "night-900", 3, "Sound_Toggle boundary on the stage top bar"],
  // Decision_Card (game-feel task 9.4)
  ["night-pass", "night-800", 4.5, "Right answer mark on an option button"],
  ["night-fail", "night-800", 4.5, "Your pick mark on a wrong option button"],
  ["color-link", "color-paper", 3, "countdown ring on the card"],
  // Flashlight_Moment (game-feel task 11.1, requirements 9.10 and 17.3)
  ["color-ink", "color-paper-shade", 4.5, "Flashlight card text, time left and kit name"],
  ["color-ink", "color-paper", 3, "Skip the search button boundary"],
  ["flashlight-yellow", "night-950", 3, "beam rim and kit halo against the dark room"],
  ["candle-amber", "night-950", 3, "kit against the dark room"],
  ["night-text", "night-950", 4.5, "stage text and notice while the scene is nearly black"],
  ["night-text-muted", "night-900", 4.5, "Timeline and notice text while the scene is nearly black"],
  ["candle-amber", "night-900", 4.5, "Courage_Candle text while the scene is nearly black"],
  // Go_Bag_Game and Go_Bag_Report (game-feel task 12.3)
  ["color-ink", "color-paper", 4.5, "go-bag item buttons and labels"],
  ["color-ink", "color-paper-shade", 4.5, "packed and silly item buttons, report text"],
  ["color-pass", "color-paper-shade", 4.5, "Packed mark and status text"],
  ["color-fail", "color-paper-shade", 4.5, "Missed status text"],
  ["color-link", "color-paper-shade", 4.5, "Supplies links in the report"],
  ["color-ink-muted", "color-paper-shade", 4.5, "report hints"],
  ["color-paper", "night-800", 3, "item button boundary against the room"],
  ["night-focus", "night-800", 3, "focus indicator on item buttons"],
  // Stars and Badge_Shelf (game-feel task 14.5)
  ["color-ink", "color-paper-shade", 4.5, "rating, badge name, description and Earned text"],
  ["color-ink-muted", "color-paper-shade", 4.5, "Locked text on a badge"],
  ["color-ink", "candle-amber", 3, "star outline against a filled star"],
  ["color-ink", "ghost-green", 3, "badge glyph on an earned badge"],
  ["color-ink", "color-paper", 3, "badge glyph and star outline on an unearned one"],
  ["night-text", "night-900", 4.5, "new-Badge notice text"],
  // Share_Card (game-feel task 15.1): text drawn on the canvas over night blue and the notice panel
  ["night-text", "night-950", 4.5, "Share_Card headline, stars text and notice on the notice panel"],
  ["ghost-green", "night-950", 4.5, "Share_Card title and Threat name"],
  ["night-text-muted", "night-950", 3, "Share_Card empty star outline"],
  ["night-950", "candle-amber", 3, "Share_Card filled star outline"],
  ["night-text", "night-800", 4.5, "Share_Card text near the lower sky"],
  // 3D_Proof at /?proof=3d (showtime task 1.13): panels, buttons and notes on night blue
  ["ghost-green", "night-900", 4.5, "3D_Proof headings on their panels"],
  ["color-ink", "color-paper-shade", 4.5, "3D_Proof Unofficial_Notice"],
  ["night-text", "night-900", 4.5, "3D_Proof explanation and the no-WebGL text"],
  ["night-text-muted", "night-900", 4.5, "3D_Proof status and family text"],
  ["night-text", "night-800", 4.5, "3D_Proof button text and the reduced-motion note"],
  ["night-text-muted", "night-900", 3, "3D_Proof button boundary on the panel"],
  ["ghost-green", "night-900", 3, "3D_Proof button boundary on hover"],
  ["ghost-purple", "night-900", 3, "3D_Proof reduced-motion note boundary"],
  ["night-focus", "night-900", 3, "3D_Proof focus indicator"],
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