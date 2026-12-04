// Chapter title cards: a short full-screen title over the 3D when the player enters a step from the step pills or
// Next. Dark fade, the display font, one small subtitle. It is decorative (aria-hidden; the screen's heading still
// takes focus and announces the step), never blocks input, and is skipped under reduced motion and in automated
// browsers (navigator.webdriver) unless the page URL asks for it with ?chapters=on.
import { t } from "../../i18n/index.ts";
import { h } from "../dom.ts";
import type { ScreenId } from "../context.ts";

/** How long the card stays, in milliseconds. */
export const CHAPTER_MS = 1200;
/** After this long the card stops catching clicks, so it never blocks the screen under it. */
const CLICKABLE_MS = 200;

const reduced = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True when a chapter card may show now. */
export function chapterCardsEnabled(): boolean {
  if (reduced()) return false;
  if (new URLSearchParams(window.location.search).get("chapters") === "on") return true;
  return navigator.webdriver !== true;
}

let active: { readonly el: HTMLElement; readonly end: () => void } | null = null;

/** Show the card for a screen. A newer card replaces the one showing. */
export function showChapterCard(id: ScreenId, host: HTMLElement = document.body): void {
  active?.end();
  active = null;
  if (!chapterCardsEnabled()) return;
  const el = h(
    "div",
    { class: "chapter-card", "data-testid": "chapter-card", "aria-hidden": "true" },
    h("p", { class: "chapter-card__title", text: t(`chapter.${id}`) }),
    h("p", { class: "chapter-card__sub", text: t("chapter.subtitle") }),
  );
  host.appendChild(el);
  let done = false;
  const timers: ReturnType<typeof setTimeout>[] = [];
  const end = (): void => {
    if (done) return;
    done = true;
    for (const id2 of timers) clearTimeout(id2);
    document.removeEventListener("keydown", end, true);
    el.removeEventListener("pointerdown", end);
    el.remove();
    if (active?.el === el) active = null;
  };
  timers.push(setTimeout(() => (el.style.pointerEvents = "none"), CLICKABLE_MS));
  timers.push(setTimeout(end, CHAPTER_MS));
  el.addEventListener("pointerdown", end);
  // A key skips the card but is not swallowed: the game still gets it.
  document.addEventListener("keydown", end, true);
  active = { el, end };
}
