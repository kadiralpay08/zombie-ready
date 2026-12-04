// Decision_Card: one quick question with three options, a 10-second countdown and a reveal
// (Requirement 7). DOM only. The night screen records the answer and re-runs the engine; this
// module draws the card, runs the countdown and reports the answer.
import type { DecisionOption, DecisionQuestion } from "../../data/loaders/decisions.loader.ts";
import { t } from "../../i18n/index.ts";
import type { DecisionOutcome } from "../../sim/decisions.ts";
import { fromMarkup, h } from "../dom.ts";
import { failIcon, passIcon, questionIcon } from "../svg/art.ts";
import { sourceLinks } from "./sources.ts";
import { TICK_VOICES, flyBadge, isTension } from "./feel.ts";
import { sound } from "./sound.ts";

/** Requirement 7.3: the countdown lasts 10 seconds. */
export const COUNTDOWN_MS = 10_000;
/** The longest single step a tick may take off the clock, so a frozen timer cannot drain it at once. */
export const MAX_STEP_MS = 500;
const TICK_MS = 100;

/**
 * Time left after one tick. While the document is hidden the clock does not move (Requirement 7.14).
 * Pure.
 */
export function countdownStep(remainingMs: number, deltaMs: number, hidden: boolean): number {
  if (hidden) return remainingMs;
  const step = Math.min(Math.max(0, deltaMs), MAX_STEP_MS);
  return Math.max(0, remainingMs - step);
}

/** Whole seconds to show: 10 at the start, 1 until the last moment, then 0. */
export function secondsLeft(remainingMs: number): number {
  return Math.max(0, Math.ceil(remainingMs / 1000));
}

/** Requirement 7.10: keys 1, 2 and 3 choose the option with that number. Returns an index or null. */
export function optionIndexForKey(key: string, count: number): number | null {
  if (!/^[1-9]$/.test(key)) return null;
  const index = Number(key) - 1;
  return index < count ? index : null;
}

export interface DecisionReveal {
  readonly answer: DecisionOutcome;
  /** The option the user chose, or null for a timeout, Next or a rebuilt card. */
  readonly chosenId: string | null;
  /** Meter points restored (Requirement 7.5). */
  readonly bonus: number;
  readonly meterAfter: number;
  /** The countdown ran out (Requirement 7.8). */
  readonly timedOut: boolean;
}

/** What the screen gives back once it has recorded an answer and re-run the engine. */
export interface DecisionRecorded {
  readonly bonus: number;
  readonly meterAfter: number;
}

export interface DecisionCardInput {
  readonly question: DecisionQuestion;
  readonly hour: number;
  /** The options in the seeded order for tonight (Requirement 7.2). */
  readonly options: readonly DecisionOption[];
  /** Survival_Meter before the question. */
  readonly meter: number;
  /** Run a countdown (false when countdowns are off, Requirements 7.11 and 7.12). */
  readonly timed: boolean;
  /** A card rebuilt after the answer was already given: show the reveal at once. */
  readonly answered?: DecisionReveal;
  /** Record the answer, re-run the engine, and report the bonus and the new meter. */
  readonly onAnswer: (answer: DecisionOutcome, chosenId: string | null, timedOut: boolean) => DecisionRecorded;
  /** Called after the reveal is drawn. */
  readonly onRevealed: (reveal: DecisionReveal) => void;
}

export interface DecisionCardView {
  readonly element: HTMLLIElement;
  isPending(): boolean;
  /** Answer by option index (keys 1 to 3). Ignored once answered. */
  choose(index: number): void;
  /** Answer without a choice: Next on a pending card, or the countdown ending. */
  answer(answer: DecisionOutcome, timedOut: boolean): void;
  /** Stop the countdown and show that no countdown runs (Timer_Setting turned on). */
  stopTimer(): void;
  /** Stop every timer and listener. */
  dispose(): void;
}

const icon = (markup: string, cls: string): HTMLSpanElement => h("span", { class: cls, "aria-hidden": "true" }, fromMarkup(markup));

export function outcomeText(answer: DecisionOutcome, timedOut = false): string {
  if (answer === "unanswered" && timedOut) return t("decision.outcome.timeUp");
  return t(`decision.outcome.${answer}`);
}

