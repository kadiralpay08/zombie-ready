// One polite live region for every announcement (clock, cards, replay, radio, copy).
import { h } from "./dom.ts";

let region: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

export function createLiveRegion(): HTMLElement {
  region = h("div", { class: "visually-hidden", role: "status", "aria-live": "polite", "aria-atomic": "true" });
  return region;
}

/** Announce text to screen readers. Clearing first makes a repeated message speak again. */
export function announce(text: string): void {
  const target = region;
  if (target === null) return;
  target.textContent = "";
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(() => {
    target.textContent = text;
  }, 30);
}

/** The current announcement, for tests. */
export function lastAnnouncement(): string {
  return region?.textContent ?? "";
}