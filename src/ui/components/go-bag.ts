// Go_Bag_Game and Go_Bag_Report (game-feel Requirement 10). DOM only. The rules are in src/sim/go-bag.ts.
// The game changes no Inventory, Plan, Survival_Meter or hours: it only reports how it ended.
import type { GoBagItem } from "../../data/loaders/go-bag.loader.ts";
import { t } from "../../i18n/index.ts";
import { GO_BAG_MS, missedIds } from "../../sim/go-bag.ts";
import type { GoBagEnd, GoBagOutcome, GoBagPlacement } from "../../sim/go-bag.ts";
import { fromMarkup, h } from "../dom.ts";
import { announce } from "../live-region.ts";
import { failIcon, passIcon, questionIcon } from "../svg/art.ts";
import { countdownStep, secondsLeft } from "./decision-card.ts";
import { sourceLinks } from "./sources.ts";

const TICK_MS = 100;

export interface GoBagInput {
  readonly placements: readonly GoBagPlacement[];
  /** Run the 20-second countdown. False under the Timer_Setting or reduced motion (Requirement 10.12). */
  readonly timed: boolean;
  /** Called once when the game ends. */
  readonly onDone: (outcome: GoBagOutcome, end: GoBagEnd) => void;
}

export interface GoBagView {
  readonly element: HTMLLIElement;
  readonly heading: HTMLElement;
  readonly startMessage: string;
  isActive(): boolean;
  /** End at once (Next, the skip control). */
  finish(end?: GoBagEnd): void;
  /** Turn the countdown off while playing (Timer_Setting turned on). */
  stopTimer(): void;
  dispose(): void;
}

const icon = (markup: string, cls: string): HTMLSpanElement => h("span", { class: cls, "aria-hidden": "true" }, fromMarkup(markup));

/** A plain rounded bag shape: the same for kit items and decoys, so the picture gives nothing away. */
const BLOB = `<svg class="gobag__blob" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect class="gobag__blob-body" x="3" y="8" width="18" height="13" rx="5"/><path class="gobag__blob-handle" d="M8 8c0-6 8-6 8 0"/></svg>`;

export function createGoBagGame(input: GoBagInput): GoBagView {
  const { placements } = input;
  const itemIds = placements.filter((p) => p.kind === "item").map((p) => p.id);
  const packed = new Set<string>();
  const grabbed = new Set<string>();
  let active = true;
  let remaining = GO_BAG_MS;
  let lastTick = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let timed = input.timed;

  const heading = h("h3", { id: "card-gobag-title", text: t("goBag.title") });
  const count = h("p", { class: "gobag__count", "data-testid": "gobag-count" });
  const reaction = h("p", { class: "gobag__reaction", "data-testid": "gobag-reaction" });

  const ring = fromMarkup(
    `<svg class="decision__ring" viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle class="decision__ring-track" cx="22" cy="22" r="18" pathLength="1"/><circle class="decision__ring-fill" cx="22" cy="22" r="18" pathLength="1"/></svg>`,
  );
  const ringEl = ring.firstElementChild as SVGElement;
  const countText = h("span", { class: "decision__count", "data-testid": "gobag-countdown-text", "aria-hidden": "true" });
  const timerBox = h(
    "div",
    { class: "decision__timer", "data-testid": "gobag-countdown" },
    ringEl,
    countText,
    h("span", { class: "visually-hidden", text: t("goBag.timer.static") }),
  );
  const noTimer = h("p", { class: "hint", "data-testid": "gobag-no-countdown", text: t("goBag.noTimer") });

  const buttons = new Map<string, HTMLButtonElement>();
  const list = h("div", { class: "gobag__room", role: "group", "aria-label": t("goBag.items.label"), "data-testid": "gobag-room" });
  for (const p of placements) {
    const mark = h("span", { class: "gobag__mark" });
    const button = h(
      "button",
      {
        type: "button",
        class: "gobag__item",
        "data-testid": "gobag-item",
        "data-kind": p.kind,
        "data-item": p.id,
        onclick: () => grab(p),
      },
      icon(BLOB, "gobag__pic"),
      h("span", { class: "gobag__label", text: t(p.labelKey) }),
      mark,
    );
    button.style.setProperty("--gobag-tilt", `${p.tilt}deg`);
    button.style.setProperty("--gobag-x", `${p.shiftX}%`);
    button.style.setProperty("--gobag-y", `${p.shiftY}%`);
    buttons.set(p.id, button);
    list.append(button);
  }

  const done = h("button", { type: "button", class: "gobag__done primary", "data-testid": "gobag-done", text: t("goBag.done"), onclick: () => end("done") });
  const skip = h("button", { type: "button", class: "gobag__skip", "data-testid": "gobag-skip", text: t("goBag.skip"), onclick: () => end("skipped") });

  const card = h(
    "li",
    { class: "card card--gobag", "aria-labelledby": heading.id, "data-moment": "gobag", "data-state": "playing" },
    h("div", { class: "card__head" }, heading),
    h("p", { class: "story", text: t("goBag.intro") }),
    h("div", { class: "decision__meta" }, count, timerBox, noTimer),
    list,
    reaction,
    h("div", { class: "gobag__actions" }, done, skip),
  );

  function drawCount(): void {
    count.textContent = t("goBag.count", { packed: packed.size, total: itemIds.length });
  }

  function drawTimer(): void {
    countText.textContent = t("goBag.timer.text", { n: secondsLeft(remaining) });
    ringEl.style.setProperty("--countdown-progress", String(remaining / GO_BAG_MS));
  }

  function showTimer(): void {
    timerBox.hidden = !timed;
    noTimer.hidden = timed;
    card.dataset.timed = timed ? "true" : "false";
  }

  function stopClock(): void {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    document.removeEventListener("visibilitychange", onVisibility);
  }

  function dispose(): void {
    stopClock();
  }

  function onVisibility(): void {
    lastTick = performance.now();
  }

  function end(how: GoBagEnd): void {
    if (!active) return;
    active = false;
    dispose();
    card.dataset.state = how;
    input.onDone({ itemIds, packedIds: itemIds.filter((id) => packed.has(id)), decoyGrabs: grabbed.size }, how);
  }

  function grab(p: GoBagPlacement): void {
    if (!active) return;
    const button = buttons.get(p.id) as HTMLButtonElement;
    const mark = button.querySelector(".gobag__mark") as HTMLElement;
    if (p.kind === "item") {
      if (packed.has(p.id)) return;
      packed.add(p.id);
      button.classList.add("gobag__item--packed");
      button.setAttribute("aria-pressed", "true");
      mark.replaceChildren(icon(passIcon(), "gobag__mark-icon"), t("goBag.mark.packed"));
      drawCount();
      if (packed.size === itemIds.length) end("complete");
      return;
    }
    if (grabbed.has(p.id)) return;
    grabbed.add(p.id);
    button.classList.add("gobag__item--silly");
    button.setAttribute("aria-pressed", "true");
    mark.replaceChildren(icon(questionIcon(), "gobag__mark-icon"), t("goBag.mark.silly"));
    const text = t("goBag.reaction", { item: t(p.labelKey) });
    reaction.textContent = text;
    announce(text);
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
    if (remaining <= 0) end("timeout");
  }

  drawCount();
  showTimer();
  if (timed) {
    drawTimer();
    lastTick = performance.now();
    timer = setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", onVisibility);
  }

  return {
    element: card,
    heading,
    startMessage: t(timed ? "goBag.announce.start" : "goBag.announce.startNoLimit"),
    isActive: () => active,
    finish: (how = "skipped") => end(how),
    stopTimer() {
      if (!active || !timed) return;
      timed = false;
      stopClock();
      showTimer();
    },
    dispose,
  };
}

