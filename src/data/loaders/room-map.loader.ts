// Room_Map loader: assigns exactly one Stage_Room to every Event of the Event_Catalog.
// The whole map is rejected on the first problem; errors name the Room_Map and the entry. Pure.
import type { EventDefinition } from "./events.loader.ts";
import { check, isRecord } from "./validate.ts";

export const STAGE_ROOM_IDS = ["kitchen", "garage", "livingRoom", "bedroom", "bathroom", "frontDoor", "basement", "yard"] as const;
export type StageRoomId = (typeof STAGE_ROOM_IDS)[number];

/** Event id -> Stage_Room. */
export type RoomMap = Readonly<Record<string, StageRoomId>>;

export function isStageRoomId(value: unknown): value is StageRoomId {
  return typeof value === "string" && (STAGE_ROOM_IDS as readonly string[]).includes(value);
}

/** Rooms the brief fixes: Requirement 1.3. */
const REQUIRED_ROOMS: Readonly<Record<string, StageRoomId>> = {
  "hiss-in-the-kitchen": "kitchen",
  "the-generator-in-the-garage": "garage",
};

export function loadRoomMap(raw: unknown, events: readonly EventDefinition[]): RoomMap {
  check(isRecord(raw), "roomMap", "(root)", "expected an object of event id to room");
  const eventIds = new Set(events.map((e) => e.id));
  const map: Record<string, StageRoomId> = {};
  for (const [eventId, room] of Object.entries(raw)) {
    check(eventIds.has(eventId), "roomMap", eventId, "names an event that is not in the Event_Catalog");
    check(isStageRoomId(room), "roomMap", eventId, `unknown room ${JSON.stringify(room)}`);
    map[eventId] = room;
  }
  for (const event of events) {
    check(event.id in map, "roomMap", event.id, "event has no room");
  }
  for (const [eventId, room] of Object.entries(REQUIRED_ROOMS)) {
    check(map[eventId] === room, "roomMap", eventId, `must be assigned the ${room}`);
  }
  return map;
}
