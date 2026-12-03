// Share_Card layout: pure numbers and text, no DOM and no canvas (game-feel Requirement 13).
// share-card.ts draws what this module describes. The card never carries names, places or logos.
import { t } from "../../i18n/index.ts";
import type { Household } from "../../model/household.ts";
import type { AvatarKind } from "../svg/art.ts";
import { MAX_AVATARS } from "./avatars.ts";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/** What the card needs to know about the night. Nothing the user typed. */
export interface ShareInput {
  readonly outcome: "dawn" | "zombified";
  readonly hours: number;
  readonly stars: number;
  /** Threat id, such as "hurricane" or "winterStorm". */
  readonly threat: string;
  readonly household: Household;
}

export interface ShareAvatar {
  readonly kind: AvatarKind;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ShareLayout {
  readonly width: number;
  readonly height: number;
  readonly outcome: "dawn" | "zombified";
  readonly brand: string;
  readonly headline: string;
  readonly stars: number;
  readonly starsText: string;
  readonly threatText: string;
  readonly notice: string;
  readonly avatars: readonly ShareAvatar[];
  /** "+N more" for members that did not fit, or null. */
  readonly moreText: string | null;
  readonly moreX: number;
  /** Text alternative for the preview image (Requirement 13.6). */
  readonly alt: string;
}

const AVATAR_W = 150;
const AVATAR_H = Math.round((AVATAR_W * 120) / 100);
const SIDE = 60;
const GAP = 14;
const MORE_W = 150;
export const AVATAR_TOP = 318;

/** Which members are drawn, in household order: survivors first, then pets, at most MAX_AVATARS. */
export function shareMembers(household: Household): { readonly kinds: readonly AvatarKind[]; readonly more: number } {
  const all: AvatarKind[] = [...household.survivors.map((s) => s.type), ...household.pets.map((p) => p.type)];
  return { kinds: all.slice(0, MAX_AVATARS), more: Math.max(0, all.length - MAX_AVATARS) };
}

export function shareLayout(input: ShareInput): ShareLayout {
  const { kinds, more } = shareMembers(input.household);
  const moreText = more > 0 ? t("avatars.more", { n: more }) : null;
  const extra = moreText === null ? 0 : GAP + MORE_W;
  const count = Math.max(1, kinds.length);
  const w = Math.min(AVATAR_W, Math.floor((CARD_WIDTH - 2 * SIDE - extra - (count - 1) * GAP) / count));
  const h = Math.round((w * 120) / 100);
  const rowWidth = kinds.length * w + Math.max(0, kinds.length - 1) * GAP + extra;
  const left = Math.round((CARD_WIDTH - rowWidth) / 2);
  const avatars = kinds.map((kind, i) => ({ kind, x: left + i * (w + GAP), y: AVATAR_TOP, width: w, height: h }));
  const headline = input.outcome === "dawn" ? t("result.dawn") : t("result.zombified", { hours: input.hours });
  const starsText = t("result.stars.text", { n: input.stars });
  const threatText = t("threat.chosen", { threat: t(`threat.${input.threat}.label`) });
  return {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    outcome: input.outcome,
    brand: t("app.title"),
    headline,
    stars: input.stars,
    starsText,
    threatText,
    notice: t("share.notice"),
    avatars,
    moreText,
    moreX: left + kinds.length * (w + GAP),
    alt: t("share.alt", { headline, stars: starsText, threat: threatText }),
  };
}

/** Break text into lines no wider than maxWidth. A single word wider than the limit stays on its own line. */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter((w) => w !== "")) {
    const next = line === "" ? word : `${line} ${word}`;
    if (line !== "" && measure(next) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line !== "") lines.push(line);
  return lines;
}

/** The design tokens the card reads at draw time. Values come from the computed styles, never from this file. */
export const SHARE_TOKENS = [
  "night-950",
  "night-900",
  "night-800",
  "night-700",
  "night-text",
  "night-text-muted",
  "ghost-green",
  "ghost-green-deep",
  "ghost-purple",
  "ghost-purple-deep",
  "candle-amber",
  "flashlight-yellow",
] as const;
export type ShareToken = (typeof SHARE_TOKENS)[number];
export type ShareColors = Readonly<Record<ShareToken, string>>;

/**
 * A stand-alone SVG for one avatar. The page's CSS does not reach an image, so the avatar rules
 * (styles/avatars.css) and the token values go inside the file.
 */
export function standaloneAvatarSvg(markup: string, avatarCss: string, colors: ShareColors): string {
  const vars = SHARE_TOKENS.map((name) => `--${name}:${colors[name]};`).join("");
  const sized = markup
    .replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="${AVATAR_W}" height="${AVATAR_H}" `)
    .replace(/ aria-hidden="true" focusable="false" data-decorative/, "");
  return sized.replace(/(<svg [^>]*>)/, `$1<style>svg{${vars}}${avatarCss}</style>`);
}
