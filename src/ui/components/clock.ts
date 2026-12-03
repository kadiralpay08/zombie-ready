// The Survival_Clock: the hours the household would last right now (Requirement 2.8, 2.9).
import { t } from "../../i18n/index.ts";
import type { SimulationResult } from "../../sim/engine.ts";
import { h } from "../dom.ts";
import { announce } from "../live-region.ts";

export interface Clock {
  readonly element: HTMLElement;
  update(result: SimulationResult | null): void;
}

export function createClock(decorate?: (el: HTMLElement, result: SimulationResult | null) => void): Clock {
  const value = h("p", { class: "clock__value", id: "clock-value" });
  const element = h("section", { class: "clock", "aria-label": t("clock.label"), "data-testid": "survival-clock" }, value);
  let last: number | null | undefined;
  return {
    element,
    update(result) {
      const hours = result === null ? null : result.hoursSurvived;
      if (result === null) value.textContent = t("gate.survivorRequired");
      else if (result.outcome === "dawn") value.textContent = t("clock.dawn");
      else value.textContent = t("clock.value", { hours: result.hoursSurvived });
      element.dataset.hours = hours === null ? "" : String(hours);
      decorate?.(element, result);
      if (last !== undefined && hours !== last && result !== null) {
        announce(result.outcome === "dawn" ? t("clock.announceDawn") : t("clock.announce", { hours: result.hoursSurvived }));
      }
      last = hours;
    },
  };
}