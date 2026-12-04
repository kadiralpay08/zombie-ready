// The Props of each Stage_Room (Requirement 2.2 to 2.9). Pure, no DOM, no three.
// House_3D names one group per Prop with these ids, and the Scene_Mirror lists them as
// `data-prop` values (Requirements 2.10, 42.5). The Simple_Stage will use the same ids.
import { STAGE_ROOM_IDS } from "../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
import type { RoomBox } from "./house-layout.ts";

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

const pbox = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): RoomBox => ({
  min: { x: x0, y: y0, z: z0 },
  max: { x: x1, y: y1, z: z1 },
});

/** The coat hooks' board sits flat on the hall's left partition (x = 8.5 + half a 0.25 wall). */
const HALL_PARTITION_FACE = 8.625;

/**
 * The bounding box of each Prop's drawn parts in House_3D, outline shell left out, in world units
 * (Requirement 42.13). Each box lies inside its room box, and a scene-graph unit test checks that
 * the built Prop fits inside its box, so the Cutaway and the camera see what is drawn.
 */
export const PROP_BOXES: Readonly<Record<PropId, RoomBox>> = {
  stove: pbox(4.77, 0, -4.98, 5.73, 1.21, -4.21),
  fridge: pbox(7.46, 0, -4.98, 8.34, 2.01, -4.2),
  table: pbox(5.69, 0, -3.06, 7.11, 1.13, -2.14),
  car: pbox(12.25, 0, -4.48, 13.75, 1.43, -1.82),
  generator: pbox(14.89, 0, -4.69, 15.81, 0.78, -3.94),
  "tool-wall": pbox(13.69, 1.27, -4.98, 15.51, 2.51, -4.72),
  sofa: pbox(0.3, 0, -4.93, 2.7, 1.1, -4.0),
  tv: pbox(2.99, 0, -4.93, 4.21, 1.53, -4.47),
  "window": pbox(0.58, 1.36, -5, 2.42, 2.49, -4.78),
  bed: pbox(0.34, 3, -5, 1.96, 4.1, -2.69),
  lamp: pbox(2.04, 3, -4.93, 2.56, 4.11, -4.47),
  tub: pbox(5.44, 3, -4.91, 7.36, 4.03, -3.99),
  door: pbox(9.17, 0, -4.99, 10.78, 2.16, -4.24),
  "coat-hooks": pbox(HALL_PARTITION_FACE, 0.82, -3.61, 8.98, 1.92, -2.19),
  stairs: pbox(0.24, -2.6, -3.66, 1.34, -0.07, -0.64),
  shelves: pbox(2.56, -2.6, -4.97, 4.24, -0.46, -4.53),
  "water-heater": pbox(7.0, -2.6, -4.88, 7.8, -0.25, -3.98),
  fence: pbox(16.72, 0, -4.84, 21.88, 0.95, 0.83),
  trees: pbox(16.72, 0, -4.68, 20.9, 2.18, -2.46),
  moon: pbox(20.58, 1.52, -4.74, 21.41, 2.38, -3.96),
};

/** Every Prop id, room by room in the room-map order. */
export const PROP_IDS: readonly PropId[] = STAGE_ROOM_IDS.flatMap((room) => propsOf(room));
