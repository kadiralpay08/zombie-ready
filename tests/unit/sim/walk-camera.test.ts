import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { FLOOR_HEIGHT, ROOM_BOXES, floorWallId } from "../../../src/sim/house-layout.ts";
import { SPOT_ANCHORS } from "../../../src/sim/navigation.ts";
import { FOLLOW_YAW_EDGE_DEG, SmoothValue, ZONE_MARGIN, followEyeInto, followGoalInto, followYawDeg, newFollowGoal, walkCutaway, zoneAt, zoneBox, zoneFraming, zonesOf } from "../../../src/sim/walk-camera.ts";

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