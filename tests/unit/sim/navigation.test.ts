import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import {
  NAV_DOORWAY_DEPTH,
  NAV_GRID,
  NAV_WALL_THICKNESS,
  NEAR_RADIUS,
  OBSTACLES,
  PORTALS,
  REDUCED_STEP,
  SPOT_ANCHORS,
  createWalker,
  findPath,
  floorY,
  levelOfRoom,
  nearSpot,
  nearestWalkable,
  portalArrival,
  portalAt,
  roomAt,
  spotPosition,
  stageMarkOf,
  stepOnce,
  stepWalker,
  WALK_RUN_SCALE,
  walkablePoint,
} from "../../../src/sim/navigation.ts";
import type { Walker } from "../../../src/sim/navigation.ts";
import { DOORWAY_DEPTH, WALL_THICKNESS } from "../../../src/ui/three/constants.ts";

describe("Nav_Grid (third-person Requirement 7)", () => {
  it("mirrors the wall and doorway sizes of the House_3D constants", () => {
    expect(NAV_WALL_THICKNESS).toBe(WALL_THICKNESS);
    expect(NAV_DOORWAY_DEPTH).toBe(DOORWAY_DEPTH);
  });

  it("opens the four doorways near the front and keeps the partitions closed further back (Requirement 7.3)", () => {
    for (const [level, x] of [["main", 4.5], ["main", 8.5], ["main", 11], ["upper", 5]] as const) {
      expect(walkablePoint(level, x, -0.8), `${level} doorway at ${x}`).toBe(true);
      expect(walkablePoint(level, x, -3), `${level} wall at ${x}`).toBe(false);
    }
    // The exterior walls and the gap between the garage and the yard stay closed.
    expect(walkablePoint("main", 16.25, -0.8)).toBe(false);
    expect(walkablePoint("main", 0, -2)).toBe(false);
    expect(walkablePoint("basement", 8.5, -1)).toBe(false);
  });

  it("blocks every furniture footprint", () => {
    for (const level of ["basement", "main", "upper"] as const) {
      for (const o of OBSTACLES[level]) {
        const cx = (o.rect.x0 + o.rect.x1) / 2;
        const cz = (o.rect.z0 + o.rect.z1) / 2;
        expect(walkablePoint(level, cx, cz), `${level}/${o.name}`).toBe(false);
      }
    }
  });

  it("names the room on each side of a doorway (Requirement 7.7)", () => {
    expect(roomAt("main", 4.49, -0.8)).toBe("livingRoom");
    expect(roomAt("main", 4.5, -0.8)).toBe("kitchen");
    expect(roomAt("upper", 4.9, -0.8)).toBe("bedroom");
    expect(roomAt("upper", 5.1, -0.8)).toBe("bathroom");
    expect(roomAt("main", 18, -1)).toBe("yard");
    expect(roomAt("basement", 3, -2)).toBe("basement");
    for (const room of STAGE_ROOM_IDS) {
      const mark = stageMarkOf(room);
      expect(roomAt(levelOfRoom(room), mark.x, mark.z), room).toBe(room);
    }
    expect(floorY("upper")).toBe(3);
    expect(floorY("basement")).toBeLessThan(0);
  });

  it("joins the Levels with three Portals whose pads and arrival points are walkable (Requirement 7.4)", () => {
    expect(PORTALS.map((p) => p.id)).toEqual(["basement-stairs", "upper-stairs", "yard-door"]);
    for (const portal of PORTALS) {
      portal.ends.forEach((end, i) => {
        const cx = (end.pad.x0 + end.pad.x1) / 2;
        const cz = (end.pad.z0 + end.pad.z1) / 2;
        const inside = nearestWalkable(NAV_GRID, { level: end.level, x: cx, z: cz }, 0.3);
        expect(inside, `${portal.id} pad ${i}`).not.toBeNull();
        expect(portalAt(inside ?? { level: end.level, x: cx, z: cz })?.portal.id).toBe(portal.id);
        expect(walkablePoint(end.level, end.arrive.x, end.arrive.z), `${portal.id} arrive ${i}`).toBe(true);
        expect(portalAt({ level: end.level, ...end.arrive }), `${portal.id} arrive outside pad ${i}`).toBeNull();
        expect(roomAt(end.level, end.arrive.x, end.arrive.z)).toBe(end.room);
      });
      expect(portalArrival(portal, 0).level).toBe(portal.ends[1].level);
    }
  });

  it("finds a path from the kitchen through the hall into the garage", () => {
    const from = nearestWalkable(NAV_GRID, stageMarkOf("kitchen"), 1);
    const to = nearestWalkable(NAV_GRID, { level: "main", x: 14.6, z: -4.25 }, 1);
    expect(from && to).toBeTruthy();
    const path = findPath(NAV_GRID, from!, to!);
    expect(path).not.toBeNull();
    expect(path?.[0]).toEqual(from);
    expect(path?.[path.length - 1]).toEqual(to);
    expect(findPath(NAV_GRID, from!, { level: "upper", x: 3, z: -1 })).toBeNull();
  });

  it("places every default spot anchor on a walkable point of its room (Requirement 11.5)", () => {
    const rooms: Record<string, (typeof STAGE_ROOM_IDS)[number]> = {
      pantry: "kitchen", junkDrawer: "kitchen", petCorner: "kitchen", hallShelf: "frontDoor", hallCloset: "frontDoor",
      chargingShelf: "livingRoom", blanketBasket: "livingRoom", bedsideTable: "bedroom", dresser: "bedroom", deskDrawer: "bedroom",
      medicineCabinet: "bathroom", underSink: "bathroom", toolWall: "garage", car: "garage", basementShelves: "basement", gardenShed: "yard",
    };
    expect(Object.keys(SPOT_ANCHORS).sort()).toEqual(Object.keys(rooms).sort());
    for (const [id, a] of Object.entries(SPOT_ANCHORS)) {
      const room = rooms[id] ?? "kitchen";
      expect(walkablePoint(levelOfRoom(room), a.x, a.z), id).toBe(true);
      expect(roomAt(levelOfRoom(room), a.x, a.z), id).toBe(room);
      expect(spotPosition(NAV_GRID, { id, room })).toMatchObject({ id, room, x: a.x, z: a.z });
    }
    // An unknown spot goes to a walkable point of its room's center area.
    expect(spotPosition(NAV_GRID, { id: "mystery", room: "garage" })?.room).toBe("garage");
  });

  it("finds the Near_Spot on the Player's Level only (Requirement 11.2)", () => {
    const spots = [
      { id: "a", room: "kitchen" as const, level: "main" as const, x: 6, z: -1 },
      { id: "b", room: "kitchen" as const, level: "main" as const, x: 6.5, z: -1 },
      { id: "c", room: "bedroom" as const, level: "upper" as const, x: 6.2, z: -1 },
    ];
    expect(nearSpot(spots, { level: "main", x: 6.4, z: -1 })).toBe("b");
    expect(nearSpot(spots, { level: "main", x: 6 + NEAR_RADIUS + 0.6, z: -1 })).toBeNull();
    expect(nearSpot(spots, { level: "upper", x: 6, z: -1 })).toBe("c");
  });
});

