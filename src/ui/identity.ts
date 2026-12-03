// Puts the field-manual art on the parts of the app that do the work: the Survival_Clock,
// the Event_Cards and the Autopsy checklist (Requirement 12). No free-standing ornaments.
import { t } from "../i18n/index.ts";
import type { AutopsyEntry } from "../sim/autopsy.ts";
import type { EventOutcome, SimulationResult } from "../sim/engine.ts";
import { fromMarkup, h } from "./dom.ts";
import { failIcon, passIcon, tapeStrip, zombieDawn, zombieLurking } from "./svg/art.ts";

/** A rubber-stamp label. The words come from en.json. */
export function stamp(text: string, tone: "pass" | "fail" | "ink", extraClass = ""): HTMLElement {
  return h("span", { class: `stamp stamp--${tone} ${extraClass}`.trim(), text });
}

/** Tape the top edge of an element. */
export function tape(el: HTMLElement): void {
  if (el.querySelector(":scope > .tape") !== null) return;
  el.classList.add("taped");
  el.prepend(fromMarkup(tapeStrip()));
}

/** Clock: the hours as a stamp, and a lurking zombie that falls asleep at dawn. */
export function decorateClock(el: HTMLElement, result: SimulationResult | null): void {
  tape(el);
  el.querySelector(":scope > .clock__art")?.remove();
  if (result === null) return;
  const dawn = result.outcome === "dawn";
  const label = dawn ? t("clock.stamp.dawn") : t("clock.stamp.hours", { hours: result.hoursSurvived });
  const art = h("div", { class: "clock__art", "aria-hidden": "true" });
  art.append(fromMarkup(dawn ? zombieDawn("zombie zombie--clock") : zombieLurking("zombie zombie--clock")));
  art.append(stamp(label, dawn ? "pass" : "fail", "stamp--clock"));
  el.append(art);
}

/** Card: a PASS or FAIL stamp with a drawn tick or cross, and a zombie on failures. */
export function decorateCard(card: HTMLElement, outcome: EventOutcome): void {
  tape(card);
  const label = card.querySelector<HTMLElement>(".outcome");
  if (label !== null) {
    label.classList.add("stamp", outcome.passed ? "stamp--pass" : "stamp--fail", "stamp--thunk");
    label.prepend(fromMarkup(outcome.passed ? passIcon() : failIcon()));
  }
  const head = card.querySelector(".card__head");
  if (head !== null && !outcome.passed) head.append(fromMarkup(zombieLurking("zombie zombie--card")));
  if (head !== null && outcome.eventId === "dawn") head.append(fromMarkup(zombieDawn("zombie zombie--card")));
}

/** Autopsy row: a DONE stamp once the fix is checked off. */
export function decorateFix(row: HTMLElement, _entry: AutopsyEntry, done: boolean): void {
  if (!done) return;
  const s = stamp(t("result.done"), "pass", "stamp--done stamp--thunk");
  s.setAttribute("aria-hidden", "true");
  row.prepend(s);
}