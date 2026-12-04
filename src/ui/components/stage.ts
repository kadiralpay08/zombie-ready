// Night_Stage shell: a full-viewport cartoon cross-section of the home, one focused Stage_Room,
// one centered card mount and the Timeline (Requirements 1 and 2). DOM only; no game rules.
import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { t } from "../../i18n/index.ts";
import { fromMarkup, h } from "../dom.ts";
import { stageRoomArt } from "../svg/art.ts";
import { createTimelineTrack, renderTimelineTrack } from "./timeline-track.ts";
import type { AnyTimelineEntry } from "./timeline-track.ts";
export type { AnyTimelineEntry, DecisionTimelineEntry, TimelineEntry } from "./timeline-track.ts";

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
  // The Scene_Panel: the art plus Wick and the family on it. The Card_Panel below or beside it is separate and solid (Requirement 1.1).
  const scenePanel = h("div", { class: "stage__scenepanel game-scene" }, scene, options.guide ?? null, options.avatars ?? null);

  const timeline = createTimelineTrack();
  const roomText = h("p", { class: "stage__room", "data-testid": "stage-room" });
  const top = h(
    "header",
    { class: "stage__top" },
    h("div", { class: "stage__heading" }, options.title, roomText, options.settings ?? null),
    h("div", { class: "stage__row" }, timeline.element, options.candle ?? null),
  );

  const mount = h("ol", { class: "cards", id: "cards", "data-testid": "card-mount" });
  // Game HUD: the card, and Next and skip under it, are one popup over the full-screen scene.
  const cardArea = h("div", { class: "stage__card hud-popup" }, mount, options.controls);
  const notice = h("p", { class: "stage__notice", text: t("notice.unofficial") });
  const hint = h("p", { class: "visually-hidden", text: options.hint });

  const element = h(
    "div",
    { class: "night-stage", id: "night-stage", "data-testid": "night-stage", tabindex: "-1", role: "group", "aria-label": t("stage.label") },
    top,
    h("div", { class: "stage__body" }, scenePanel, cardArea),
    notice,
    hint,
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
      renderTimelineTrack(timeline, entries);
      // The newest node stays in view in the slim top bar.
      const nodes = timeline.element.querySelector<HTMLElement>(".timeline__nodes");
      if (nodes !== null) nodes.scrollLeft = nodes.scrollWidth;
    },
  };
}

