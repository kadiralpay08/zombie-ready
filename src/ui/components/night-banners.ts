// Game-feel banners of the night: the storm intro, the hour banner and the achievement toast.
// Each is real DOM text over the scene. Motion is transform and opacity only, and none runs under Reduced_Motion_Preference.
import { t } from "../../i18n/index.ts";
import { fromMarkup, h } from "../dom.ts";
import { badgeIcon } from "../svg/art.ts";
import type { BadgeId } from "../../sim/badges.ts";
import { sound } from "./sound.ts";
import type { Voice } from "./sound-plan.ts";

/** How long the storm intro stays, in milliseconds. */
export const INTRO_MS = 3000;
/** How long an hour banner stays, in milliseconds. */
export const HOUR_BANNER_MS = 1000;
/** How long one achievement toast stays, in milliseconds. */
export const ACHIEVEMENT_MS = 3500;

function reduced(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface StormIntro {
  /** End the intro now. Safe to call more than once. */
  finish(): void;
}

/**
 * The storm intro: a banner "Hour 0 · The hurricane arrives" for about 3 s. A click or any key skips it.
 * It never blocks a control: the listeners only watch, so a click on Next still reaches Next.
 */
export function showStormIntro(threatLabel: string, onDone: () => void): StormIntro {
  const banner = h(
    "div",
    { class: "storm-intro", "data-testid": "storm-intro" },
    h("p", { class: "storm-intro__title", text: t("intro.banner", { threat: threatLabel.toLowerCase() }) }),
    h("p", { class: "storm-intro__hint", text: t("intro.skip") }),
  );
  document.body.appendChild(banner);
  let done = false;
  const timer = setTimeout(finish, INTRO_MS);
  function finish(): void {
    if (done) return;
    done = true;
    clearTimeout(timer);
    document.removeEventListener("keydown", finish, true);
    document.removeEventListener("pointerdown", finish, true);
    banner.remove();
    onDone();
  }
  document.addEventListener("keydown", finish, true);
  document.addEventListener("pointerdown", finish, true);
  return { finish };
}

let hourBanner: HTMLElement | null = null;
let hourTimer: ReturnType<typeof setTimeout> | undefined;

/** A slim "Hour 14" banner that slides in at the top center for about 1 s. */
export function showHourBanner(hour: number): void {
  hourBanner?.remove();
  clearTimeout(hourTimer);
  const banner = h("div", { class: "hour-banner", "data-testid": "hour-banner", "aria-hidden": "true", text: t("night.hour", { hour }) });
  hourBanner = banner;
  document.body.appendChild(banner);
  hourTimer = setTimeout(() => {
    banner.remove();
    if (hourBanner === banner) hourBanner = null;
  }, reduced() ? HOUR_BANNER_MS : HOUR_BANNER_MS + 100);
}

/** Remove the hour banner now (the screen is leaving). */
export function clearHourBanner(): void {
  clearTimeout(hourTimer);
  hourBanner?.remove();
  hourBanner = null;
}

const queue: { readonly id: BadgeId; readonly name: string }[] = [];
let showing = false;

/**
 * "Achievement unlocked" toasts, one badge at a time. The text is also in the live region (result.ts announces the
 * new badges once), so the toast is hidden from screen readers to avoid a second announcement.
 */
export function achievementToasts(badges: readonly { readonly id: BadgeId; readonly name: string }[]): void {
  queue.push(...badges);
  if (!showing) next();
}

function next(): void {
  const badge = queue.shift();
  if (badge === undefined) {
    showing = false;
    return;
  }
  showing = true;
  const icon = h("span", { class: "achievement-toast__icon", "aria-hidden": "true" });
  icon.append(fromMarkup(badgeIcon(badge.id, true)));
  const el = h(
    "div",
    { class: "hud-toast achievement-toast", "data-testid": "achievement-toast", "aria-hidden": "true" },
    icon,
    h("span", { class: "achievement-toast__text" }, h("strong", { text: t("achievement.unlocked") }), h("span", { text: badge.name })),
  );
  document.body.appendChild(el);
  setTimeout(() => {
    el.dataset["leaving"] = "true";
    setTimeout(() => {
      el.remove();
      next();
    }, 300);
  }, ACHIEVEMENT_MS);
}

/** A small rising "pop" for star number `index` (0 to 2). Plays only while sound is on. */
export function starPopSound(index: number): void {
  const pitch = [784, 988, 1175][index] ?? 784;
  const voice: Voice = { kind: "tone", wave: "sine", from: pitch, to: pitch * 1.25, at: 0, dur: 0.25, gain: 0.5, lowpass: 5000 };
  sound.playVoices([voice]);
}