export function outcomeIcon(answer: DecisionOutcome | "pending"): string {
  if (answer === "correct") return passIcon();
  if (answer === "wrong") return failIcon();
  return questionIcon();
}

export function createDecisionCard(input: DecisionCardInput): DecisionCardView {
  const { question, hour, options } = input;
  const titleId = `card-decision-${hour}-title`;
  const correct = options.find((o) => o.id === question.correctOptionId) as DecisionOption;
  let pending = input.answered === undefined;
  let remaining = COUNTDOWN_MS;
  let lastTick = 0;
  let tensionSecond = -1;
  let timer: ReturnType<typeof setInterval> | undefined;

  const status = h("span", { class: "decision__status", "data-testid": "decision-outcome" });
  const setStatus = (answer: DecisionOutcome | "pending", text: string): void => {
    status.replaceChildren(icon(outcomeIcon(answer), "decision__status-icon"), text);
  };
  setStatus("pending", t("decision.pending"));

  // Countdown: a ring and a text, both for sighted users. The static sentence is for screen readers;
  // the ticking numbers are hidden from them so nothing is read out every second (Requirement 7.13).
  const ring = fromMarkup(
    `<svg class="decision__ring" viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle class="decision__ring-track" cx="22" cy="22" r="18" pathLength="1"/><circle class="decision__ring-fill" cx="22" cy="22" r="18" pathLength="1"/></svg>`,
  );
  const ringEl = ring.firstElementChild as SVGElement;
  const countText = h("span", { class: "decision__count", "data-testid": "countdown-text", "aria-hidden": "true" });
  const timerBox = h(
    "div",
    { class: "decision__timer", "data-testid": "countdown" },
    ringEl,
    countText,
    h("span", { class: "visually-hidden", text: t("decision.countdown.static") }),
  );
  const noTimer = h("p", { class: "decision__no-timer hint", "data-testid": "no-countdown", text: t("decision.countdown.none") });

  const optionButtons = options.map((option, i) =>
    h(
      "button",
      {
        type: "button",
        class: "decision__option",
        "data-testid": "decision-option",
        "data-option": option.id,
        "aria-keyshortcuts": String(i + 1),
        onclick: () => choose(i),
      },
      h("span", { class: "decision__key", text: t("decision.option.key", { n: i + 1 }) }),
      h("span", { class: "decision__option-text", text: t(option.textKey) }),
      h("span", { class: "decision__mark" }),
    ),
  );
  const optionList = h(
    "div",
    { class: "decision__options", role: "group", "aria-label": t("decision.options.label") },
    ...optionButtons,
  );

  const meterText = document.createTextNode(t("night.meter", { meter: input.meter }));
  const numbers = h("p", { class: "card__numbers" }, meterText);
  const revealBox = h("div", { class: "decision__reveal", "data-testid": "decision-reveal", hidden: true });

  const card = h(
    "li",
    { class: "card card--decision card--enter", "aria-labelledby": titleId, "data-decision": String(hour), "data-state": "pending" },
    h(
      "div",
      { class: "card__head" },
      h("span", { class: "card__hour", text: t("night.hour", { hour }) }),
      h("h3", { id: titleId, text: t("decision.title") }),
      status,
    ),
    h("p", { class: "story decision__prompt", text: t(question.promptKey) }),
    h(
      "div",
      { class: "decision__meta" },
      h("p", { class: "decision__room hint", text: t("stage.room", { room: t(`stage.room.${question.room}`) }) }),
      timerBox,
      noTimer,
    ),
    optionList,
    numbers,
    revealBox,
  );

  function drawTimer(): void {
    countText.textContent = t("decision.countdown.text", { n: secondsLeft(remaining) });
    ringEl.style.setProperty("--countdown-progress", String(remaining / COUNTDOWN_MS));
  }

  function showTimer(on: boolean): void {
    timerBox.hidden = !on;
    noTimer.hidden = on || !pending;
    card.dataset.timed = on ? "true" : "false";
  }

  function stopClock(): void {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    document.removeEventListener("visibilitychange", onVisibility);
  }

  function dispose(): void {
    stopClock();
    document.removeEventListener("keydown", onKey);
  }

  function onVisibility(): void {
    // Restart the step clock, so the time spent hidden never counts.
    lastTick = performance.now();
  }

  function tick(): void {
    if (!card.isConnected) {
      dispose();
      return;
    }
    const now = performance.now();
    remaining = countdownStep(remaining, now - lastTick, document.visibilityState === "hidden");
    lastTick = now;
    drawTimer();
    // The last 3 seconds: the timer turns red and ticks softly once per second.
    const left = secondsLeft(remaining);
    if (isTension(left) && left !== tensionSecond) {
      tensionSecond = left;
      timerBox.classList.add("decision__timer--tense");
      sound.playVoices(TICK_VOICES);
    }
    if (remaining <= 0) answer("unanswered", true);
  }

  function onKey(event: KeyboardEvent): void {
    if (!card.isConnected) {
      dispose();
      return;
    }
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && target.matches("input, textarea, select")) return;
    const index = optionIndexForKey(event.key, options.length);
    if (index === null) return;
    event.preventDefault();
    choose(index);
  }

  function reveal(r: DecisionReveal, notify = true): void {
    pending = false;
    dispose();
    card.dataset.state = r.answer;
    card.classList.toggle("card--fail", r.answer === "wrong");
    setStatus(r.answer, outcomeText(r.answer, r.timedOut));
    timerBox.hidden = true;
    noTimer.hidden = true;
    meterText.textContent = t("night.meter", { meter: r.meterAfter });
    for (const button of optionButtons) {
      button.disabled = true;
      const id = button.dataset.option;
      const mark = button.querySelector<HTMLElement>(".decision__mark") as HTMLElement;
      if (id === question.correctOptionId) {
        button.classList.add("decision__option--correct");
        mark.replaceChildren(icon(passIcon(), "decision__mark-icon"), t("decision.mark.correct"));
      } else if (id === r.chosenId) {
        button.classList.add("decision__option--wrong");
        mark.replaceChildren(icon(failIcon(), "decision__mark-icon"), t("decision.mark.yourPick"));
      }
    }
    revealBox.hidden = false;
    revealBox.replaceChildren(
      h("p", { class: "decision__result", "data-testid": "decision-result" }, icon(outcomeIcon(r.answer), "decision__status-icon"), outcomeText(r.answer, r.timedOut)),
      r.answer === "correct" && r.bonus > 0
        ? h("p", { class: "decision__restored", "data-testid": "decision-restored", text: t("decision.restored", { n: r.bonus }) })
        : h("p", { class: "decision__restored hint", text: t("decision.notRestored") }),
      h("p", { class: "decision__action" }, h("strong", { text: `${t("decision.correctAction")} ` }), t(correct.textKey)),
      h("p", { class: "real-life" }, h("strong", { text: t("decision.why") }), ` ${t(question.explanationKey)} `, sourceLinks(question.sourceUrls)),
    );
    timerBox.classList.remove("decision__timer--tense");
    if (notify) {
      // A fast right answer: the courage it restored flies up to the candle.
      const restored = revealBox.querySelector("[data-testid=decision-restored]");
      const candle = document.querySelector("[data-testid=courage-candle]");
      if (restored !== null && candle !== null) flyBadge(t("decision.badge", { n: r.bonus }), restored, candle);
      input.onRevealed(r);
    }
  }

  function record(answer: DecisionOutcome, chosenId: string | null, timedOut: boolean): void {
    if (!pending) return;
    pending = false;
    dispose();
    const recorded = input.onAnswer(answer, chosenId, timedOut);
    reveal({ answer, chosenId, bonus: recorded.bonus, meterAfter: recorded.meterAfter, timedOut });
  }

  function choose(index: number): void {
    const option = options[index];
    if (!pending || option === undefined) return;
    record(option.id === question.correctOptionId ? "correct" : "wrong", option.id, false);
  }

  function answer(outcome: DecisionOutcome, timedOut: boolean): void {
    record(outcome, null, timedOut);
  }

  if (input.answered !== undefined) {
    // Rebuilt after the answer: show the reveal without a countdown and without calling back.
    reveal(input.answered, false);
  } else if (input.timed) {
    showTimer(true);
    drawTimer();
    lastTick = performance.now();
    timer = setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("keydown", onKey);
  } else {
    showTimer(false);
    document.addEventListener("keydown", onKey);
  }

  return {
    element: card,
    isPending: () => pending,
    choose,
    answer,
    stopTimer() {
      if (!pending) return;
      stopClock();
      showTimer(false);
    },
    dispose,
  };
}
