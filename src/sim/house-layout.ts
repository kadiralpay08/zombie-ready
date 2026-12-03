// House_3D room layout: one bounding box per Stage_Room, in world units. Pure, no DOM, no three.
// Shared by the camera target (src/sim/camera.ts) and, later, by src/ui/three/constants.ts,
// so the camera frames exactly the boxes the scene graph builds (Requirements 42.2, 45.1, 45.2).
//
// Axes: x runs along the front of the house (left to right), y points up, and z points out of
// the house toward the viewer. The removed front wall is the plane z = 0; the back wall is at
// z = -HOUSE_DEPTH. The main floor sits on y = 0.
import { STAGE_ROOM_IDS } from "../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Axis-aligned bounding box; every component of `min` is below the matching one of `max`. */
export interface RoomBox {
  readonly min: Vec3;
  readonly max: Vec3;
}

export const FLOOR_HEIGHT = 3;
export const HOUSE_DEPTH = 5;
export const BASEMENT_HEIGHT = 2.6;
export const YARD_HEIGHT = 2.5;

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): RoomBox => ({
  min: { x: x0, y: y0, z: z0 },
  max: { x: x1, y: y1, z: z1 },
});

/**
 * Requirement 42.2: kitchen, living room, front door hall and garage on the main floor; bedroom
 * and bathroom on the upper floor (roof cut away); the basement below the main floor; the yard
 * beside the house.
 */
export const ROOM_BOXES: Readonly<Record<StageRoomId, RoomBox>> = {
  livingRoom: box(0, 0, -HOUSE_DEPTH, 4.5, FLOOR_HEIGHT, 0),
  kitchen: box(4.5, 0, -HOUSE_DEPTH, 8.5, FLOOR_HEIGHT, 0),
  frontDoor: box(8.5, 0, -HOUSE_DEPTH, 11, FLOOR_HEIGHT, 0),
  garage: box(11, 0, -HOUSE_DEPTH, 16, FLOOR_HEIGHT, 0),
  bedroom: box(0, FLOOR_HEIGHT, -HOUSE_DEPTH, 5, 2 * FLOOR_HEIGHT, 0),
  bathroom: box(5, FLOOR_HEIGHT, -HOUSE_DEPTH, 8.5, 2 * FLOOR_HEIGHT, 0),
  basement: box(0, -BASEMENT_HEIGHT, -HOUSE_DEPTH, 8.5, 0, 0),
  yard: box(16.5, 0, -HOUSE_DEPTH, 22, YARD_HEIGHT, 1),
};

export function roomBox(room: StageRoomId): RoomBox {
  return ROOM_BOXES[room];
}

export function boxCenter(b: RoomBox): Vec3 {
  return { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 };
}

/** The eight corners of a box, in a fixed order. */
export function boxCorners(b: RoomBox): readonly Vec3[] {
  const out: Vec3[] = [];
  for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) out.push({ x, y, z });
  return out;
}

/** Every Stage_Room id, in the room-map order. */
export const LAYOUT_ROOMS: readonly StageRoomId[] = STAGE_ROOM_IDS;
