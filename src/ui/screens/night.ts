// Screen 4: the night, one Event_Card at a time (Requirement 4).
import type { EventDefinition } from "../../data/loaders/events.loader.ts";
import { t } from "../../i18n/index.ts";
import type { EventOutcome } from "../../sim/engine.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import type { Run, ScreenContext, Screen } from "../context.ts";
import { h } from "../dom.ts";
import { createAvatars, reactionForEnd, reactionForEvent } from "../components/avatars.ts";
import { combinedAnnouncement, createGhostGuide, ghostLine, ghostOutcomeForEvent } from "../components/ghost-guide.ts";
import { createCandle } from "../components/candle.ts";
import { createSettingsPanel } from "../components/settings-panel.ts";
import { createStage } from "../components/stage.ts";
import type { TimelineEntry } from "../components/stage.ts";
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
  const ending = h("div", { id: "night-ending", class: "stage__ending" });
  const next = h("button", { type: "button", class: "primary", id: "next-hour", text: t("night.next") });
  const skip = h("button", { type: "button", id: "skip-night", text: t("night.skip"), onclick: () => ctx.go("result") });
  // A fixed bar, so Next and skip stay in the same place on screen all night (Requirement 1.6).
  const controls = h("div", { class: "actions night-controls no-print" }, next, skip);
  const startGate = h("p", { class: "gate", role: "status" });
  const start = h("button", { type: "button", class: "primary", id: "start-night", text: t("night.start"), onclick: () => ctx.startNight() });
  const title = h("h2", { id: "night-title", text: t("night.heading") });
  const element = h("section", { class: "screen", "aria-labelledby": "night-title" });

  const reduced = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  const avatars = createAvatars();
  const guide = createGhostGuide();
  const candle = createCandle();
  const settings = createSettingsPanel({ store: ctx.store, update: (patch) => ctx.updateSettings(patch), idPrefix: "stage-settings", variant: "stage" });
  const stage = createStage({
    title,
    controls,
    onAdvance: () => advance(),
    hint: t("night.started"),
    avatars: avatars.element,
    guide: guide.element,
    candle: candle.element,
    settings: settings.element,
  });
  stage.element.append(ending);

  function timelineEntries(run: Run): TimelineEntry[] {
    return run.result.cardEvents.slice(0, run.revealed).map((outcome) => {
      const def = ctx.catalogs.events.find((e) => e.id === outcome.eventId) as EventDefinition;
      return { eventId: def.id, hour: outcome.hour, title: t(def.titleKey), passed: outcome.passed, zombified: outcome.meterAfter === 0 };
    });
  }

  function reveal(animate: boolean): void {
    const run = ctx.session.run;
    if (run === null) return;
    const outcome = run.result.cardEvents[run.revealed];
    if (outcome === undefined) return;
    const card = eventCard(ctx, outcome, run.revealed, decorate);
    run.revealed += 1;
    stage.focusRoom(ctx.catalogs.roomMap[outcome.eventId] as StageRoomId);
    stage.showCard(card);
    stage.setTimeline(timelineEntries(run));
    // The candle shows the meter after the card now shown, from the session's run (Requirement 5.1).
    candle.update(outcome.meterAfter, { silent: !animate });
    // The family reacts to this card (Requirements 3.4, 3.6, 3.7). The last card of a night that ends in dawn is a celebration.
    const lastCard = run.revealed >= run.result.cardEvents.length;
    const reaction = lastCard && run.result.outcome === "dawn" ? reactionForEnd(run.result) : reactionForEvent(outcome);
    avatars.update(run.baseline.household, reaction, { replay: animate });
    if (animate && !reduced()) requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove("card--enter")));
    else card.classList.remove("card--enter");
    if (animate) {
      // Focus goes to the new card's heading (Requirement 1.6).
      const heading = card.querySelector<HTMLElement>("h3");
      if (heading !== null) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
    }
    // Wick speaks a line for this outcome (Requirements 4.2, 4.3).
    const line = ghostLine(ghostOutcomeForEvent(outcome), outcome.storyVariantIndex, outcome.eventId);
    guide.speak(line);
    const def = ctx.catalogs.events.find((e) => e.id === outcome.eventId);
    // One message for the card and the bubble, so nothing is announced twice (Requirement 4.7).
    announce(
      combinedAnnouncement(
        t("night.announce", {
          hour: outcome.hour,
          title: def === undefined ? "" : t(def.titleKey),
          outcome: outcome.passed ? t("night.pass") : t("night.fail"),
          meter: outcome.meterAfter,
        }),
        line.text,
      ),
    );
    if (run.revealed >= run.result.cardEvents.length) finish();
  }

  /** Next, or Enter or Space on the card heading or the stage: one card per call. */
  function advance(): void {
    if (next.hidden) return;
    reveal(true);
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

  next.addEventListener("click", () => advance());

  function render(): void {
    const run = ctx.session.run;
    if (run === null) {
      const blocked = ctx.store.getState().household.survivors.length === 0 || ctx.store.getState().threat === null;
      start.disabled = blocked;
      startGate.textContent = blocked ? t("gate.survivorRequired") : "";
      element.replaceChildren(title, startGate, start);
      return;
    }
    ending.replaceChildren();
    next.hidden = false;
    skip.hidden = false;
    controls.hidden = false;
    element.replaceChildren(stage.element);
    // Rebuild the stage at the card the player had reached: the last revealed card, or the first.
    const shown = Math.max(run.revealed, 1);
    run.revealed = shown - 1;
    reveal(false);
  }

  render();
  return { element, update: () => undefined };
}
