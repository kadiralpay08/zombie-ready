// Night_Stage shell: a full-viewport cartoon cross-section of the home, one focused Stage_Room,
// one centered card mount and the Timeline (Requirements 1 and 2). DOM only; no game rules.
import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { t } from "../../i18n/index.ts";
import { fromMarkup, h } from "../dom.ts";
import { failIcon, passIcon, questionIcon, stageRoomArt } from "../svg/art.ts";

/** Where each room sits in the home: column and row of the 4 x 2 cross-section. */
const ROOM_GRID: Readonly<Record<StageRoomId, { col: number; row: number }>> = {
  livingRoom: { col: 0, row: 0 },
  kitchen: { col: 1, row: 0 },
  bedroom: { col: 2, row: 0 },
  bathroom: { col: 3, row: 0 },
  frontDoor: { col: 0, row: 1 },
  garage: { col: 1, row: 1 },
  basement: { col: 2, row: 1 },
  yard: { col: 3, row: 1 },
};

/** One presented Event_Card, as the Timeline shows it. */
export interface TimelineEntry {
  readonly eventId: string;
  readonly hour: number;
  readonly title: string;
  readonly passed: boolean;
  /** The Survival_Meter reached 0 at this card. */
  readonly zombified: boolean;
}

/** One presented Decision_Card, as the Timeline shows it (Requirement 2.3). It has no `data-event`. */
export interface DecisionTimelineEntry {
  readonly kind: "decision";
  readonly hour: number;
  readonly title: string;
  /** "pending" while the question waits for an answer. */
  readonly state: "correct" | "wrong" | "unanswered" | "pending";
}

export type AnyTimelineEntry = TimelineEntry | DecisionTimelineEntry;

export interface StageOptions {
  /** The screen heading, shown inside the stage. */
  readonly title: HTMLElement;
  /** Next and skip: fixed in place for the whole night. */
  readonly controls: HTMLElement;
  /** Advance to the next card. Called at most once per key press. */
  readonly onAdvance: () => void;
  /** Screen-reader hint, visually hidden. */
  readonly hint: string;
  /** The Family_Avatars row, shown under the card. */
  readonly avatars?: HTMLElement;
  /** The Ghost_Guide and its Speech_Bubble, shown between the card and the avatars. */
  readonly guide?: HTMLElement;
  /** The Courage_Candle, shown next to the Timeline. */
  readonly candle?: HTMLElement;
  /** The settings opener and panel, shown in the top bar (away from the fixed Next bar). */
  readonly settings?: HTMLElement;
}

export interface Stage {
  readonly element: HTMLElement;
  /** The list that holds the one current card. */
  readonly mount: HTMLElement;
  /** Bring a room into focus (a slide, or an instant cut under reduced motion). */
  focusRoom(room: StageRoomId): void;
  /** Show exactly this card, removing the previous one. */
  showCard(card: HTMLElement): void;
  /** Redraw the Timeline. The last entry is the current one. */
  setTimeline(entries: readonly AnyTimelineEntry[]): void;
}

const ADVANCE_KEYS = new Set(["Enter", " "]);

const DECISION_WORDS = { correct: "decision.outcome.correct", wrong: "decision.outcome.wrong", unanswered: "decision.outcome.unanswered", pending: "timeline.decisionPending" } as const;

function decisionNode(entry: DecisionTimelineEntry, current: boolean): HTMLLIElement {
  const outcome = t(DECISION_WORDS[entry.state]);
  const markup = entry.state === "correct" ? passIcon() : entry.state === "wrong" ? failIcon() : questionIcon();
  const icon = h("span", { class: "timeline__icon", "aria-hidden": "true" });
  icon.append(fromMarkup(markup));
  const node = h(
    "li",
    {
      class: `timeline__node timeline__node--decision timeline__node--${entry.state}${current ? " timeline__node--current" : ""}`,
      "aria-label": t("timeline.decisionNode", { hour: entry.hour, title: entry.title, outcome }),
      "data-decision": entry.state,
    },
    icon,
    h("span", { class: "timeline__text", text: outcome }),
  );
  if (current) {
    node.setAttribute("aria-current", "step");
    node.append(h("span", { class: "timeline__now", "aria-hidden": "true", text: t("timeline.now") }));
  }
  return node;
}

