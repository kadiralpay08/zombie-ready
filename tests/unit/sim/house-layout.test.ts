import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { FLOOR_HEIGHT, LIFTABLE_WALLS, ROOM_BOXES, cutawayFor, cutawayForRooms, floorWallId, segmentCrossesBox } from "../../../src/sim/house-layout.ts";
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

// The proof's Scene_Panel aspects: 1280 by 800 (scene beside the panels) and 390 by 844 (scene on top).
const PROOF_ASPECTS = [1.6, 0.8, 2.2] as const;
const floorsOf = (ids: readonly string[]): string[] => ids.filter((id) => id.startsWith("floor:")).map((id) => id.slice("floor:".length));
const ROOF = ["roof:garage", "roof:upper"];

describe("dollhouse cutaway (showtime tasks 1.13 and 3.25, Requirements 3.5, 42.12 to 42.15)", () => {
  it("lifts the upper floor, the roof and the right partition off the kitchen", () => {
    for (const aspect of PROOF_ASPECTS) {
      const c = cutawayFor("kitchen", aspect);
      expect(floorsOf(c).sort()).toEqual(["bathroom", "bedroom"]);
      expect(c).toContain("partition:kitchen|frontDoor");
      for (const id of ROOF) expect(c).toContain(id);
    }
  });

  it("lifts no room off the garage, the yard or an upper-floor room, and the garage's outside right wall off the garage", () => {
    for (const aspect of PROOF_ASPECTS) {
      const garage = cutawayFor("garage", aspect);
      expect(floorsOf(garage)).toEqual([]);
      expect(garage).toContain("outer:garage:right");
      expect(garage).not.toContain("roof:upper");
      expect(cutawayFor("yard", aspect)).toEqual([]);
      expect(cutawayFor("bedroom", aspect)).toEqual(["partition:bedroom|bathroom"]);
    }
  });

  it("lifts the main floor off the basement, and never lifts a room in focus", () => {
    for (const aspect of PROOF_ASPECTS) {
      expect(floorsOf(cutawayFor("basement", aspect))).toEqual(expect.arrayContaining(["kitchen", "livingRoom", "bedroom", "bathroom"]));
      for (const a of STAGE_ROOM_IDS) {
        for (const b of STAGE_ROOM_IDS) {
          const c = cutawayForRooms([a, b], aspect);
          expect(c.includes(floorWallId(a)) || c.includes(floorWallId(b)), `${a}/${b}`).toBe(false);
        }
      }
    }
  });

  it("lists each piece House_3D builds once, with a non-empty box and a known kind", () => {
    const ids = LIFTABLE_WALLS.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(["outer:garage:right", "partition:kitchen|frontDoor", "floor:bathroom", ...ROOF]));
    for (const w of LIFTABLE_WALLS) {
      expect(w.box.min.x < w.box.max.x && w.box.min.y < w.box.max.y && w.box.min.z < w.box.max.z, w.id).toBe(true);
      expect(["partition", "outer", "floor", "roof"]).toContain(w.kind);
    }
  });

  it("counts a segment through a box, but not one that only touches a face", () => {
    const b: RoomBox = { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } };
    expect(segmentCrossesBox({ x: -1, y: 0.5, z: 0.5 }, { x: 2, y: 0.5, z: 0.5 }, b)).toBe(true);
    expect(segmentCrossesBox({ x: 3, y: 0.5, z: 0.5 }, { x: 1, y: 0.5, z: 0.5 }, b)).toBe(false);
    expect(segmentCrossesBox({ x: -1, y: 1, z: 0.5 }, { x: 2, y: 1, z: 0.5 }, b)).toBe(false);
    expect(segmentCrossesBox({ x: -1, y: 2, z: 0.5 }, { x: 2, y: 1.5, z: 0.5 }, b)).toBe(false);
  });
});

describe("outside left walls (game camera step)", () => {
  it("gives the living room and the bedroom a Liftable_Wall on the outside left, and does not lift it for its own focus", () => {
    const ids = LIFTABLE_WALLS.map((w) => w.id);
    expect(ids).toContain("outer:livingRoom:left");
    expect(ids).toContain("outer:bedroom:left");
    expect(ids).not.toContain("outer:basement:left");
    // The room in focus keeps its own outside left wall (the camera is on the right); only a swung view lifts it.
    expect(cutawayFor("livingRoom", 1.6)).not.toContain("outer:livingRoom:left");
    expect(cutawayFor("bedroom", 1.6)).not.toContain("outer:bedroom:left");
  });

  it("keeps the left wall box on the room's left edge and the full height", () => {
    const wall = LIFTABLE_WALLS.find((w) => w.id === "outer:bedroom:left");
    expect(wall?.box.min.x).toBeLessThan(ROOM_BOXES.bedroom.min.x);
    expect(wall?.box.max.y).toBe(ROOM_BOXES.bedroom.max.y);
  });
});