import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { FLOOR_HEIGHT, LIFTABLE_WALLS, ROOM_BOXES, floorWallId } from "../../../src/sim/house-layout.ts";
import { SPOT_ANCHORS } from "../../../src/sim/navigation.ts";
import { FOLLOW_YAW_EDGE_DEG, SmoothValue, WallLifter, ZONE_MARGIN, followEyeInto, followGoalInto, followYawDeg, newFollowGoal, walkCutaway, zoneAt, zoneBox, zoneFraming, zonesOf } from "../../../src/sim/walk-camera.ts";

describe("Camera_Zones (round 3 Requirement 24)", () => {
  it("gives every room one or two zones that cover its width", () => {
    for (const room of STAGE_ROOM_IDS) {
      const zones = zonesOf(room);
      expect([1, 2]).toContain(zones.length);
      const b = ROOM_BOXES[room];
      expect(zones[0]?.x0).toBe(b.min.x);
      expect(zones[zones.length - 1]?.x1).toBe(b.max.x);
    }
  });

  it("changes zone only a margin past the border", () => {
    const [left, right] = zonesOf("basement");
    if (!left || !right) throw new Error("basement needs two zones");
    expect(zoneAt("basement", left.x1 + ZONE_MARGIN / 2, left)).toBe(left);
    expect(zoneAt("basement", left.x1 + ZONE_MARGIN + 0.01, left).id).toBe(right.id);
    expect(zoneAt("basement", right.x0 - ZONE_MARGIN / 2, right)).toBe(right);
    expect(zoneAt("basement", right.x0 - ZONE_MARGIN - 0.01, right).id).toBe(left.id);
  });

  it("frames the whole zone box, with its spots, in the view for narrow and wide panels", () => {
    for (const aspect of [0.46, 1, 1.6]) {
      for (const room of STAGE_ROOM_IDS) {
        for (const zone of zonesOf(room)) {
          const spots = Object.values(SPOT_ANCHORS).filter((s) => s.x >= zone.x0 && s.x < zone.x1);
          const f = zoneFraming(zone, aspect, spots);
          expect(Number.isFinite(f.position.x + f.position.y + f.position.z)).toBe(true);
          expect(f.position.y).toBeGreaterThan(f.target.y);
          expect(f.position.z).toBeGreaterThan(zoneBox(zone).max.z);
        }
      }
    }
  });

  it("lifts a wall between the camera and the Player, never the room's own floor group", () => {
    const f = zoneFraming(zonesOf("kitchen")[0]!, 1.6);
    const player = { x: 5, y: 0.9, z: -2 };
    const base = walkCutaway("kitchen", f.position, [], 1.6);
    const lifted = walkCutaway("kitchen", f.position, [player], 1.6);
    expect(lifted).not.toContain(floorWallId("kitchen"));
    for (const id of base) expect(lifted).toContain(id);
    expect([...lifted]).toEqual([...lifted].sort());
  });

  it("lifts the right partition when the camera looks across it", () => {
    const eye = { x: 30, y: 4, z: 6 };
    const lifted = walkCutaway("livingRoom", eye, [{ x: 2, y: 0.9, z: -2 }], 1.6);
    expect(lifted.some((id) => id.startsWith("partition:livingRoom|kitchen"))).toBe(true);
  });
});

describe("Camera_Zones properties", () => {
  it("zoneAt always returns a zone of the room, and is stable for x inside it", () => {
    fc.assert(
      fc.property(fc.constantFrom(...STAGE_ROOM_IDS), fc.double({ min: -2, max: 25, noNaN: true }), (room, x) => {
        const z = zoneAt(room, x);
        expect(zonesOf(room).map((q) => q.id)).toContain(z.id);
        expect(zoneAt(room, x, z).id).toBe(z.id);
      }),
    );
  });

  it("zone boxes stay inside the room and above its floor", () => {
    fc.assert(
      fc.property(fc.constantFrom(...STAGE_ROOM_IDS), fc.double({ min: 0, max: 22, noNaN: true }), (room, sx) => {
        for (const zone of zonesOf(room)) {
          const b = zoneBox(zone, [{ x: sx, z: -2 }]);
          const r = ROOM_BOXES[room];
          expect(b.min.x).toBeGreaterThanOrEqual(r.min.x);
          expect(b.max.x).toBeLessThanOrEqual(r.max.x);
          expect(b.min.y).toBe(r.min.y);
          expect(b.max.y - b.min.y).toBeLessThan(FLOOR_HEIGHT);
        }
      }),
    );
  });
});

