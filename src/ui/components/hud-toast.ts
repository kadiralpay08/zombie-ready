// A short game message at the top center. It also goes to the polite live region for screen readers.
import { h } from "../dom.ts";
import { announce } from "../live-region.ts";

/** How long a toast stays, in milliseconds. */
export const TOAST_MS = 4000;
const FADE_MS = 300;

/** Show `text` as a .hud-toast for about 4 s and announce it. A newer toast replaces the one showing. */
export function toast(text: string, host: HTMLElement = document.body): HTMLElement {
  for (const old of Array.from(host.querySelectorAll(":scope > .hud-toast"))) old.remove();
  const el = h("div", { class: "hud-toast", "data-testid": "hud-toast", text });
  host.appendChild(el);
  announce(text);
  setTimeout(() => {
    el.dataset.leaving = "true";
    setTimeout(() => el.remove(), FADE_MS);
  }, TOAST_MS);
  return el;
}
