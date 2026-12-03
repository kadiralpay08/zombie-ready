// The Props of each Stage_Room (Requirement 2.2 to 2.9). Pure, no DOM, no three.
// House_3D names one group per Prop with these ids, and the Scene_Mirror lists them as
// `data-prop` values (Requirements 2.10, 42.5). The Simple_Stage will use the same ids.
import { STAGE_ROOM_IDS } from "../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";

export const ROOM_PROPS = {
  kitchen: ["stove", "fridge", "table"],
  garage: ["car", "generator", "tool-wall"],
  livingRoom: ["sofa", "tv", "window"],
  bedroom: ["bed", "lamp"],
  bathroom: ["tub"],
  frontDoor: ["door", "coat-hooks"],
  basement: ["stairs", "shelves", "water-heater"],
  yard: ["fence", "trees", "moon"],
} as const satisfies Readonly<Record<StageRoomId, readonly string[]>>;

export type PropId = (typeof ROOM_PROPS)[StageRoomId][number];

/** The Props of one Stage_Room, in display order. */
export function propsOf(room: StageRoomId): readonly PropId[] {
  return ROOM_PROPS[room];
}

/** Every Prop id, room by room in the room-map order. */
export const PROP_IDS: readonly PropId[] = STAGE_ROOM_IDS.flatMap((room) => propsOf(room));
