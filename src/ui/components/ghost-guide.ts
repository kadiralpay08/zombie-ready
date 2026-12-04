// Ghost_Guide "Wick": a lantern ghost with a Speech_Bubble (Requirement 4). DOM only; the line
// choice is a pure function of the seed-derived variant, so a seed varies the lines.
import { STRINGS, t } from "../../i18n/index.ts";
import type { Strings } from "../../i18n/index.ts";
import { variantIndex } from "../../sim/seed.ts";
import { fromMarkup, h } from "../dom.ts";
import { wickSvg } from "../svg/art.ts";
import type { WickExpression } from "../svg/art.ts";
import { sourceLinks } from "./sources.ts";

/** Requirement 4.2: a Speech_Bubble holds 1 to 120 characters. */
export const BUBBLE_MIN = 1;
export const BUBBLE_MAX = 120;

/** The lists of lines: the outcomes, the question lines of a waiting Decision_Card, and the moments (showtime Requirement 6). */
export const GHOST_OUTCOMES = ["pass", "fail", "zombified", "question", "correct", "wrong", "unanswered", "flashlight", "gobag", "gobagReport"] as const;
export type GhostOutcome = (typeof GHOST_OUTCOMES)[number];

/** Requirement 4.2: pass, fail or zombified for an Event_Card. */
export function ghostOutcomeForEvent(outcome: { readonly passed: boolean; readonly meterAfter: number }): GhostOutcome {
  if (outcome.meterAfter === 0) return "zombified";
  return outcome.passed ? "pass" : "fail";
}

/** Requirements 4.3 and 4.4: cheer on pass or correct, wince on the rest, neutral when unanswered. */
export function expressionFor(outcome: GhostOutcome): WickExpression {
  if (outcome === "pass" || outcome === "correct") return "cheer";
  return outcome === "fail" || outcome === "wrong" || outcome === "zombified" ? "wince" : "neutral";
}

/** Every line key written for an outcome, in order. */
export function ghostLineKeys(outcome: GhostOutcome, strings: Strings = STRINGS): string[] {
  const prefix = `ghost.line.${outcome}.`;
  return Object.keys(strings)
    .filter((key) => key.startsWith(prefix))
    .sort((a, b) => Number(a.slice(prefix.length)) - Number(b.slice(prefix.length)));
}

/**
 * The line key for one card. `variant` is the seed-derived number already stored on the outcome;
 * `id` keeps different cards from always picking the same line. Deterministic.
 */
export function pickGhostLineKey(outcome: GhostOutcome, variant: number, id: string, strings: Strings = STRINGS): string {
  const keys = ghostLineKeys(outcome, strings);
  return keys[variantIndex(variant, `${outcome}:${id}`, keys.length)] ?? "";
}

export interface GhostLine {
  /** The I18n_Catalog key of the line, shown as `data-line` on the bubble. */
  readonly key: string;
  /** The id of the card the line belongs to, shown as `data-card` on the bubble. */
  readonly card: string;
  readonly expression: WickExpression;
  readonly text: string;
  /** Guidance sections a hint draws on. The lines written so far give no advice, so this is empty. */
  readonly sourceUrls: readonly string[];
}

/** `id` is the card id: the Seed (variant) and the id choose the line, so the same night gives the same lines (Requirement 6.10). */
export function ghostLine(outcome: GhostOutcome, variant: number, id: string): GhostLine {
  const key = pickGhostLineKey(outcome, variant, id);
  return { key, card: id, expression: expressionFor(outcome), text: t(key), sourceUrls: [] };
}

/** Requirement 4.7: the card announcement and the bubble go out as one message. */
export function combinedAnnouncement(cardText: string, bubbleText: string): string {
  return t("night.announceWick", { card: cardText, line: bubbleText });
}

const reducedMotion = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface GhostGuide {
  readonly element: HTMLElement;
  speak(line: GhostLine): void;
}

export function createGhostGuide(): GhostGuide {
  const art = h("span", { class: "ghost-guide__art", "aria-hidden": "true" });
  const lineText = h("span", { class: "speech-bubble__text" });
  const sources = h("span", { class: "speech-bubble__sources" });
  const bubble = h(
    "p",
    { class: "speech-bubble", "data-testid": "speech-bubble" },
    h("span", { class: "visually-hidden", text: `${t("ghost.says")} ` }),
    lineText,
    sources,
  );
  const element = h("div", { class: "ghost-guide", "data-testid": "ghost-guide" }, art, bubble);
  let shown: WickExpression | null = null;

  return {
    element,
    speak(line) {
      if (shown !== line.expression) {
        art.replaceChildren(fromMarkup(wickSvg(line.expression)));
        shown = line.expression;
      }
      element.dataset.expression = line.expression;
      bubble.dataset.card = line.card;
      bubble.dataset.line = line.key;
      lineText.textContent = line.text;
      sources.replaceChildren(...(line.sourceUrls.length > 0 ? [" ", sourceLinks(line.sourceUrls)] : []));
      // One short pop per line; none at all under reduced motion (Requirement 4.9).
      art.classList.remove("ghost-guide__art--pop");
      if (!reducedMotion()) {
        void art.offsetWidth;
        art.classList.add("ghost-guide__art--pop");
      }
    },
  };
}
