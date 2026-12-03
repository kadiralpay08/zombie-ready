// Screen 4: the night, one Event_Card at a time (Requirement 4).
import type { EventDefinition } from "../../data/loaders/events.loader.ts";
import { t } from "../../i18n/index.ts";
import type { EventOutcome } from "../../sim/engine.ts";
import type { ScreenContext, Screen } from "../context.ts";
import { h } from "../dom.ts";
import { sourceLinks } from "../components/sources.ts";
import { fillStory, storyName } from "../format.ts";
import { announce } from "../live-region.ts";

export type CardDecorator = (card: HTMLElement, outcome: EventOutcome) => void;

export function eventCard(ctx: ScreenContext, outcome: EventOutcome, index: number, decorate?: CardDecorator): HTMLLIElement {
  const def = ctx.catalogs.events.find((e) => e.id === outcome.eventId) as EventDefinition;
  const household = ctx.session.run?.baseline.household ?? ctx.store.getState().household;
  const stories = outcome.passed ? def.passStoryKeys : def.storyKeys;
  const storyKey = stories[outcome.storyVariantIndex] ?? stories[0] ?? "";
  const outcomeText = outcome.passed ? t("night.pass") : t("night.fail");
  const titleId = `card-${def.id}-title`;
  const realLife = [t(def.realLifeLineKey), outcome.extraRealLifeLineKey === null ? "" : t(outcome.extraRealLifeLineKey)].filter((s) => s !== "").join(" ");
  const card = h(
    "li",
    {
      class: `card ${outcome.passed ? "card--pass" : "card--fail"} card--enter`,
      "aria-labelledby": titleId,
      "data-event": def.id,
      "data-outcome": outcome.passed ? "pass" : "fail",
    },
    h(
      "div",
      { class: "card__head" },
      h("span", { class: "card__hour", text: t("night.hour", { hour: outcome.hour }) }),
      h("h3", { id: titleId, text: t(def.titleKey) }),
      h("span", { class: "outcome", "data-testid": "outcome", text: outcomeText }),
    ),
    h("p", { class: "story", text: fillStory(t(storyKey), storyName(household, index)) }),
    h(
      "p",
      { class: "card__numbers" },
      h("span", {
        class: `stamp verdict stamp--thunk ${outcome.meterAfter > 0 ? "stamp--pass" : "stamp--fail"}`,
        "data-testid": "card-verdict",
        text: outcome.meterAfter > 0 ? t("card.survived") : t("card.zombified"),
      }),
      t("night.damage", { damage: outcome.roundedDamage }),
      h("br"),
      t("night.meter", { meter: outcome.meterAfter }),
    ),
    h(
      "p",
      { class: "real-life" },
      h("strong", { text: t("night.realLife") }),
      ` ${realLife} `,
      sourceLinks(def.realLifeSourceUrls),
    ),
  );
  decorate?.(card, outcome);
  return card;
}

export function nightScreen(ctx: ScreenContext, decorate?: CardDecorator): Screen {
  const list = h("ol", { class: "cards", id: "cards" });
  const ending = h("div", { id: "night-ending" });
  const next = h("button", { type: "button", class: "primary", id: "next-hour", text: t("night.next") });
  const skip = h("button", { type: "button", id: "skip-night", text: t("night.skip"), onclick: () => ctx.go("result") });
  // A sticky bar, so the Next button stays in the same place on screen (playtest fix 2).
  const controls = h("div", { class: "actions night-controls no-print" }, next, skip);
  const startGate = h("p", { class: "gate", role: "status" });
  const start = h("button", { type: "button", class: "primary", id: "start-night", text: t("night.start"), onclick: () => ctx.startNight() });
  const element = h("section", { class: "screen", "aria-labelledby": "night-title" }, h("h2", { id: "night-title", text: t("night.heading") }));

  const reduced = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function reveal(animate: boolean): void {
    const run = ctx.session.run;
    if (run === null) return;
    const outcome = run.result.cardEvents[run.revealed];
    if (outcome === undefined) return;
    const card = eventCard(ctx, outcome, run.revealed, decorate);
    list.append(card);
    run.revealed += 1;
    if (animate && !reduced()) requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove("card--enter")));
    else card.classList.remove("card--enter");
    if (animate) {
      // Bring the new card into view and move focus to its heading (instant under reduced motion).
      const heading = card.querySelector<HTMLElement>("h3");
      if (heading !== null) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
      card.scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" });
    }
    const def = ctx.catalogs.events.find((e) => e.id === outcome.eventId);
    announce(
      t("night.announce", {
        hour: outcome.hour,
        title: def === undefined ? "" : t(def.titleKey),
        outcome: outcome.passed ? t("night.pass") : t("night.fail"),
        meter: outcome.meterAfter,
      }),
    );
    if (run.revealed >= run.result.cardEvents.length) finish();
  }

  function finish(): void {
    const run = ctx.session.run;
    if (run === null) return;
    next.hidden = true;
    skip.hidden = true;
    controls.hidden = true;
    const zombified = run.result.outcome === "zombified";
    const line = zombified ? t("night.zombified", { hour: run.result.hoursSurvived }) : t("result.dawn");
    ending.replaceChildren(
      h("p", { class: "outcome-line", id: "night-outcome", text: line }),
      h("button", { type: "button", class: "primary", id: "see-result", text: t("night.seeResult"), onclick: () => ctx.go("result") }),
    );
    if (zombified) setTimeout(() => announce(line), 400);
  }

  next.addEventListener("click", () => reveal(true));

  function render(): void {
    const run = ctx.session.run;
    if (run === null) {
      const blocked = ctx.store.getState().household.survivors.length === 0 || ctx.store.getState().threat === null;
      start.disabled = blocked;
      startGate.textContent = blocked ? t("gate.survivorRequired") : "";
      element.replaceChildren(element.firstChild!, startGate, start);
      return;
    }
    list.replaceChildren();
    ending.replaceChildren();
    next.hidden = false;
    skip.hidden = false;
    controls.hidden = false;
    element.replaceChildren(element.firstChild!, h("p", { class: "hint", text: t("night.started") }), list, ending, controls);
    const shown = Math.max(run.revealed, 1);
    run.revealed = 0;
    for (let i = 0; i < shown; i++) reveal(false);
  }

  render();
  return { element, update: () => undefined };
}