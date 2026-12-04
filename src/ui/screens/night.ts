// Screen 4: the night, one card at a time (Requirement 4). Event_Cards and Decision_Cards come from
// the Current_Run, which is replaced after every Decision_Answer (game-feel Requirements 8.16 to 8.20).
import type { DecisionQuestion } from "../../data/loaders/decisions.loader.ts";
import type { EventDefinition } from "../../data/loaders/events.loader.ts";
import { t } from "../../i18n/index.ts";
import type { DecisionOutcome } from "../../sim/decisions.ts";
import { runSimulation } from "../../sim/engine.ts";
import type { DecisionSlotOutcome, EventOutcome } from "../../sim/engine.ts";
import { foundKit, hasEnoughFlashlights, kitSpotFor } from "../../sim/flashlight.ts";
import { cardsOf } from "../../sim/night.ts";
import type { NightCard } from "../../sim/night.ts";
import { chooseDecisionQuestions, decisionSlotsFor, seededOptionOrder } from "../../sim/selection.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import type { Run, ScreenContext, Screen } from "../context.ts";
import { fromMarkup, h } from "../dom.ts";
import { verdict } from "../../sim/verdict.ts";
import { failIcon, passIcon } from "../svg/art.ts";
import { createAvatars, reactionForDecision, reactionForEnd, reactionForEvent } from "../components/avatars.ts";
import { combinedAnnouncement, createGhostGuide, ghostLine, ghostOutcomeForEvent } from "../components/ghost-guide.ts";
import type { GhostOutcome } from "../components/ghost-guide.ts";
import { createCandle } from "../components/candle.ts";
import { createDecisionCard, outcomeText } from "../components/decision-card.ts";
import { createFlashlightMoment, endMessage } from "../components/flashlight.ts";
import type { FlashlightView } from "../components/flashlight.ts";
import type { DecisionCardView, DecisionReveal } from "../components/decision-card.ts";
import { createGoBagGame, createGoBagReport, endAnnouncement } from "../components/go-bag.ts";
import type { GoBagView } from "../components/go-bag.ts";
import { goBagLayout, goBagRecord } from "../../sim/go-bag.ts";
import type { GoBagOutcome } from "../../sim/go-bag.ts";
import { itemApplies } from "../../model/applicability.ts";
import { countdownsOff, createSettingsPanel } from "../components/settings-panel.ts";
import { currentHouseView } from "../components/house-view.ts";
import { effectFor } from "../components/sound-plan.ts";
import type { SoundMoment } from "../components/sound-plan.ts";
import { sound } from "../components/sound.ts";
import { HEARTBEAT_VOICES, createDamageFx, isHeartbeatMeter } from "../components/feel.ts";
import { withHouseView, mountReadyScene } from "../components/night-scene.ts";
import { createStage } from "../components/stage.ts";
import type { AnyTimelineEntry } from "../components/stage.ts";
import { sourceLinks } from "../components/sources.ts";
import { fillStory, labelOf, petLabel, storyName } from "../format.ts";
import { announce } from "../live-region.ts";
import { showHourBanner, showStormIntro } from "../components/night-banners.ts";
import type { StormIntro } from "../components/night-banners.ts";

/** The event whose hour is the Flashlight_Moment (events.json). */
const LIGHTS_OUT_ID = "lights-out";
/** The event after which the Go_Bag_Game plays (events.json). */
const EVACUATION_ID = "evacuation-order";

/** The one Verdict_Stamp of an Event_Card: PASS, FAIL or ZOMBIFIED with an icon, in the page at once (Requirement 4). */
function verdictStamp(outcome: EventOutcome): HTMLElement {
  const v = verdict(outcome);
  const icon = h("span", { class: "verdict__icon", "aria-hidden": "true" });
  icon.append(fromMarkup(v === "pass" ? passIcon() : failIcon()));
  return h(
    "span",
    { class: `stamp verdict outcome stamp--thunk ${v === "pass" ? "stamp--pass" : "stamp--fail"}`, "data-testid": "card-verdict", "data-verdict": v },
    icon,
    h("span", { class: "verdict__text", text: t(`card.verdict.${v}`) }),
  );
}

