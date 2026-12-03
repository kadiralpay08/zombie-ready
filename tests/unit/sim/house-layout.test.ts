import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { FLOOR_HEIGHT, ROOM_BOXES } from "../../../src/sim/house-layout.ts";
import type { RoomBox } from "../../../src/sim/house-layout.ts";

const overlaps = (a: RoomBox, b: RoomBox): boolean =>
  a.min.x < b.max.x && b.min.x < a.max.x && a.min.y < b.max.y && b.min.y < a.max.y && a.min.z < b.max.z && b.min.z < a.max.z;

describe("house layout (Requirement 42.2)", () => {
  it("has one non-empty box per Stage_Room and no two rooms overlap", () => {
    expect(Object.keys(ROOM_BOXES).sort()).toEqual([...STAGE_ROOM_IDS].sort());
    for (const room of STAGE_ROOM_IDS) {
      const b = ROOM_BOXES[room];
      expect(b.min.x < b.max.x && b.min.y < b.max.y && b.min.z < b.max.z).toBe(true);
    }
    for (const a of STAGE_ROOM_IDS) for (const b of STAGE_ROOM_IDS) if (a < b) expect(overlaps(ROOM_BOXES[a], ROOM_BOXES[b]), `${a}/${b}`).toBe(false);
  });

  it("puts each room on the floor the requirement names", () => {
    for (const room of ["kitchen", "livingRoom", "frontDoor", "garage"] as const) expect(ROOM_BOXES[room].min.y).toBe(0);
    for (const room of ["bedroom", "bathroom"] as const) expect(ROOM_BOXES[room].min.y).toBe(FLOOR_HEIGHT);
    expect(ROOM_BOXES.basement.max.y).toBe(0);
    const houseRight = Math.max(...STAGE_ROOM_IDS.filter((r) => r !== "yard").map((r) => ROOM_BOXES[r].max.x));
    expect(ROOM_BOXES.yard.min.x).toBeGreaterThanOrEqual(houseRight);
  });
});