export function endAnnouncement(outcome: GoBagOutcome): string {
  const total = outcome.itemIds.length;
  return t("goBag.announce.end", { packed: outcome.packedIds.length, total, missed: total - outcome.packedIds.length, decoys: outcome.decoyGrabs });
}

export interface GoBagReportInput {
  readonly outcome: GoBagOutcome;
  readonly items: readonly GoBagItem[];
  /** Whether the item has a control on the Supplies screen for this household. */
  readonly linkable: (itemId: string) => boolean;
  readonly onOpenSupplies: (itemId: string) => void;
}

/** The Go_Bag_Report: kit items packed and missed, the decoy count, and the home check (Requirements 10.8, 10.9, 10.13). */
export function createGoBagReport(input: GoBagReportInput): { element: HTMLLIElement; heading: HTMLElement } {
  const { outcome } = input;
  const missed = new Set(missedIds(outcome));
  const heading = h("h3", { id: "card-gobag-report-title", text: t("goBag.report.title") });
  const rows = outcome.itemIds.flatMap((id) => {
    const item = input.items.find((i) => i.id === id);
    if (item === undefined) return [];
    const isMissed = missed.has(id);
    const name = t(item.labelKey);
    const link =
      item.itemId !== undefined && input.linkable(item.itemId)
        ? h("a", {
            class: "gobag__link",
            href: "#supplies",
            "data-testid": "gobag-link",
            "data-item-id": item.itemId,
            text: t("goBag.report.check", { item: name }),
            onclick: (event) => {
              event.preventDefault();
              input.onOpenSupplies(item.itemId as string);
            },
          })
        : null;
    return [
      h(
        "li",
        { class: `gobag__row gobag__row--${isMissed ? "missed" : "packed"}`, "data-testid": "gobag-row", "data-item": id, "data-status": isMissed ? "missed" : "packed" },
        icon(isMissed ? failIcon() : passIcon(), "gobag__mark-icon"),
        h("span", { class: "gobag__row-name", text: name }),
        h("strong", { class: "gobag__row-status", text: t(isMissed ? "goBag.report.missed" : "goBag.report.packed") }),
        link,
      ),
    ];
  });
  const total = outcome.itemIds.length;
  const card = h(
    "li",
    { class: "card card--gobag-report", "aria-labelledby": heading.id, "data-moment": "gobag-report" },
    h("div", { class: "card__head" }, heading),
    h("p", { class: "gobag__summary", "data-testid": "gobag-summary", text: t("goBag.report.counts", { packed: outcome.packedIds.length, total, missed: missed.size }) }),
    h("p", { class: "gobag__decoys", "data-testid": "gobag-decoys", text: t("goBag.report.decoys", { n: outcome.decoyGrabs }) }),
    h("ul", { class: "gobag__rows", "aria-label": t("goBag.report.list") }, ...rows),
    h("p", { class: "gobag__question", text: t("goBag.report.question") }),
    h("p", { class: "hint", text: t("goBag.report.game") }),
    h("p", { class: "real-life" }, input.items[0] === undefined ? null : sourceLinks([input.items[0].sourceUrl])),
    h("p", { class: "hint", text: t("goBag.continue") }),
  );
  return { element: card, heading };
}
