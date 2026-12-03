import { describe, expect, it } from "vitest";
import { EMPTY_HOUSEHOLD, addPet, addSurvivor } from "../../../src/model/household.ts";
import type { Household } from "../../../src/model/household.ts";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  SHARE_TOKENS,
  shareLayout,
  standaloneAvatarSvg,
  wrapLines,
} from "../../../src/ui/components/share-layout.ts";
import type { ShareColors } from "../../../src/ui/components/share-layout.ts";
import { avatarSvg } from "../../../src/ui/svg/art.ts";

// Share_Card layout (game-feel task 15.1; Requirements 13.2, 13.3, 13.6).
function household(survivors: number, pets: number, name: string | null = null): Household {
  let h = EMPTY_HOUSEHOLD;
  for (let i = 0; i < survivors; i++) h = addSurvivor(h, { type: "adult", name });
  for (let i = 0; i < pets; i++) h = addPet(h, "dog");
  return h;
}

describe("shareLayout", () => {
  it("is 1200 by 630 and fits every avatar inside the card", () => {
    const layout = shareLayout({ outcome: "dawn", hours: 72, stars: 3, threat: "hurricane", household: household(4, 1) });
    expect([layout.width, layout.height]).toEqual([1200, 630]);
    expect([CARD_WIDTH, CARD_HEIGHT]).toEqual([1200, 630]);
    expect(layout.avatars).toHaveLength(5);
    for (const a of layout.avatars) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.x + a.width).toBeLessThanOrEqual(CARD_WIDTH);
    }
    expect(layout.moreText).toBeNull();
  });

  it("shows at most 8 avatars and '+N more' for the rest", () => {
    const layout = shareLayout({ outcome: "zombified", hours: 14, stars: 0, threat: "flood", household: household(8, 3) });
    expect(layout.avatars).toHaveLength(8);
    expect(layout.moreText).toBe("+3 more");
    const last = layout.avatars[7]!;
    expect(layout.moreX).toBeGreaterThan(last.x + last.width - 1);
    expect(layout.moreX + 150).toBeLessThanOrEqual(CARD_WIDTH);
  });

  it("states the hours or Dawn, the stars and the Threat in the text alternative", () => {
    const dawn = shareLayout({ outcome: "dawn", hours: 72, stars: 2, threat: "winterStorm", household: household(2, 0) });
    expect(dawn.alt).toContain("You saw dawn on day 3");
    expect(dawn.alt).toContain("2 of 3 stars");
    expect(dawn.alt).toContain("Winter storm");
    const lost = shareLayout({ outcome: "zombified", hours: 14, stars: 0, threat: "hurricane", household: household(2, 0) });
    expect(lost.headline).toBe("Your family survived 14 of 72 hours");
    expect(lost.alt).toContain("14 of 72 hours");
    expect(lost.alt).toContain("Hurricane");
  });

  it("never carries a name, and the notice names no agency", () => {
    const layout = shareLayout({ outcome: "dawn", hours: 72, stars: 3, threat: "tornado", household: household(2, 1, "Secretname") });
    expect(JSON.stringify(layout)).not.toContain("Secretname");
    expect(layout.notice).toMatch(/unofficial/i);
    expect(layout.notice).not.toMatch(/FEMA|CDC|Red Cross/);
  });
});

describe("wrapLines", () => {
  const measure = (s: string): number => s.length * 10;
  it("breaks at word boundaries within the width", () => {
    expect(wrapLines("one two three four", 90, measure)).toEqual(["one two", "three", "four"]);
  });
  it("keeps a single long word on its own line", () => {
    expect(wrapLines("extraordinarily big", 50, measure)).toEqual(["extraordinarily", "big"]);
  });
});

describe("standaloneAvatarSvg", () => {
  const colors = Object.fromEntries(SHARE_TOKENS.map((name, i) => [name, `rgb(${i} 0 0)`])) as unknown as ShareColors;
  it("carries its own namespace, size, token values and avatar rules", () => {
    const svg = standaloneAvatarSvg(avatarSvg("dog", "celebrate"), ".av-ol{stroke:red}", colors);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain("<style>svg{--night-950:rgb(0 0 0);");
    expect(svg).toContain(".av-ol{stroke:red}");
    expect(svg).toMatch(/width="\d+" height="\d+"/);
  });
});