function timelineNode(entry: TimelineEntry, current: boolean): HTMLLIElement {
  const outcome = entry.passed ? t("night.pass") : t("night.fail");
  const name = t(entry.zombified ? "timeline.nodeZombified" : "timeline.node", { hour: entry.hour, title: entry.title, outcome });
  const icon = h("span", { class: "timeline__icon", "aria-hidden": "true" });
  icon.append(fromMarkup(entry.passed ? passIcon() : failIcon()));
  const node = h(
    "li",
    {
      class: `timeline__node ${entry.passed ? "timeline__node--pass" : "timeline__node--fail"}${current ? " timeline__node--current" : ""}`,
      "aria-label": name,
      "data-event": entry.eventId,
      "data-outcome": entry.passed ? "pass" : "fail",
    },
    icon,
    h("span", { class: "timeline__text", text: outcome }),
  );
  if (entry.zombified) node.append(h("span", { class: "timeline__text timeline__text--zombified", text: t("timeline.zombified") }));
  if (current) {
    node.setAttribute("aria-current", "step");
    // A non-color marker for the current node: the word, and a caret drawn in CSS.
    node.append(h("span", { class: "timeline__now", "aria-hidden": "true", text: t("timeline.now") }));
  }
  return node;
}

export function createStage(options: StageOptions): Stage {
  const world = h("div", { class: "stage__world" });
  for (const room of STAGE_ROOM_IDS) {
    const tile = h("div", { class: "stage__tile", "data-room": room });
    tile.style.gridColumn = String(ROOM_GRID[room].col + 1);
    tile.style.gridRow = String(ROOM_GRID[room].row + 1);
    tile.append(fromMarkup(stageRoomArt(room)));
    world.append(tile);
  }
  // Decorative scene: hidden from screen readers, with an empty text alternative (Requirement 1.1).
  const scene = h("div", { class: "stage__scene", "aria-hidden": "true", role: "presentation" }, world);

  const hourText = h("p", { class: "timeline__hour", "data-testid": "timeline-hour" });
  const roomText = h("p", { class: "stage__room", "data-testid": "stage-room" });
  const track = h("div", { class: "timeline__track", "aria-hidden": "true" }, h("span", { class: "timeline__fill" }));
  const list = h("ol", { class: "timeline__nodes", "data-testid": "timeline" });
  const top = h(
    "header",
    { class: "stage__top" },
    h("div", { class: "stage__heading" }, options.title, roomText, options.settings ?? null),
    h("div", { class: "stage__row" }, h("nav", { class: "timeline", "aria-label": t("timeline.label") }, hourText, list, track), options.candle ?? null),
  );

  const mount = h("ol", { class: "cards", id: "cards", "data-testid": "card-mount" });
  const cardArea = h("div", { class: "stage__card" }, mount);
  const notice = h("p", { class: "stage__notice", text: t("notice.unofficial") });
  const hint = h("p", { class: "visually-hidden", text: options.hint });

  const element = h(
    "div",
    { class: "night-stage", id: "night-stage", "data-testid": "night-stage", tabindex: "-1", role: "group", "aria-label": t("stage.label") },
    scene,
    top,
    cardArea,
    options.guide ?? null,
    options.avatars ?? null,
    notice,
    hint,
    options.controls,
  );

  // Enter or Space advances once. Focus on the card heading or on the stage itself counts;
  // any other focused control keeps its own Enter and Space (Requirements 1.7, 1.8).
  element.addEventListener("keydown", (event) => {
    if (!ADVANCE_KEYS.has(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const onHeading = target.matches(".card h3") && mount.contains(target);
    if (!onHeading && target !== element) return;
    event.preventDefault();
    if (event.repeat) return;
    options.onAdvance();
  });

  return {
    element,
    mount,
    focusRoom(room) {
      const { col, row } = ROOM_GRID[room];
      world.style.setProperty("--stage-col", String(col));
      world.style.setProperty("--stage-row", String(row));
      element.dataset.room = room;
      roomText.textContent = t("stage.room", { room: t(`stage.room.${room}`) });
    },
    showCard(card) {
      mount.replaceChildren(card);
      cardArea.scrollTop = 0;
    },
    setTimeline(entries) {
      list.replaceChildren(
        ...entries.map((entry, i) => ("kind" in entry ? decisionNode(entry, i === entries.length - 1) : timelineNode(entry, i === entries.length - 1))),
      );
      const last = entries[entries.length - 1];
      const hour = last?.hour ?? 0;
      hourText.textContent = t("timeline.hour", { hour });
      track.style.setProperty("--timeline-progress", String(hour / 72));
    },
  };
}
