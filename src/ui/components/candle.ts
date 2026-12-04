// Courage_Candle: the Survival_Meter as a candle (Requirement 5). The helpers at the top are pure
// and need no DOM; createCandle() at the bottom is the DOM part.
import { t } from "../../i18n/index.ts";
import { h } from "../dom.ts";
import { tickDown, tookDamage } from "./feel.ts";

/** Requirement 5.5: at or below this value, and above 0, the candle is Low. */
export const LOW_METER = 30;
export const METER_MAX = 100;
/** Requirements 5.3 and 5.4: a change shows as text for about this long. */
export const CHANGE_TEXT_MS = 2500;

export type CandleState = "ok" | "low" | "out";

/** Candle height as a share of a full candle: 1 at 100, 0 at 0, proportional between (Requirement 5.1). */
export function heightRatio(meter: number): number {
  if (!Number.isFinite(meter)) return 0;
  return Math.min(METER_MAX, Math.max(0, meter)) / METER_MAX;
}

/** Requirements 5.5 and 5.7. */
export function candleState(meter: number): CandleState {
  if (meter <= 0) return "out";
  return meter <= LOW_METER ? "low" : "ok";
}

/** "Courage N of 100": the visible text and the accessible name (Requirement 5.2). */
export function candleLabel(meter: number): string {
  return t("candle.label", { meter: Math.round(Math.min(METER_MAX, Math.max(0, meter))) });
}

/** "Low" or "Out" while that state holds, otherwise nothing (Requirements 5.5, 5.6, 5.7). */
export function candleStatusText(meter: number): string {
  const state = candleState(meter);
  return state === "low" ? t("candle.low") : state === "out" ? t("candle.out") : "";
}

/** "-N" for lost points, "+N" for restored points, nothing for no change (Requirements 5.3, 5.4). */
export function changeText(before: number, after: number): string {
  const diff = Math.round(after) - Math.round(before);
  if (diff < 0) return t("candle.lost", { n: -diff });
  return diff > 0 ? t("candle.gained", { n: diff }) : "";
}

/** Requirement 5.6: under reduced motion the height changes at once and the flame never flickers. */
export function candleMotion(state: CandleState, reducedMotion: boolean): { readonly animateHeight: boolean; readonly flicker: boolean } {
  return { animateHeight: !reducedMotion, flicker: !reducedMotion && state === "low" };
}

export interface CandleUpdateOptions {
  /** Set the value with no "-N" or "+N" text, e.g. when a screen is rebuilt. */
  readonly silent?: boolean;
}

export interface Candle {
  readonly element: HTMLElement;
  /** Show this Survival_Meter value. A change from the last value shows "-N" or "+N" for about 2.5 s. */
  update(meter: number, options?: CandleUpdateOptions): void;
}

const reducedMotion = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createCandle(initial: number = METER_MAX, onDamage?: () => void): Candle {
  const flame = h("span", { class: "candle__flame" });
  const wax = h("span", { class: "candle__wax" }, flame);
  const stick = h("span", { class: "candle__stick", "aria-hidden": "true" }, wax);
  // The group's accessible name is the label, so the visible words are hidden from the name
  // to avoid reading them twice. The status word stays readable (Requirement 5.2).
  const label = h("span", { class: "candle__label", "aria-hidden": "true" });
  const change = h("span", { class: "candle__change", "aria-hidden": "true" });
  const status = h("span", { class: "candle__status" });
  const text = h("span", { class: "candle__text" }, label, change, status);
  const element = h("div", { class: "candle", role: "group", "data-testid": "courage-candle" }, stick, text);
  let current = initial;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shakeTimer: ReturnType<typeof setTimeout> | undefined;
  let cancelTick: (() => void) | undefined;

  function draw(meter: number): void {
    const state = candleState(meter);
    const motion = candleMotion(state, reducedMotion());
    element.setAttribute("aria-label", candleLabel(meter));
    element.dataset.state = state;
    element.classList.toggle("candle--animated", motion.animateHeight);
    element.classList.toggle("candle--flicker", motion.flicker);
    element.style.setProperty("--candle-level", String(heightRatio(meter)));
    label.textContent = candleLabel(meter);
    status.textContent = candleStatusText(meter);
  }

  draw(initial);

  return {
    element,
    update(meter, options = {}) {
      const shown = options.silent === true ? "" : changeText(current, meter);
      const before = current;
      current = meter;
      cancelTick?.();
      draw(meter);
      if (options.silent !== true && tookDamage(before, meter)) {
        // The number ticks down, the candle shakes a little, and the scene gets a red pulse.
        cancelTick = tickDown(before, meter, (v) => (label.textContent = candleLabel(v)));
        if (!reducedMotion()) {
          element.classList.remove("candle--shake");
          void element.offsetWidth;
          element.classList.add("candle--shake");
          if (shakeTimer !== undefined) clearTimeout(shakeTimer);
          shakeTimer = setTimeout(() => element.classList.remove("candle--shake"), 450);
        }
        onDamage?.();
      }
      if (timer !== undefined) clearTimeout(timer);
      change.textContent = shown;
      change.dataset.kind = shown.startsWith("-") ? "lost" : shown === "" ? "" : "gained";
      if (shown !== "") timer = setTimeout(() => (change.textContent = ""), CHANGE_TEXT_MS);
    },
  };
}
