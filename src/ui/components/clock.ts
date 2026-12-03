// The Survival_Clock: the hours the household would last right now (Requirement 2.8, 2.9).
// Whenever an item changes the result, the clock briefly shows the change, for example
// "+6 hours" (playtest fix 1).
import { t } from "../../i18n/index.ts";
import type { SimulationResult } from "../../sim/engine.ts";
import { formatChange, summarize } from "../../sim/fixes.ts";
import type { RunSummary } from "../../sim/fixes.ts";
import { h } from "../dom.ts";
import { announce } from "../live-region.ts";

export const CHANGE_VISIBLE_MS = 2500;

export interface Clock {
  readonly element: HTMLElement;
  update(result: SimulationResult | null): void;
}

export function changeTemplates() {
  return {
    hours: t("change.hours"),
    meterAtDawn: t("change.meterAtDawn"),
    lessDamage: t("change.lessDamage"),
    moreDamage: t("change.moreDamage"),
  };
}

const same = (a: RunSummary, b: RunSummary): boolean =>
  a.hoursSurvived === b.hoursSurvived && a.finalMeter === b.finalMeter && a.totalDamage === b.totalDamage && a.outcome === b.outcome;

export function createClock(decorate?: (el: HTMLElement, result: SimulationResult | null) => void): Clock {
  const value = h("p", { class: "clock__value", id: "clock-value" });
  const change = h("p", { class: "clock__delta", id: "clock-delta", "data-testid": "clock-delta" });
  const element = h("section", { class: "clock", "aria-label": t("clock.label"), "data-testid": "survival-clock" }, value, change);
  let last: RunSummary | null | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | null = null;
  return {
    element,
    update(result) {
      if (result === null) value.textContent = t("gate.survivorRequired");
      else if (result.outcome === "dawn") value.textContent = t("clock.dawn");
      else value.textContent = t("clock.value", { hours: result.hoursSurvived });
      element.dataset.hours = result === null ? "" : String(result.hoursSurvived);
      decorate?.(element, result);
      const next = result === null ? null : summarize(result);
      if (last !== undefined && last !== null && next !== null && !same(last, next)) {
        const delta = formatChange(last, next, changeTemplates());
        change.textContent = t("clock.delta", { delta });
        change.classList.add("clock__delta--show");
        if (hideTimer !== null) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => change.classList.remove("clock__delta--show"), CHANGE_VISIBLE_MS);
        announce(t("clock.announceChange", { value: value.textContent ?? "", delta }));
      }
      last = next;
    },
  };
}