/** Hours whose event is a hazard hitting the home: they pop in with a warning badge (the badge has text and an icon, never color alone). */
const HAZARD_EVENT_IDS: ReadonlySet<string> = new Set(["lights-out", "the-taps-run-dry", "hiss-in-the-kitchen", "bad-air", "the-generator-in-the-garage"]);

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
      HAZARD_EVENT_IDS.has(def.id) ? h("span", { class: "card__hazard", "data-testid": "card-hazard" }, h("span", { "aria-hidden": "true", text: "! " }), t("night.hazard")) : null,
      h("h3", { id: titleId, text: t(def.titleKey) }),
    ),
    h("p", { class: "story", text: fillStory(t(storyKey), storyName(household, index)) }),
    h(
      "p",
      { class: "card__numbers" },
      verdictStamp(outcome),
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
  const readyHazard = h("p", { class: "night-ready__hazard", id: "night-ready-hazard" });
  const readyChips = h("ul", { class: "night-ready__chips", "aria-label": t("ready.household") });
  const readyScene = mountReadyScene(ctx);
  // The game "ready" screen: a popup over the 3D house with the hazard, the household and one big Start button.
  const readyPanel = h(
    "div",
    { class: "hud-popup night-ready", "data-testid": "night-ready" },
    title,
    readyHazard,
    h("p", { class: "night-ready__line", text: t("ready.line") }),
    readyChips,
    startGate,
    start,
  );
  const element = h("section", { class: "screen night-ready-screen", "aria-labelledby": "night-title" });

  const reduced = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  const avatars = createAvatars();
  const guide = createGhostGuide();
  const damageFx = createDamageFx();
  const candle = createCandle(undefined, () => damageFx.pulse());
  const settings = createSettingsPanel({ store: ctx.store, update: (patch) => ctx.updateSettings(patch), idPrefix: "stage-settings", variant: "stage", houseView: currentHouseView });
  // The scene behind the cards is the HouseView's Scene_Panel (House_3D, or Simple while it loads or when it is off).
  const stage = withHouseView(
    createStage({
      title,
      controls,
      onAdvance: () => advance(),
      hint: t("night.started"),
      avatars: avatars.element,
      guide: guide.element,
      candle: candle.element,
      settings: settings.element,
    }),
    { ctx },
  );
  // The red edge pulse when the meter drops: decorative, over the scene, under the cards.
  stage.element.append(damageFx.element);
  // The ending sits inside the popup (the Card_Panel), under the last card, so it never covers the app bar.
  (stage.element.querySelector(".stage__card") ?? stage.element).append(ending);

  /** The room on screen, to play the creak only when the Night_Stage moves to a new one (Requirement 14.4). */
  let lastRoom: StageRoomId | null = null;
  function focusRoom(room: StageRoomId): void {
    if (lastRoom !== null && room !== lastRoom) sound.play("creak");
    lastRoom = room;
    stage.focusRoom(room);
  }
  /** Play the effect for a moment, if it has one. Nothing plays while sound is off. */
  function cue(moment: SoundMoment): void {
    const effect = effectFor(moment);
    if (effect !== null) sound.play(effect);
  }

  /** The storm intro, while it shows. The first card waits (unseen) behind it. */
  let intro: StormIntro | null = null;
  /** The hour of the last hour banner, so one hour is announced once. */
  let bannerHour: number | null = null;
  function hourBanner(hour: number, animate: boolean): void {
    if (!animate || intro !== null || hour === bannerHour) return;
    bannerHour = hour;
    showHourBanner(hour);
  }
  /** While the meter stays low (under 25, above 0), a soft heartbeat plays on each hour. */
  function heartbeat(meter: number, animate: boolean): void {
    if (animate && isHeartbeatMeter(meter)) sound.playVoices(HEARTBEAT_VOICES);
  }
  function startIntro(threat: string): void {
    intro?.finish();
    stage.element.classList.add("night-stage--intro");
    currentHouseView()?.setView("hero");
    intro = showStormIntro(t(`threat.${threat}.label`), () => {
      intro = null;
      stage.element.classList.remove("night-stage--intro");
      currentHouseView()?.setView("room");
    });
  }

  /** The Decision_Card on screen, while there is one. */
  let activeDecision: DecisionCardView | null = null;
  /** The Flashlight_Moment on screen, while there is one. */
  let activeMoment: FlashlightView | null = null;
  /** The Go_Bag_Game on screen, while there is one. */
  let activeGame: GoBagView | null = null;
  /** True while the Go_Bag_Report is on screen: Next then goes on to the next card. */
  let reportShown = false;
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

  /** Wick speaks a line for the card now shown: chosen by the Seed and the card id, before the card is announced (Requirement 6). */
  function wickSays(outcome: GhostOutcome, cardId: string) {
    const line = ghostLine(outcome, ctx.seed ?? 0, cardId);
    guide.speak(line);
    return line;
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
  function presentNext(animate: boolean, skipGame = false): void {
    const run = ctx.session.run;
    if (run === null) return;
    activeDecision?.dispose();
    activeDecision = null;
    disposeMoment();
    disposeGame();
    reportShown = false;
    const card: NightCard | undefined = cardsOf(run.currentRun)[run.revealed];
    currentHouseView()?.walkHost()?.nightCard?.(card ?? null, card?.kind === "decision" ? questionFor(run, card.hour).id : undefined);
    if (card === undefined) {
      finish();
      return;
    }
    // Advancing from "Evacuation order" starts the Go_Bag_Game before the next card (Requirement 10.1).
    const previous = run.revealed > 0 ? cardsOf(run.currentRun)[run.revealed - 1] : undefined;
    if (animate && !skipGame && previous?.kind === "event" && previous.event.eventId === EVACUATION_ID && ctx.catalogs.goBag.items.length > 0) {
      presentGame(run, previous.event);
      return;
    }
    run.revealed += 1;
    if (card.kind === "event") presentEvent(run, card.event, run.revealed - 1, animate);
    else presentDecision(run, card.decision, animate);
  }

  function disposeGame(): void {
    activeGame?.dispose();
    activeGame = null;
    stage.element.classList.remove("night-stage--gobag");
  }

  /** The game plays in the room of the Evacuation order card. It changes nothing in the run (Requirement 10.10). */
  function presentGame(run: Run, evacuation: EventOutcome): void {
    const still = reduced() || countdownsOff(ctx.store.getState().settings);
    const game = createGoBagGame({
      placements: goBagLayout(ctx.seed, ctx.catalogs.goBag),
      timed: !still,
      onDone: (outcome) => {
        if (activeGame !== game) return;
        activeGame = null;
        stage.element.classList.remove("night-stage--gobag");
        // Session only, for the Full_Go_Bag badge (Requirement 10.4 of the spec's record).
        run.minigames = { ...run.minigames, goBag: goBagRecord(outcome) };
        run.goBagReport = outcome;
        announce(endAnnouncement(outcome));
        showReport(run, outcome, evacuation, true);
      },
    });
    activeGame = game;
    focusRoom(ctx.catalogs.roomMap[evacuation.eventId] as StageRoomId);
    stage.element.classList.add("night-stage--gobag");
    stage.showCard(game.element);
    stage.setTimeline(timelineEntries(run));
    game.heading.setAttribute("tabindex", "-1");
    game.heading.focus({ preventScroll: true });
    announce(combinedAnnouncement(game.startMessage, wickSays("gobag", "go-bag-game").text));
  }

  function showReport(run: Run, outcome: GoBagOutcome, evacuation: EventOutcome, focus: boolean): void {
    const household = run.baseline.household;
    const report = createGoBagReport({
      outcome,
      items: ctx.catalogs.goBag.items,
      linkable: (itemId) => ctx.catalogs.items.some((i) => i.id === itemId && (i.group === "supply" || i.group === "plan") && itemApplies(i.id, household)),
      onOpenSupplies: (itemId) => ctx.openSupplies(itemId),
    });
    reportShown = true;
    focusRoom(ctx.catalogs.roomMap[evacuation.eventId] as StageRoomId);
    stage.element.classList.add("night-stage--gobag");
    stage.showCard(report.element);
    stage.setTimeline(timelineEntries(run));
    candle.update(evacuation.meterAfter, { silent: true });
    report.heading.setAttribute("tabindex", "-1");
    if (focus) report.heading.focus({ preventScroll: true });
    // Wick speaks a line for the report. On a return from Supplies it is read again with the card (Requirement 6.7).
    wickSays("gobagReport", "go-bag-report");
  }

  /** End the Flashlight_Moment on screen, if any, without a result. */
  function disposeMoment(): void {
    activeMoment?.dispose();
    activeMoment = null;
  }

  /**
   * At "Lights out" the family needs a flashlight each. With enough, a Flashlight_Moment plays before the card
   * (Requirement 9.1). With too few the scene stays nearly black while the card shows (Requirement 9.6).
   * Nothing here changes the run: the card below is the same either way (Requirement 9.9).
   */
  function presentEvent(run: Run, outcome: EventOutcome, index: number, animate: boolean): void {
    const lightsOut = outcome.eventId === LIGHTS_OUT_ID;
    const enough = hasEnoughFlashlights(run.baseline.inventory.flashlights, run.baseline.household.survivors.length);
    stage.element.classList.toggle("night-stage--dark", lightsOut && !enough);
    if (!(lightsOut && enough && animate)) {
      showEvent(run, outcome, index, animate, "");
      return;
    }
    const staticVersion = reduced();
    const moment = createFlashlightMoment({
      spot: kitSpotFor(ctx.seed),
      staticVersion,
      timed: !countdownsOff(ctx.store.getState().settings),
      onDone: (end) => {
        if (activeMoment !== moment) return;
        activeMoment = null;
        stage.element.classList.remove("night-stage--dark", "night-stage--beam", "night-stage--moment");
        // Only a played moment leaves a result; the still version records none (Requirement 9.5).
        if (!staticVersion) run.minigames = { ...run.minigames, flashlightFound: foundKit(end) };
        showEvent(run, outcome, index, true, endMessage(end));
      },
    });
    activeMoment = moment;
    focusRoom(ctx.catalogs.roomMap[outcome.eventId] as StageRoomId);
    stage.element.classList.add("night-stage--dark", "night-stage--moment");
    stage.element.classList.toggle("night-stage--beam", !staticVersion);
    stage.showCard(moment.element);
    stage.setTimeline(timelineEntries(run).slice(0, -1));
    moment.heading.setAttribute("tabindex", "-1");
    moment.heading.focus({ preventScroll: true });
    announce(combinedAnnouncement(moment.startMessage, wickSays("flashlight", "flashlight-moment").text));
  }

  function showEvent(run: Run, outcome: EventOutcome, index: number, animate: boolean, prefix: string): void {
    const card = eventCard(ctx, outcome, index, decorate);
    hourBanner(outcome.hour, animate);
    focusRoom(ctx.catalogs.roomMap[outcome.eventId] as StageRoomId);
    stage.showCard(card);
    stage.setTimeline(timelineEntries(run));
    // The candle shows the meter after the card now shown, from the Current_Run (Requirement 5.1).
    candle.update(outcome.meterAfter, { silent: !animate });
    heartbeat(outcome.meterAfter, animate);
    // The family reacts to this card (Requirements 3.4, 3.6, 3.7). The last card of a night that ends in dawn is a celebration.
    const lastCard = run.revealed >= cardsOf(run.currentRun).length;
    const reaction = lastCard && run.currentRun.outcome === "dawn" ? reactionForEnd(run.currentRun) : reactionForEvent(outcome);
    avatars.update(run.baseline.household, reaction, { replay: animate });
    // Giggle on a pass, candle puff at meter 0, dawn chime at Dawn. Each has text on the card too (Requirement 14.7).
    if (animate) cue({ kind: "event", passed: outcome.passed, meterAfter: outcome.meterAfter, dawn: lastCard && run.currentRun.outcome === "dawn" });
    settle(card, animate);
    if (animate) focusHeading(card);
    // Wick speaks a line for this outcome (Requirements 4.2, 4.3).
    const line = ghostLine(ghostOutcomeForEvent(outcome), outcome.storyVariantIndex, outcome.eventId);
    guide.speak(line);
    const def = ctx.catalogs.events.find((e) => e.id === outcome.eventId);
    // One message for the card and the bubble, so nothing is announced twice (Requirement 4.7).
    announce(
      combinedAnnouncement(
        `${prefix === "" ? "" : `${prefix} `}${t("night.announce", {
          hour: outcome.hour,
          title: def === undefined ? "" : t(def.titleKey),
          outcome: outcome.passed ? t("night.pass") : t("night.fail"),
          meter: outcome.meterAfter,
        })}`,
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
    stage.element.classList.remove("night-stage--dark", "night-stage--beam", "night-stage--moment");
    hourBanner(slot.hour, animate);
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
      cue({ kind: "decision", correct: r.answer === "correct", meterAfter: r.meterAfter, dawn: last && run.currentRun.outcome === "dawn" });
      const line = wickSays(r.answer, `decision-${slot.hour}`);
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
    focusRoom(question.room);
    stage.showCard(view.element);
    stage.setTimeline(timelineEntries(run));
    candle.update(given === undefined ? meterBefore : slot.meterAfter, { silent: !animate });
    heartbeat(given === undefined ? meterBefore : slot.meterAfter, animate);
    avatars.update(household, given === undefined ? "idle" : reactionForDecision(given), { replay: animate });
    settle(view.element, animate);
    if (animate) focusHeading(view.element);
    if (given === undefined) {
      // A question line, with no advice, so no line for a past outcome stays over the question (Requirement 6.3).
      const asking = wickSays("question", `decision-${slot.hour}`);
      // Announce the question; where a countdown runs, only its start is announced (Requirement 7.13).
      const choices = options.map((o, i) => `${i + 1}, ${t(o.textKey)}`).join("; ");
      const prompt = t("decision.announce.prompt", { hour: slot.hour, prompt: t(question.promptKey), options: choices });
      const spoken = timed ? `${prompt} ${t("decision.announce.timer")}` : prompt;
      announce(combinedAnnouncement(spoken, asking.text));
    } else {
      wickSays(given, `decision-${slot.hour}`);
      if (run.revealed >= cardsOf(run.currentRun).length) finish();
    }
  }

  /** Next, or Enter or Space on the card heading or the stage: one step per call. */
  function advance(): void {
    if (next.hidden) return;
    // Next during the Go_Bag_Game skips it; Next on the report goes on to the next card.
    if (activeGame !== null) {
      activeGame.finish("skipped");
      return;
    }
    if (reportShown) {
      const run = ctx.session.run;
      if (run !== null) run.goBagReport = null;
      presentNext(true, true);
      return;
    }
    // Next during the Flashlight_Moment ends it, like its skip control.
    if (activeMoment !== null) {
      activeMoment.finish();
      return;
    }
    // Next on a card that waits for an answer records "no answer" and reveals it (Requirement 7.9).
    if (activeDecision?.isPending() === true) {
      activeDecision.answer("unanswered", false);
      return;
    }
    presentNext(true);
  }

  /** Skipping records every remaining slot as unanswered and re-runs once (Requirement 7.16). */
  function skipNight(): void {
    disposeMoment();
    disposeGame();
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
    disposeMoment();
    disposeGame();
    if (run === null) {
      const state = ctx.store.getState();
      const blocked = state.household.survivors.length === 0 || state.threat === null;
      start.disabled = blocked;
      startGate.textContent = blocked ? t("gate.survivorRequired") : "";
      readyHazard.textContent = state.threat === null ? t("ready.noThreat") : t("ready.hazard", { threat: t(`threat.${state.threat}.label`) });
      readyChips.replaceChildren(
        ...state.household.survivors.map((s) => h("li", { class: "night-ready__chip" }, labelOf(state.household, s))),
        ...state.household.pets.map((p) => h("li", { class: "night-ready__chip night-ready__chip--pet" }, petLabel(state.household, p))),
      );
      readyScene.update();
      element.replaceChildren(readyScene.element, readyPanel);
      return;
    }
    ending.replaceChildren();
    next.hidden = false;
    skip.hidden = false;
    controls.hidden = false;
    // The shared house panel leaves the ready screen for the stage's scene place.
    const sceneHost = stage.element.querySelector<HTMLElement>(".stage__scenepanel");
    const houseScene = currentHouseView()?.scenePanel;
    if (sceneHost !== null && houseScene !== undefined && houseScene.parentElement !== sceneHost) sceneHost.prepend(houseScene);
    element.replaceChildren(stage.element);
    // A night that has just begun opens with thunder; coming back from Supplies does not.
    if (run.revealed === 0) cue({ kind: "nightStart" });
    // Back from Supplies with a report waiting: show it again at the same place (Requirement 10.14).
    const waiting = run.goBagReport ?? null;
    const evacuation = cardsOf(run.currentRun)[run.revealed - 1];
    if (waiting !== null && evacuation?.kind === "event") {
      showReport(run, waiting, evacuation.event, true);
      return;
    }
    // Rebuild the stage at the card the player had reached: the last revealed card, or the first.
    const shown = Math.max(run.revealed, 1);
    const opening = run.revealed === 0;
    run.revealed = shown - 1;
    presentNext(false);
    if (opening) {
      bannerHour = 0;
      startIntro(run.baseline.threat);
    }
  }

  render();
  return {
    element,
    // Turning the Timer_Setting on removes a running countdown (Requirement 7.11).
    update: () => {
      if (activeDecision !== null && countdownsOff(ctx.store.getState().settings)) activeDecision.stopTimer();
      if (activeMoment !== null && countdownsOff(ctx.store.getState().settings)) activeMoment.stopTimer();
      if (activeGame !== null && countdownsOff(ctx.store.getState().settings)) activeGame.stopTimer();
    },
  };
}