describe("the continuous follow (game camera)", () => {
  it("swings the yaw from +35 at the left edge of a room to -35 at its right edge, 0 in the middle", () => {
    for (const room of STAGE_ROOM_IDS) {
      const b = ROOM_BOXES[room];
      expect(followYawDeg(room, b.min.x)).toBeCloseTo(FOLLOW_YAW_EDGE_DEG, 6);
      expect(followYawDeg(room, b.max.x)).toBeCloseTo(-FOLLOW_YAW_EDGE_DEG, 6);
      expect(followYawDeg(room, (b.min.x + b.max.x) / 2)).toBeCloseTo(0, 6);
      expect(followYawDeg(room, b.min.x - 3)).toBeCloseTo(FOLLOW_YAW_EDGE_DEG, 6);
    }
  });

  it("never turns back while the Player walks right, and is the same sign as the walk is long", () => {
    fc.assert(
      fc.property(fc.constantFrom(...STAGE_ROOM_IDS), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (room, p, q) => {
        const b = ROOM_BOXES[room];
        const [lo, hi] = p <= q ? [p, q] : [q, p];
        expect(followYawDeg(room, b.min.x + hi * (b.max.x - b.min.x))).toBeLessThanOrEqual(followYawDeg(room, b.min.x + lo * (b.max.x - b.min.x)) + 1e-9);
      }),
    );
  });

  it("follows the Player: the look-at point slides with x and stays inside the room", () => {
    const goal = newFollowGoal();
    for (const room of STAGE_ROOM_IDS) {
      const b = ROOM_BOXES[room];
      let last = -Infinity;
      for (let i = 0; i <= 20; i++) {
        const x = b.min.x + ((b.max.x - b.min.x) * i) / 20;
        followGoalInto(goal, room, x, 1.6);
        expect(goal.tx).toBeGreaterThanOrEqual(b.min.x);
        expect(goal.tx).toBeLessThanOrEqual(b.max.x);
        expect(goal.tx).toBeGreaterThanOrEqual(last - 1e-9);
        last = goal.tx;
        expect(goal.ty).toBeGreaterThan(b.min.y);
        expect(goal.distance).toBeGreaterThan(0);
      }
    }
  });

  it("puts the eye in front of and above the target for every yaw, nudge and aspect", () => {
    const goal = newFollowGoal();
    const eye = { x: 0, y: 0, z: 0 };
    fc.assert(
      fc.property(fc.constantFrom(...STAGE_ROOM_IDS), fc.double({ min: -2, max: 25, noNaN: true }), fc.constantFrom(-45, 0, 45), fc.constantFrom(0.46, 1, 1.6), (room, x, nudge, aspect) => {
        followGoalInto(goal, room, x, aspect, nudge);
        followEyeInto(eye, goal.tx, goal.ty, goal.tz, goal.yawDeg, goal.distance);
        expect(Number.isFinite(eye.x + eye.y + eye.z)).toBe(true);
        expect(eye.y).toBeGreaterThan(goal.ty);
        expect(eye.z).toBeGreaterThan(goal.tz);
      }),
    );
  });

  it("critically damps: reaches the goal in about a second with no overshoot", () => {
    const s = new SmoothValue(0);
    let max = 0;
    for (let i = 0; i < 60; i++) max = Math.max(max, s.step(10, 0.3, 1000 / 60));
    expect(max).toBeLessThanOrEqual(10 + 1e-9);
    expect(s.value).toBeGreaterThan(9.5);
    for (let i = 0; i < 120; i++) s.step(10, 0.3, 1000 / 60);
    expect(s.settledAt(10, 0.01)).toBe(true);
  });

  it("a hard 70 degree swing at a doorway is eased, not a cut", () => {
    const yaw = new SmoothValue(-FOLLOW_YAW_EDGE_DEG);
    const first = yaw.step(FOLLOW_YAW_EDGE_DEG, 0.4, 1000 / 60);
    expect(first).toBeLessThan(-FOLLOW_YAW_EDGE_DEG + 5);
  });
});

