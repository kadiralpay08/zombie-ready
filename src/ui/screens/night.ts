// Screen 4: the night, one card at a time (Requirement 4). Event_Cards and Decision_Cards come from
// the Current_Run, which is replaced after every Decision_Answer (game-feel Requirements 8.16 to 8.20).
import type { DecisionQuestion } from "../../data/loaders/decisions.loader.ts";
import type { EventDefinition } from "../../data/loaders/events.loader.ts";
import { t } from "../../i18n/index.ts";
import type { DecisionOutcome } from "../../sim/decisions.ts";
import { runSimulation } from "../../sim/engine.ts";
import type { DecisionSlotOutcome, EventOutcome } from "../../sim/engine.ts";
import { cardsOf } from "../../sim/night.ts";
import type { NightCard } from "../../sim/night.ts";
import { chooseDecisionQuestions, decisionSlotsFor, seededOptionOrder } from "../../sim/selection.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import type { Run, ScreenContext, Screen } from "../context.ts";
import { h } from "../dom.ts";
import { createAvatars, reactionForDecision, reactionForEnd, reactionForEvent } from "../components/avatars.ts";
import { combinedAnnouncement, createGhostGuide, ghostLine, ghostOutcomeForEvent } from "../components/ghost-guide.ts";
import { createCandle } from "../components/candle.ts";
import { createDecisionCard, outcomeText } from "../components/decision-card.ts";
import type { DecisionCardView, DecisionReveal } from "../components/decision-card.ts";
import { countdownsOff, createSettingsPanel } from "../components/settings-panel.ts";
import { createStage } from "../components/stage.ts";
import type { AnyTimelineEntry } from "../components/stage.ts";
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
  const skip = h("button", { type: "button", id: "skip-night", text: t("night.skip"), onclick: () => skipNight() });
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

  /** The Decision_Card on screen, while there is one. */
  let activeDecision: DecisionCardView | null = null;
  let planned: { readonly run: Run; readonly questions: ReadonlyMap<number, DecisionQuestion> } | null = null;

  /** Tonight's Decision_Question for each slot hour: seeded, no repeats (Requirement 7.2). */
  function questionFor(run: Run, hour: number): DecisionQuestion {
    if (planned === null || planned.run !== run) {
      const { decisions, decisionSchedule } = ctx.catalogs;
      const threat = run.baseline.threat;
      const slots = decisionSlotsFor(threat, decisionSchedule);
      const chosen = chooseDecisionQuestions(ctx.seed, threat, decisions, decisionSchedule);
      planned = { run, questions: new Map(slots.flatMap((slot, i) => (chosen[i] === undefined ? [] : [[slot, chosen[i]] as const]))) };
    }
    const question = planned.questions.get(hour);
    if (question === undefined) throw new Error(`No Decision_Question for the slot at hour ${hour}`);
    return question;
  }

  /** Every card shown so far, read from the Current_Run (Requirements 8.17 and 8.18). */
  function timelineEntries(run: Run): AnyTimelineEntry[] {
    return cardsOf(run.currentRun)
      .slice(0, run.revealed)
      .map((card): AnyTimelineEntry => {
        if (card.kind === "decision") {
          return { kind: "decision", hour: card.hour, title: t("decision.title"), state: run.decisionAnswers[card.hour] ?? "pending" };
        }
        const outcome = card.event;
        const def = ctx.catalogs.events.find((e) => e.id === outcome.eventId) as EventDefinition;
        return { eventId: def.id, hour: outcome.hour, title: t(def.titleKey), passed: outcome.passed, zombified: outcome.meterAfter === 0 };
      });
  }

  function focusHeading(card: HTMLElement): void {
    // Focus goes to the new card's heading (Requirement 1.6).
    const heading = card.querySelector<HTMLElement>("h3");
    if (heading === null) return;
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }

  function settle(card: HTMLElement, animate: boolean): void {
    if (animate && !reduced()) requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove("card--enter")));
    else card.classList.remove("card--enter");
  }

  /** Show the next card of the Current_Run, or finish when there is none. */
  function presentNext(animate: boolean): void {
    const run = ctx.session.run;
    if (run === null) return;
    activeDecision?.dispose();
    activeDecision = null;
    const card: NightCard | undefined = cardsOf(run.currentRun)[run.revealed];
    if (card === undefined) {
      finish();
      return;
    }
    run.revealed += 1;
    if (card.kind === "event") presentEvent(run, card.event, run.revealed - 1, animate);
    else presentDecision(run, card.decision, animate);
  }

  function presentEvent(run: Run, outcome: EventOutcome, index: number, animate: boolean): void {
    const card = eventCard(ctx, outcome, index, decorate);
    stage.focusRoom(ctx.catalogs.roomMap[outcome.eventId] as StageRoomId);
    stage.showCard(card);
    stage.setTimeline(timelineEntries(run));
    // The candle shows the meter after the card now shown, from the Current_Run (Requirement 5.1).
    candle.update(outcome.meterAfter, { silent: !animate });
    // The family reacts to this card (Requirements 3.4, 3.6, 3.7). The last card of a night that ends in dawn is a celebration.
    const lastCard = run.revealed >= cardsOf(run.currentRun).length;
    const reaction = lastCard && run.currentRun.outcome === "dawn" ? reactionForEnd(run.currentRun) : reactionForEvent(outcome);
    avatars.update(run.baseline.household, reaction, { replay: animate });
    settle(card, animate);
    if (animate) focusHeading(card);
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
    if (lastCard) finish();
  }

  /** Record one Decision_Answer and re-run the engine; the new run replaces the Current_Run (Requirement 8.16). */
  function recordAnswer(run: Run, hour: number, answer: DecisionOutcome): void {
    run.decisionAnswers = { ...run.decisionAnswers, [hour]: answer };
    run.currentRun = runSimulation(run.baseline, ctx.catalogs, ctx.seed, run.decisionAnswers);
    run.result = run.currentRun;
  }

  function presentDecision(run: Run, slot: DecisionSlotOutcome, animate: boolean): void {
    const question = questionFor(run, slot.hour);
    const options = seededOptionOrder(ctx.seed, question.id, question.options);
    const given = run.decisionAnswers[slot.hour];
    const household = run.baseline.household;
    const meterBefore = slot.meterAfter - slot.bonusApplied;
    const timed = given === undefined && !countdownsOff(ctx.store.getState().settings);

    const onAnswer = (answer: DecisionOutcome): { bonus: number; meterAfter: number } => {
      recordAnswer(run, slot.hour, answer);
      // The next card is looked up from the replaced run, so it already includes this answer.
      const updated = run.currentRun.decisionOutcomes.find((d) => d.hour === slot.hour) as DecisionSlotOutcome;
      return { bonus: updated.bonusApplied, meterAfter: updated.meterAfter };
    };
    const onRevealed = (r: DecisionReveal): void => {
      const last = run.revealed >= cardsOf(run.currentRun).length;
      stage.setTimeline(timelineEntries(run));
      candle.update(r.meterAfter);
      const reaction = last && run.currentRun.outcome === "dawn" ? reactionForEnd(run.currentRun) : reactionForDecision(r.answer);
      avatars.update(household, reaction, { replay: true });
      const line = ghostLine(r.answer, ctx.seed ?? 0, question.id);
      guide.speak(line);
      const correct = options.find((o) => o.id === question.correctOptionId);
      const values = {
        hour: slot.hour,
        outcome: outcomeText(r.answer, r.timedOut),
        action: correct === undefined ? "" : t(correct.textKey),
        n: r.bonus,
        meter: r.meterAfter,
      };
      announce(combinedAnnouncement(t(r.bonus > 0 ? "decision.announce.revealRestored" : "decision.announce.reveal", values), line.text));
      focusHeading(view.element);
      if (last) finish();
    };

    const view = createDecisionCard({
      question,
      hour: slot.hour,
      options,
      meter: meterBefore,
      timed,
      answered: given === undefined ? undefined : { answer: given, chosenId: null, bonus: slot.bonusApplied, meterAfter: slot.meterAfter, timedOut: false },
      onAnswer,
      onRevealed,
    });
    activeDecision = given === undefined ? view : null;
    stage.focusRoom(question.room);
    stage.showCard(view.element);
    stage.setTimeline(timelineEntries(run));
    candle.update(given === undefined ? meterBefore : slot.meterAfter, { silent: !animate });
    avatars.update(household, given === undefined ? "idle" : reactionForDecision(given), { replay: animate });
    settle(view.element, animate);
    if (animate) focusHeading(view.element);
    if (given === undefined) {
      // Announce the question; where a countdown runs, only its start is announced (Requirement 7.13).
      const choices = options.map((o, i) => `${i + 1}, ${t(o.textKey)}`).join("; ");
      const prompt = t("decision.announce.prompt", { hour: slot.hour, prompt: t(question.promptKey), options: choices });
      announce(timed ? `${prompt} ${t("decision.announce.timer")}` : prompt);
    } else if (run.revealed >= cardsOf(run.currentRun).length) {
      finish();
    }
  }

  /** Next, or Enter or Space on the card heading or the stage: one step per call. */
  function advance(): void {
    if (next.hidden) return;
    // Next on a card that waits for an answer records "no answer" and reveals it (Requirement 7.9).
    if (activeDecision?.isPending() === true) {
      activeDecision.answer("unanswered", false);
      return;
    }
    presentNext(true);
  }

  /** Skipping records every remaining slot as unanswered and re-runs once (Requirement 7.16). */
  function skipNight(): void {
    const run = ctx.session.run;
    if (run !== null) {
      activeDecision?.dispose();
      const open = decisionSlotsFor(run.baseline.threat, ctx.catalogs.decisionSchedule).filter((hour) => run.decisionAnswers[hour] === undefined);
      if (open.length > 0) {
        const answers: Record<number, DecisionOutcome> = { ...run.decisionAnswers };
        for (const hour of open) answers[hour] = "unanswered";
        run.decisionAnswers = answers;
        run.currentRun = runSimulation(run.baseline, ctx.catalogs, ctx.seed, answers);
        run.result = run.currentRun;
      }
    }
    ctx.go("result");
  }

  function finish(): void {
    const run = ctx.session.run;
    if (run === null) return;
    // The Current_Run is the Final_Run now: the Result screen reads it (Requirement 8.21).
    run.result = run.currentRun;
    next.hidden = true;
    skip.hidden = true;
    controls.hidden = true;
    const zombified = run.currentRun.outcome === "zombified";
    const line = zombified ? t("night.zombified", { hour: run.currentRun.hoursSurvived }) : t("result.dawn");
    ending.replaceChildren(
      h("p", { class: "outcome-line", id: "night-outcome", text: line }),
      h("button", { type: "button", class: "primary", id: "see-result", text: t("night.seeResult"), onclick: () => ctx.go("result") }),
    );
    if (zombified) setTimeout(() => announce(line), 400);
  }

  next.addEventListener("click", () => advance());

  function render(): void {
    const run = ctx.session.run;
    activeDecision?.dispose();
    activeDecision = null;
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
    presentNext(false);
  }

  render();
  return {
    element,
    // Turning the Timer_Setting on removes a running countdown (Requirement 7.11).
    update: () => {
      if (activeDecision !== null && countdownsOff(ctx.store.getState().settings)) activeDecision.stopTimer();
    },
  };
}
