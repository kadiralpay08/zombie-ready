// The DOM room list and Search_Spot list (showtime task 3.13, Requirement 53.2): real buttons with
// accessible names, outside the 3D_Canvas and the Simple_Stage, that do everything a tap on the
// picture does. HouseView mounts one list inside the Scene_Panel for both renderers. The list is
// visually hidden until a keyboard user focuses a button in it, then it shows on a solid panel.
// Lane C's Supplies_Hunt gives it the Search_Spots of the hunt through `setSpots`.
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import { t } from "../../i18n/index.ts";
import type { Pick } from "../three/picking.ts";
import { h } from "../dom.ts";
import { announce } from "../live-region.ts";

export interface RoomListSpot {
  readonly id: string;
  readonly room: StageRoomId;
  /** The visible and spoken name of the spot ("Kitchen pantry"). */
  readonly label: string;
}

export interface RoomListOptions {
  /** A room button (or a room pick) was activated: bring the room into focus. */
  readonly onRoom: (room: StageRoomId) => void;
}

export interface RoomList {
  readonly element: HTMLElement;
  /** Mark the focused room (`aria-current`). */
  setFocusedRoom(room: StageRoomId): void;
  /** The Search_Spots this screen offers, and what activating one does (same for a button and a canvas pick). */
  setSpots(spots: readonly RoomListSpot[], onActivate: (id: string) => void): void;
  readonly spots: readonly RoomListSpot[];
  /** Run the action of the button that matches a canvas pick, with the same focus move and announcement (Requirement 53.6). */
  activate(pick: Pick): void;
}

export function createRoomList(options: RoomListOptions): RoomList {
  let spots: readonly RoomListSpot[] = [];
  let onSpot: ((id: string) => void) | null = null;
  const roomButtons = new Map<StageRoomId, HTMLButtonElement>();
  const spotButtons = new Map<string, HTMLButtonElement>();

  const roomItems = STAGE_ROOM_IDS.map((room) => {
    const button = h("button", {
      type: "button",
      class: "room-list__button",
      "data-room": room,
      "data-testid": `room-button-${room}`,
      text: t(`stage.room.${room}`),
      onclick: () => {
        options.onRoom(room);
        announce(t("stage.room", { room: t(`stage.room.${room}`) }));
      },
    });
    roomButtons.set(room, button);
    return h("li", { class: "room-list__item" }, button);
  });
  const roomsList = h("ul", { class: "room-list__rooms", "aria-label": t("stage.list.rooms") }, ...roomItems);
  const spotsList = h("ul", { class: "room-list__spots", "aria-label": t("stage.list.spots"), hidden: true });
  const element = h("nav", { class: "room-list", id: "room-list", "data-testid": "room-list", "aria-label": t("stage.list.label") }, roomsList, spotsList);

  return {
    element,
    get spots() {
      return spots;
    },
    setFocusedRoom(room) {
      for (const [id, button] of roomButtons) {
        if (id === room) button.setAttribute("aria-current", "true");
        else button.removeAttribute("aria-current");
      }
    },
    setSpots(next, onActivate) {
      spots = next;
      onSpot = onActivate;
      spotButtons.clear();
      spotsList.replaceChildren(
        ...next.map((spot) => {
          const button = h("button", {
            type: "button",
            class: "room-list__button",
            "data-spot": spot.id,
            "data-room": spot.room,
            "data-testid": `spot-button-${spot.id}`,
            text: spot.label,
            onclick: () => onSpot?.(spot.id),
          });
          spotButtons.set(spot.id, button);
          return h("li", { class: "room-list__item" }, button);
        }),
      );
      spotsList.hidden = next.length === 0;
    },
    activate(pick) {
      const button = pick.kind === "spot" ? spotButtons.get(pick.id) : roomButtons.get(pick.room);
      if (button === undefined) return;
      // The same focus move and the same click as the keyboard user's button.
      button.focus({ preventScroll: true });
      button.click();
    },
  };
}
