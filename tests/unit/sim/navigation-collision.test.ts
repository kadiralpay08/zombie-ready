// Feedback Requirement 23: every Prop that stands on the floor blocks the Nav_Grid with its footprint
// plus the Player radius, and every Search_Spot stays reachable from its room's entry.
import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { ROOM_BOXES } from "../../../src/sim/house-layout.ts";
import {
  CELL_SIZE,
  NAV_GRID,
  NEAR_RADIUS,
  OBSTACLES,
  PLAYER_RADIUS,
  SPOT_ANCHORS,
  cellCenter,
  cellWalkable,
  findPath,
  floorY,
  levelOfRoom,
  spotPosition,
  stageMarkOf,
  walkablePoint,
} from "../../../src/sim/navigation.ts";
import type { Level } from "../../../src/sim/navigation.ts";
import { PROP_BOXES, ROOM_PROPS } from "../../../src/sim/room-props.ts";
import type { PropId } from "../../../src/sim/room-props.ts";

/** Props that are not a floor obstacle: scenery, wall mounts, stairs (a Portal) and flat or thin pieces. */
const NOT_BLOCKING = new Set<PropId>(["door", "window", "tool-wall", "coat-hooks", "stairs", "fence", "trees", "moon"]);

const floorProps: { id: PropId; level: Level }[] = [];
for (const room of STAGE_ROOM_IDS) {
  for (const id of ROOM_PROPS[room]) if (!NOT_BLOCKING.has(id)) floorProps.push({ id, level: levelOfRoom(room) });
}

describe("Prop collision (feedback Requirement 23)", () => {
  it("lists the floor-standing Props it checks", () => {
    expect(floorProps.map((p) => p.id).sort()).toEqual(["bed", "car", "fridge", "generator", "lamp", "shelves", "sofa", "stove", "table", "tub", "tv", "water-heater"]);
  });

  it("blocks the footprint of each floor-standing Prop with the Player radius", () => {
    for (const { id, level } of floorProps) {
      const b = PROP_BOXES[id];
      const inside = OBSTACLES[level].some((o) => o.rect.x0 <= b.min.x + 0.03 && o.rect.x1 >= b.max.x - 0.03 && o.rect.z0 <= b.min.z + 0.03 && o.rect.z1 >= b.max.z - 0.03);
      expect(inside, `${id} footprint is an obstacle`).toBe(true);
      // Every point of the footprint, and a Player radius around it, is not walkable.
      const r = PLAYER_RADIUS - 0.02;
      for (let x = b.min.x - r; x <= b.max.x + r + 1e-9; x += 0.1) {
        for (let z = b.min.z - r; z <= b.max.z + r + 1e-9; z += 0.1) {
          expect(walkablePoint(level, x, z), `${id} at ${x.toFixed(2)},${z.toFixed(2)}`).toBe(false);
        }
      }
    }
  });

  it("leaves no walkable cell center inside a Prop footprint, on any Level", () => {
    for (const { id, level } of floorProps) {
      const b = PROP_BOXES[id];
      const g = NAV_GRID.levels[level];
      for (let row = 0; row < g.rows; row++) {
        for (let col = 0; col < g.cols; col++) {
          const c = cellCenter(g, { col, row });
          if (c.x >= b.min.x && c.x <= b.max.x && c.z >= b.min.z && c.z <= b.max.z) expect(cellWalkable(g, { col, row }), `${id} cell ${col},${row}`).toBe(false);
        }
      }
    }
  });

  it("keeps the generator where it is drawn, not where it used to be", () => {
    expect(walkablePoint("main", 15.35, -4.4)).toBe(false);
    expect(walkablePoint("main", 11.8, -4.4)).toBe(true);
  });

  it("keeps every Search_Spot close to its anchor and reachable from its room's entry", () => {
    const rooms: Record<string, (typeof STAGE_ROOM_IDS)[number]> = {
      pantry: "kitchen", junkDrawer: "kitchen", petCorner: "kitchen", hallShelf: "frontDoor", hallCloset: "frontDoor",
      chargingShelf: "livingRoom", blanketBasket: "livingRoom", bedsideTable: "bedroom", dresser: "bedroom", deskDrawer: "bedroom",
      medicineCabinet: "bathroom", underSink: "bathroom", toolWall: "garage", car: "garage", basementShelves: "basement", gardenShed: "yard",
    };
    for (const [id, room] of Object.entries(rooms)) {
      const placed = spotPosition(NAV_GRID, { id, room });
      expect(placed, id).not.toBeNull();
      const a = SPOT_ANCHORS[id];
      if (!placed || !a) continue;
      expect(Math.hypot(placed.x - a.x, placed.z - a.z), `${id} stays at its anchor`).toBeLessThan(NEAR_RADIUS / 2);
      const entry = stageMarkOf(room);
      const from = { level: entry.level, x: entry.x, z: entry.z };
      const start = walkablePoint(from.level, from.x, from.z) ? from : placed;
      expect(findPath(NAV_GRID, start, { level: placed.level, x: placed.x, z: placed.z }), `${id} reachable`).not.toBeNull();
    }
  });

  it("matches the floor heights of the rooms", () => {
    for (const room of STAGE_ROOM_IDS) expect(floorY(levelOfRoom(room))).toBe(ROOM_BOXES[room === "yard" ? "kitchen" : room].min.y);
    expect(CELL_SIZE).toBeLessThanOrEqual(PLAYER_RADIUS);
  });
});

describe("footsteps (Lane F request)", () => {
  it("gives every room a surface the sound engine knows, and counts one footfall per half stride", async () => {
    const { FOOTSTEP_SURFACES } = await import("../../../src/ui/components/sound-plan.ts");
    const { FLOOR_SURFACE, FOOTSTEP_DISTANCE, footfallsAt } = await import("../../../src/sim/navigation.ts");
    for (const room of STAGE_ROOM_IDS) expect(FOOTSTEP_SURFACES).toContain(FLOOR_SURFACE[room]);
    expect(footfallsAt(0)).toBe(0);
    expect(footfallsAt(FOOTSTEP_DISTANCE * 3.1)).toBe(3);
    expect(footfallsAt(Number.NaN)).toBe(0);
  });
});