describe("Walker (Requirements 7.6, 8)", () => {
  const start = createWalker(stageMarkOf("kitchen"));

  it("walks right with the key, faces right and slides along walls", () => {
    let w = start;
    for (let i = 0; i < 30; i++) w = stepWalker(w, { dx: 1, dz: 0 }, 16);
    expect(w.x).toBeGreaterThan(start.x + 1);
    expect(w.heading).toBeCloseTo(Math.PI / 2, 1);
    expect(w.speed).toBeGreaterThan(0.5);
    // Pushing into the back wall diagonally still slides sideways.
    let v = createWalker({ level: "main", x: 2, z: -2.5 });
    for (let i = 0; i < 200; i++) v = stepWalker(v, { dx: 1, dz: -1 }, 16);
    expect(walkablePoint("main", v.x, v.z)).toBe(true);
    expect(v.x).toBeGreaterThan(2);
  });

  it("walks 1.6 times as far while running, and the walk cycle follows the distance", () => {
    let slow = start;
    let fast = start;
    for (let i = 0; i < 20; i++) {
      slow = stepWalker(slow, { dx: 1, dz: 0 }, 16);
      fast = stepWalker(fast, { dx: 1, dz: 0 }, 16, true);
    }
    expect((fast.x - start.x) / (slow.x - start.x)).toBeCloseTo(WALK_RUN_SCALE, 5);
    expect(WALK_RUN_SCALE).toBe(1.6);
    expect(fast.distance).toBeGreaterThan(slow.distance);
  });

  it("follows a path and drops it when a key is pressed (Requirement 8.3)", () => {
    const to = { level: "main" as const, x: 9.6, z: -1 };
    const path = findPath(NAV_GRID, { level: "main", x: start.x, z: start.z }, to) ?? [];
    let w: Walker = { ...start, path: path.slice(1) };
    for (let i = 0; i < 200 && w.path.length > 0; i++) w = stepWalker(w, { dx: 0, dz: 0 }, 16);
    expect(w.x).toBeCloseTo(9.6, 5);
    expect(roomAt("main", w.x, w.z)).toBe("frontDoor");
    const keyed = stepWalker({ ...w, path: [{ x: 6, z: -1 }] }, { dx: 0, dz: 1 }, 16);
    expect(keyed.path).toEqual([]);
  });

  it("steps 0.5 at once under reduced motion, or as far as stays walkable (Requirement 8.4)", () => {
    const one = stepOnce(start, { dx: 1, dz: 0 });
    expect(one.x - start.x).toBeCloseTo(REDUCED_STEP, 5);
    expect(one.heading).toBeCloseTo(Math.PI / 2, 10);
    let w = start;
    for (let i = 0; i < 20; i++) w = stepOnce(w, { dx: 0, dz: 1 });
    expect(walkablePoint("main", w.x, w.z)).toBe(true);
    expect(w.z).toBeLessThanOrEqual(-0.15);
  });
});
