// Pieces of the Supplies_Hunt screens (showtime tasks 5.14 to 5.17): the progress meter, the Go_Bag_Bar
// with its flying chips, Wick's speech bubble and the paper stamp. DOM only; the rules live in src/sim/hunt.ts.
import { t } from "../../i18n/index.ts";
import type { HuntAnswers } from "../../sim/hunt.ts";
import { fromMarkup, h } from "../dom.ts";
import { wickSvg } from "../svg/art.ts";
import type { WickExpression } from "../../sim/scene.ts";

/** Longest flight of a found chip into the Go_Bag_Bar, in ms (art direction: reactions are 600 ms or less). */
export const FLY_MS = 560;
/** The stamp "On the shopping list" lands in 400 ms or less. */
export const STAMP_MS = 380;

export const reducedMotion = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Escape closes a card and gives focus back to the button that opened it. */
export function closeOnEscape(card: HTMLElement, close: () => void): void {
  card.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    }
  });
}

export interface Meter {
  readonly element: HTMLElement;
  update(done: number, total: number): void;
}

/** A glowing track that fills with `transform: scaleX` only. Decorative: the numbers are text beside it. */
export function createMeter(): Meter {
  const fill = h("span", { class: "hunt-meter__fill" });
  const element = h("div", { class: "hunt-meter", "aria-hidden": "true" }, fill);
  return {
    element,
    update(done, total) {
      fill.style.transform = `scaleX(${total > 0 ? Math.min(1, done / total) : 0})`;
    },
  };
}

export interface BagEntry {
  readonly id: string;
  readonly label: string;
}

export interface Bag {
  readonly element: HTMLElement;
  /** Show exactly these entries. New ones fly in from `origins[id]` when it is given and motion is allowed. */
  sync(entries: readonly BagEntry[], origins?: Readonly<Record<string, HTMLElement | null>>): void;
}

/** One chip flies from `from` to `to` along a short arc, then is gone. Nothing is moved by layout properties. */
export function flyChip(from: HTMLElement, to: HTMLElement, label: string): void {
  if (reducedMotion() || typeof from.animate !== "function") return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const chip = h("span", { class: "hunt-fly", "aria-hidden": "true", text: label });
  chip.style.left = `${a.left + a.width / 2}px`;
  chip.style.top = `${a.top + a.height / 2}px`;
  document.body.append(chip);
  const move = (x: number, y: number, scale: number): string => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
  const flight = chip.animate(
    [
      { transform: move(0, 0, 0.6), opacity: 0.9 },
      { transform: move(dx * 0.45, dy * 0.45 - 48, 1.15), opacity: 1, offset: 0.45 },
      { transform: move(dx, dy, 0.5), opacity: 0.4 },
    ],
    { duration: FLY_MS, easing: "ease-in-out" },
  );
  const done = (): void => chip.remove();
  flight.onfinish = done;
  flight.oncancel = done;
}

/** The Go_Bag_Bar: what the player has found or taken so far, as a list of chips (text, never only art). */
export function createBag(): Bag {
  const list = h("ul", { class: "hunt-bag__list", id: "hunt-bag-list" });
  const empty = h("p", { class: "hunt-bag__empty", id: "hunt-bag-empty", text: t("hunt.bag.empty") });
  const element = h(
    "section",
    { class: "hunt-bag", id: "hunt-bag", "aria-label": t("hunt.bag.label"), "data-testid": "hunt-bag" },
    h("h3", { class: "hunt-bag__title", text: t("hunt.bag.label") }),
    list,
    empty,
  );
  return {
    element,
    sync(entries, origins = {}) {
      const have = new Map<string, HTMLElement>();
      for (const li of Array.from(list.children)) if (li instanceof HTMLElement) have.set(li.dataset.item ?? "", li);
      const wanted = new Set(entries.map((e) => e.id));
      for (const [id, li] of have) if (!wanted.has(id)) li.remove();
      for (const entry of entries) {
        if (have.has(entry.id)) continue;
        const chip = h("li", { class: "hunt-bag__chip", "data-item": entry.id }, h("span", { class: "hunt-bag__mark", "aria-hidden": "true", text: "✓" }), ` ${entry.label}`);
        list.append(chip);
        const from = origins[entry.id];
        if (from) {
          chip.classList.add("hunt-bag__chip--arriving");
          flyChip(from, element, entry.label);
          bounce(element);
        }
      }
      empty.hidden = entries.length > 0;
      element.dataset.count = String(entries.length);
    },
  };
}

/** Wick's speech bubble with his picture. The line is real text; the picture is decorative. */
export interface Wick {
  readonly element: HTMLElement;
  say(text: string, expression?: WickExpression): void;
}

export function createWick(): Wick {
  const art = h("span", { class: "hunt-wick__art", "aria-hidden": "true" });
  const line = h("span", { class: "hunt-wick__line", "data-testid": "hunt-wick-line" });
  let shown: WickExpression | null = null;
  const element = h(
    "div",
    { class: "hunt-wick", "data-testid": "hunt-wick" },
    art,
    h("p", { class: "hunt-wick__bubble" }, h("span", { class: "visually-hidden", text: `${t("ghost.says")} ` }), line),
  );
  return {
    element,
    say(text, expression = "neutral") {
      if (shown !== expression) {
        art.replaceChildren(fromMarkup(wickSvg(expression)));
        shown = expression;
      }
      element.dataset.expression = expression;
      line.textContent = text;
    },
  };
}

/** Pick one of the numbered Wick lines `<prefix>.1`, `<prefix>.2`, ... by a counter. */
export function wickLine(prefix: string, count: number, n: number): string {
  return t(`${prefix}.${(Math.abs(n) % count) + 1}`);
}