describe("walls follow the view (WallLifter)", () => {
  const lift = (room: "livingRoom" | "kitchen" | "bedroom", eye: { x: number; y: number; z: number }, p: { x: number; y: number; z: number }): readonly string[] => {
    const l = new WallLifter();
    l.addPoint(p.x, p.y, p.z);
    return l.compute(room, 1.6, eye.x, eye.y, eye.z);
  };
  const livingPlayer = { x: 3.5, y: 0.1, z: -3 };
  const kitchenPlayer = { x: 6, y: 0.1, z: -3 };

  it("hides the outside left wall when the view swings to the left of the house, and shows it when the camera is inside", () => {
    expect(lift("livingRoom", { x: -3, y: 4, z: 1.5 }, livingPlayer)).toContain("outer:livingRoom:left");
    expect(lift("livingRoom", { x: 8, y: 6, z: 6 }, livingPlayer)).not.toContain("outer:livingRoom:left");
  });

  it("hides the partition on the left of a room when the camera swings behind it, and shows it from the right", () => {
    expect(lift("kitchen", { x: -3, y: 4, z: 1.5 }, kitchenPlayer)).toContain("partition:livingRoom|kitchen");
    expect(lift("kitchen", { x: 9, y: 5, z: 5 }, kitchenPlayer)).not.toContain("partition:livingRoom|kitchen");
  });

  it("never hides the floor group of the room the Player is in", () => {
    for (const eye of [{ x: -3, y: 4, z: 1.5 }, { x: 12, y: 6, z: 6 }, { x: 2, y: -1, z: 6 }]) expect(lift("livingRoom", eye, livingPlayer)).not.toContain(floorWallId("livingRoom"));
  });

  it("returns the same array while the set of hidden walls does not change, and a new one when it does", () => {
    const l = new WallLifter();
    l.addPoint(3.5, 0.1, -3);
    const a = l.compute("livingRoom", 1.6, -3, 4, 1.5);
    const b = l.compute("livingRoom", 1.6, -3.1, 4, 1.5);
    expect(b).toBe(a);
    const c = l.compute("livingRoom", 1.6, 8, 6, 6);
    expect(c).not.toBe(a);
    expect(c).not.toContain("outer:livingRoom:left");
  });

  it("matches walkCutaway and returns sorted ids", () => {
    const eye = { x: -3, y: 4, z: 1.5 };
    expect(lift("livingRoom", eye, livingPlayer)).toEqual(walkCutaway("livingRoom", eye, [livingPlayer], 1.6));
    const ids = lift("livingRoom", { x: 12, y: 6, z: 6 }, livingPlayer);
    expect([...ids]).toEqual([...ids].sort());
  });

  it("gives the living room and the bedroom their own outside left walls and the basement none", () => {
    expect(LIFTABLE_WALLS.map((w) => w.id)).toEqual(expect.arrayContaining(["outer:livingRoom:left", "outer:bedroom:left"]));
    expect(LIFTABLE_WALLS.map((w) => w.id)).not.toContain("outer:basement:left");
  });
});
describe("room exits", () => {
  it("lists the doorways of a room on each side", async () => {
    const { roomExits, nearbyExitWalls, EXIT_NEAR_RADIUS } = await import("../../../src/sim/walk-camera.ts");
    const kitchen = roomExits("kitchen");
    expect(kitchen.length).toBeGreaterThanOrEqual(1);
    expect(roomExits("frontDoor").length).toBe(2);
    expect(roomExits("basement")).toEqual([]);
    for (const e of roomExits("frontDoor")) {
      const near = nearbyExitWalls("frontDoor", e.doorX, e.doorZ);
      expect(near).toContain(e.wall);
      expect(nearbyExitWalls("frontDoor", e.doorX, e.doorZ - EXIT_NEAR_RADIUS - 5)).not.toContain(e.wall);
    }
  });

  it("keeps a doorway wall shown even when the sightline would hide it", async () => {
    const { WallLifter, roomExits } = await import("../../../src/sim/walk-camera.ts");
    const lifter = new WallLifter();
    const exit = roomExits("frontDoor")[0];
    if (!exit) throw new Error("no exit");
    lifter.clearPoints();
    lifter.addPoint(exit.doorX + 2, 0.5, -1);
    const hidden = lifter.compute("frontDoor", 1.6, 12, 6, 8);
    lifter.keepVisible([exit.wall]);
    const kept = lifter.compute("frontDoor", 1.6, 12, 6, 8);
    expect(kept).not.toContain(exit.wall);
    expect(hidden.length).toBeGreaterThanOrEqual(kept.length);
  });
});
