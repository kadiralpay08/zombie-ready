import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { FLOOR_HEIGHT, ROOM_BOXES, floorWallId } from "../../../src/sim/house-layout.ts";
import { SPOT_ANCHORS } from "../../../src/sim/navigation.ts";
import { ZONE_MARGIN, walkCutaway, zoneAt, zoneBox, zoneFraming, zonesOf } from "../../../src/sim/walk-camera.ts";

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