/** Answers that put an item on the shopping list. */
export const onList = (answers: HuntAnswers, itemId: string): boolean => answers[itemId] === "missing" || answers[itemId] === "unsure";

/** Keep Tab inside a popup that asks a question (a focus trap). Escape is handled by `closeOnEscape`. */
export function trapFocus(popup: HTMLElement): void {
  popup.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const items = [...popup.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [tabindex]")].filter(
      (el) => !el.hasAttribute("disabled") && el.getAttribute("tabindex") !== "-1" && !el.closest("[hidden]") && el.offsetParent !== null,
    );
    const first = items[0];
    const last = items[items.length - 1];
    if (first === undefined || last === undefined) return;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === popup || !popup.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !popup.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  });
}

/** How long a toast stays, in ms. */
export const TOAST_MS = 4000;

export interface Toaster {
  show(text: string): void;
  clear(): void;
}

/**
 * One `.hud-toast` at a time in `host`. It is silent for screen readers on purpose: every message here is also
 * sent through the live region by the caller, so a second announcement would only repeat it.
 */
export function createToaster(host: HTMLElement): Toaster {
  let element: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const clear = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    element?.remove();
    element = null;
  };
  return {
    clear,
    show(text) {
      clear();
      element = h("div", { class: "hud-toast hunt-toast", "aria-hidden": "true", text });
      host.append(element);
      timer = setTimeout(clear, TOAST_MS);
    },
  };
}

/** A room banner, top center, gone after BANNER_MS. aria-hidden: the caller announces the room. */
export const BANNER_MS = 1500;
export interface Banner {
  show(text: string): void;
  clear(): void;
}
export function createBanner(host: HTMLElement): Banner {
  let element: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const clear = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    element?.remove();
    element = null;
  };
  return {
    clear,
    show(text) {
      clear();
      element = h("div", { class: "hunt-banner", "aria-hidden": "true", "data-testid": "hunt-banner", text });
      host.append(element);
      timer = setTimeout(clear, BANNER_MS);
    },
  };
}

/** A small bounce of the go-bag when something lands in it. Transform only; none under reduced motion. */
export function bounce(element: HTMLElement): void {
  if (reducedMotion() || typeof element.animate !== "function") return;
  element.animate([{ transform: "scale(1)" }, { transform: "scale(1.06, 0.94)", offset: 0.5 }, { transform: "scale(1)" }], { duration: 300, delay: FLY_MS - 120, easing: "ease-out" });
}

/** The stamp on the "Hunt complete" card, from how much of the kit was found. Pure. */
export type HuntStamp = "ready" | "almost" | "shopping";
export function huntStamp(found: number, applicable: number): HuntStamp {
  if (applicable <= 0) return "ready";
  const share = found / applicable;
  return share >= 0.8 ? "ready" : share >= 0.4 ? "almost" : "shopping";
}

/** Count a number up from 0 to `target` in about `ms`. Under reduced motion the final number shows at once. */
export function countUp(element: HTMLElement, target: number, ms = 700): void {
  element.textContent = String(target);
  if (reducedMotion() || target <= 0 || typeof requestAnimationFrame !== "function") return;
  const start = performance.now();
  element.textContent = "0";
  const step = (now: number): void => {
    if (!element.isConnected) return;
    const k = Math.min(1, (now - start) / ms);
    element.textContent = String(Math.round(target * k));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** A short floating mark ("+1" or "?") that drifts and fades. `to` is where it flies (optional). Transform and opacity only. */
export function floatMark(from: HTMLElement, text: string, to?: HTMLElement | null, ms = 560): void {
  if (reducedMotion() || typeof from.animate !== "function") return;
  const a = from.getBoundingClientRect();
  const b = to?.getBoundingClientRect();
  const dx = b ? b.left + b.width / 2 - (a.left + a.width / 2) : 0;
  const dy = b ? b.top + b.height / 2 - (a.top + a.height / 2) : -40;
  const mark = h("span", { class: "hunt-float", "aria-hidden": "true", text });
  mark.style.left = `${a.left + a.width / 2}px`;
  mark.style.top = `${a.top + a.height / 2}px`;
  document.body.append(mark);
  const at = (x: number, y: number, s: number): string => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${s})`;
  const run = mark.animate(
    [
      { transform: at(0, 0, 0.7), opacity: 0 },
      { transform: at(dx * 0.2, dy * 0.2 - 24, 1.2), opacity: 1, offset: 0.25 },
      { transform: at(dx, dy, 0.8), opacity: 0 },
    ],
    { duration: ms, easing: "ease-out" },
  );
  run.onfinish = () => mark.remove();
  run.oncancel = () => mark.remove();
}

/** The item drops into the shopping-list counter, which bumps. Transform only; none under reduced motion. */
export function dropIntoCounter(from: HTMLElement, label: string, counter: HTMLElement): void {
  flyChip(from, counter, label);
  if (reducedMotion() || typeof counter.animate !== "function") return;
  counter.animate([{ transform: "scale(1)" }, { transform: "scale(1.18, 0.88)", offset: 0.5 }, { transform: "scale(1)" }], { duration: 300, delay: FLY_MS - 120, easing: "ease-out" });
}

export interface KeyPrompt {
  readonly element: HTMLElement;
  /** Show the hint text, or hide the prompt with null. */
  set(text: string | null): void;
}

/** A `.hud-prompt` key hint. Hidden when empty. The same action is always a DOM button, so it is aria-hidden. */
export function createPrompt(): KeyPrompt {
  const element = h("p", { class: "hud-prompt hunt-prompt", id: "hunt-prompt", "aria-hidden": "true", hidden: true });
  return {
    element,
    set(text) {
      element.hidden = text === null;
      if (text !== null && element.textContent !== text) element.textContent = text;
    },
  };
}
