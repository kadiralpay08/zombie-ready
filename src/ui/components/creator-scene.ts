// The Character_Creator's night scene: the haunted house with its front door open and the warm light spilling
// out, the family lined up in front of it on name plates, and Wick with a Speech_Bubble. Everything drawn is
// decorative (`aria-hidden`); the names, the "+N more" count and Wick's line are real text.
// Until the HouseView of showtime task 3.11 reaches this screen, this inline SVG is the backdrop.
import type { Household } from "../../model/household.ts";
import { t } from "../../i18n/index.ts";
import { fromMarkup, h } from "../dom.ts";
import { labelOf, petLabel } from "../format.ts";
import { wickSvg } from "../svg/art.ts";
import { petPortrait, survivorPortrait } from "./look-portrait.ts";

/** At most this many members stand in the line-up; the rest show as "+N more" (Requirement 8). */
export const LINEUP_MAX = 8;

const STARS = [
  [8, 10], [22, 22], [38, 8], [55, 18], [70, 9], [86, 20], [14, 34], [92, 6],
] as const;

/** The house at night, seen from the front: purple roof, lit windows, and an open door pouring warm light. */
export function sceneMarkup(): string {
  const stars = STARS.map(([x, y]) => `<circle cx="${x * 8}" cy="${y * 3}" r="2.5" class="cs-star"/>`).join("");
  return `<svg class="creator-scene__art" viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" focusable="false" aria-hidden="true">
  <rect width="800" height="300" class="cs-sky"/>
  ${stars}
  <circle cx="690" cy="58" r="26" class="cs-moon"/>
  <path d="M0 250 Q200 214 400 240 T800 232 V300 H0 Z" class="cs-hill"/>
  <g class="cs-house">
    <rect x="260" y="104" width="280" height="150" rx="14"/>
    <path d="M238 112 L400 28 L562 112 Z" class="cs-roof"/>
    <rect x="470" y="48" width="30" height="52" rx="8" class="cs-chimney"/>
    <rect x="288" y="132" width="50" height="46" rx="12" class="cs-window"/>
    <rect x="462" y="132" width="50" height="46" rx="12" class="cs-window"/>
  </g>
  <path d="M376 254 L338 300 H462 L424 254 Z" class="cs-spill"/>
  <rect x="368" y="170" width="64" height="84" rx="26" class="cs-doorway"/>
  <path d="M368 170 Q356 212 368 254 L396 246 Q388 212 396 178 Z" class="cs-door"/>
  <circle cx="386" cy="214" r="3" class="cs-knob"/>
</svg>`;
}

export interface CreatorScene {
  readonly element: HTMLElement;
  /** Redraw the line-up for the household and show Wick's line (an en.json key under `creator.wick.`). */
  update(household: Household, wickLine: string): void;
}

export function creatorScene(): CreatorScene {
  const lineup = h("ul", { class: "lineup", "aria-label": t("creator.lineup.label") });
  const bubble = h("p", { class: "creator-scene__bubble", id: "creator-wick-line" });
  const wick = h(
    "div",
    { class: "creator-scene__wick" },
    h("div", { class: "creator-scene__wick-art", "aria-hidden": "true" }, fromMarkup(wickSvg("neutral"))),
    bubble,
  );
  const element = h(
    "div",
    { class: "creator-scene", "data-testid": "creator-scene" },
    fromMarkup(sceneMarkup()),
    h("div", { class: "creator-scene__stage" }, lineup, wick),
  );
  return {
    element,
    update(household, wickLine) {
      const members: { kind: "survivor" | "pet"; id: string; label: string; art: string }[] = [
        ...household.survivors.map((s) => ({ kind: "survivor" as const, id: s.id, label: labelOf(household, s, true), art: survivorPortrait(s.type, s.look) })),
        ...household.pets.map((p) => ({ kind: "pet" as const, id: p.id, label: petLabel(household, p), art: petPortrait(p.type, p.look) })),
      ];
      const shown = members.slice(0, LINEUP_MAX);
      lineup.replaceChildren(
        ...shown.map((m) =>
          h(
            "li",
            { class: `lineup__member lineup__member--${m.kind}`, "data-lineup": m.id },
            h("span", { class: "lineup__art", "aria-hidden": "true" }, fromMarkup(m.art)),
            h("span", { class: "lineup__plate", text: m.label }),
          ),
        ),
      );
      if (members.length > LINEUP_MAX) lineup.append(h("li", { class: "lineup__more", text: t("creator.lineup.more", { n: members.length - LINEUP_MAX }) }));
      if (members.length === 0) lineup.append(h("li", { class: "lineup__empty", text: t("creator.lineup.empty") }));
      bubble.textContent = t(wickLine);
    },
  };
}
