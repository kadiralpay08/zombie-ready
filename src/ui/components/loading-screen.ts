// The Loading_Screen: the first thing a player sees. A full-screen night panel with the game name, a progress bar and
// one preparedness tip at a time (the tips are existing Ready.gov strings). It is decorative: it never takes pointer
// input or focus, and it ends when House_3D has drawn a frame, when the Simple renderer is wanted (the setting,
// no WebGL, or a failed Three_Chunk), or after 8 seconds at most. Under reduced motion it shows the text only.
import { t } from "../../i18n/index.ts";
import { h } from "../dom.ts";
import type { HouseView } from "./house-view.ts";

/** The longest the screen stays, in milliseconds. */
export const LOADING_MAX_MS = 8000;
const TIP_MS = 2500;
const POLL_MS = 100;
const FADE_MS = 400;

/** en.json keys of existing strings that carry Ready.gov kit facts. */
export const LOADING_TIP_KEYS = ["hunt.why.water", "hunt.why.flashlights", "hunt.why.radio", "hunt.why.powerBank", "hunt.why.firstAidKit", "hunt.why.daysOfFood"] as const;

export interface LoadingScreen {
  readonly element: HTMLElement;
  /** Start watching the HouseView. Safe to call once, after the element is in the page. */
  start(): void;
  /** End now (idempotent). */
  finish(): void;
}

const reduced = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True when the 3D has drawn a frame, or when nothing 3D is coming. */
export function loadingDone(view: Pick<HouseView, "activeRenderer" | "wantedRenderer" | "mirror">): boolean {
  if (view.wantedRenderer() === "simple") return true;
  const frames = Number(view.mirror.getAttribute("data-frames") ?? "0");
  return view.activeRenderer() === "3d" && frames > 0;
}

export function createLoadingScreen(view: HouseView, onDone: () => void = () => undefined): LoadingScreen {
  const still = reduced();
  let tip = 0;
  const tipEl = h("p", { class: "loading__tip", text: t(LOADING_TIP_KEYS[0]) });
  const bar = h("div", { class: "loading__bar-fill" });
  const element = h(
    "div",
    { class: "loading", "data-testid": "loading-screen", "aria-hidden": "true" },
    h("p", { class: "loading__name", text: t("app.title") }),
    h("p", { class: "loading__status", text: t("loading.status") }),
    h("div", { class: "loading__bar" }, bar),
    h("p", { class: "loading__tip-label", text: t("loading.tipLabel") }),
    tipEl,
  );
  let ended = false;
  let poll: ReturnType<typeof setInterval> | null = null;
  let rotate: ReturnType<typeof setInterval> | null = null;
  let cap: ReturnType<typeof setTimeout> | null = null;
  const began = Date.now();

  function finish(): void {
    if (ended) return;
    ended = true;
    for (const id of [poll, rotate]) if (id !== null) clearInterval(id);
    if (cap !== null) clearTimeout(cap);
    bar.style.transform = "scaleX(1)";
    element.dataset["state"] = "leaving";
    onDone();
    setTimeout(() => element.remove(), still ? 0 : FADE_MS);
  }

  return {
    element,
    start() {
      if (loadingDone(view)) return finish();
      poll = setInterval(() => {
        if (loadingDone(view)) return finish();
        // An asymptotic bar: it never claims to be done before the scene is.
        const elapsed = Math.min(1, (Date.now() - began) / LOADING_MAX_MS);
        bar.style.transform = `scaleX(${(0.9 * elapsed).toFixed(2)})`;
      }, POLL_MS);
      if (!still) {
        rotate = setInterval(() => {
          tip = (tip + 1) % LOADING_TIP_KEYS.length;
          tipEl.textContent = t(LOADING_TIP_KEYS[tip] ?? LOADING_TIP_KEYS[0]);
        }, TIP_MS);
      }
      cap = setTimeout(finish, LOADING_MAX_MS);
    },
    finish,
  };
}
