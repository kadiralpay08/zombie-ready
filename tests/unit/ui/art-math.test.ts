import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { roomBox } from "../../../src/sim/house-layout.ts";
import { ROOM_PROPS } from "../../../src/sim/room-props.ts";
import { AO_MIN, aoFactor, rectDistance } from "../../../src/ui/three/art/ao.ts";
import { BAT_LOOP, FLICKER_MAX, FLICKER_MIN, batPose, cloudOffset, flicker, sagPoints, scatter, seededRandom } from "../../../src/ui/three/art/art-math.ts";
import { PROP_FOOTPRINTS, familyClearZone, rectsOverlap } from "../../../src/ui/three/art/footprints.ts";
import { stageMark } from "../../../src/ui/three/kit-math.ts";

// Art-pass task 1.3: Baked_AO, footprints and the small art helpers.
const kitchen = roomBox("kitchen");

describe("Baked_AO", () => {
  it("is 1 in the open middle of a room and darker toward the floor, the walls and the corners", () => {
    const mid = aoFactor({ x: 6.5, y: 1.5, z: -2.5 }, kitchen);
    expect(mid).toBeGreaterThan(0.97);
    const nearFloor = aoFactor({ x: 6.5, y: 0.1, z: -2.5 }, kitchen);
    const nearBack = aoFactor({ x: 6.5, y: 1.5, z: -4.9 }, kitchen);
    const corner = aoFactor({ x: 4.6, y: 0.1, z: -4.9 }, kitchen);
    expect(nearFloor).toBeLessThan(mid);
    expect(nearBack).toBeLessThan(mid);
    expect(corner).toBeLessThan(Math.min(nearFloor, nearBack));
    expect(corner).toBeGreaterThanOrEqual(AO_MIN);
  });

  it("does not darken a wall as a whole: a point on the back wall is lit like the room middle at mid height", () => {
    const onWall = aoFactor({ x: 6.5, y: 1.5, z: kitchen.min.z }, kitchen);
    expect(onWall).toBeGreaterThan(0.95);
  });

  it("puts a contact shadow on the floor under and next to a footprint", () => {
    const table = PROP_FOOTPRINTS.table;
    const under = aoFactor({ x: 6.4, y: 0, z: -2.6 }, kitchen, table);
    const beside = aoFactor({ x: 6.4, y: 0, z: -1.9 }, kitchen, table);
    const far = aoFactor({ x: 6.4, y: 0, z: -0.6 }, kitchen, table);
    expect(under).toBeLessThan(beside);
    expect(beside).toBeLessThan(far);
    // Above the floor there is no contact shadow.
    expect(aoFactor({ x: 6.4, y: 0.5, z: -2.6 }, kitchen, table)).toBeCloseTo(aoFactor({ x: 6.4, y: 0.5, z: -2.6 }, kitchen), 9);
  });

  it("uses only floor and footprint terms without walls (the yard)", () => {
    const yard = roomBox("yard");
    expect(aoFactor({ x: yard.min.x + 0.05, y: 2.5, z: yard.min.z + 0.05 }, yard, [], { walls: false })).toBeGreaterThan(0.999);
    expect(aoFactor({ x: yard.min.x + 0.05, y: 2.5, z: yard.min.z + 0.05 }, yard)).toBeLessThan(0.95);
  });

  it("measures the distance to a rectangle", () => {
    const r = { x0: 0, z0: 0, x1: 1, z1: 1 };
    expect(rectDistance(0.5, 0.5, r)).toBe(0);
    expect(rectDistance(2, 0.5, r)).toBe(1);
    expect(rectDistance(2, 2, r)).toBeCloseTo(Math.SQRT2, 9);
  });
});

describe("footprints", () => {
  it("lists every Prop", () => {
    for (const room of STAGE_ROOM_IDS) for (const prop of ROOM_PROPS[room]) expect(PROP_FOOTPRINTS[prop], prop).toBeDefined();
  });

  it("keeps the family's stage mark inside its clear zone in every room", () => {
    for (const room of STAGE_ROOM_IDS) {
      const m = stageMark(room);
      const z = familyClearZone(room);
      expect(m.x > z.x0 && m.x < z.x1 && m.z > z.z0 && m.z < z.z1, room).toBe(true);
    }
  });

  it("detects overlapping rectangles", () => {
    expect(rectsOverlap({ x0: 0, z0: 0, x1: 1, z1: 1 }, { x0: 0.5, z0: 0.5, x1: 2, z1: 2 })).toBe(true);
    expect(rectsOverlap({ x0: 0, z0: 0, x1: 1, z1: 1 }, { x0: 1, z0: 0, x1: 2, z1: 1 })).toBe(false);
  });
});

describe("art helpers", () => {
  it("scatters the same points for the same seed and avoids the given rectangles", () => {
    const area = { x0: 0, z0: 0, x1: 10, z1: 10 };
    const avoid = [{ x0: 4, z0: 4, x1: 6, z1: 6 }];
    const a = scatter(60, 42, area, avoid, 0.2);
    expect(a).toEqual(scatter(60, 42, area, avoid, 0.2));
    expect(a.length).toBe(60);
    for (const p of a) {
      expect(p.x >= 3.8 && p.x <= 6.2 && p.z >= 3.8 && p.z <= 6.2).toBe(false);
      expect(p.scale).toBeGreaterThanOrEqual(0.7);
      expect(p.scale).toBeLessThan(1.3);
    }
    const r = seededRandom(1);
    expect(r()).not.toBe(r());
  });

  it("hangs a string-light line with its lowest point in the middle", () => {
    const pts = sagPoints({ x: 0, y: 2, z: 0 }, { x: 4, y: 2, z: 0 }, 9, 0.3);
    expect(pts).toHaveLength(9);
    expect(pts[0]?.y).toBeCloseTo(2, 9);
    expect(pts[8]?.y).toBeCloseTo(2, 9);
    expect(pts[4]?.y).toBeCloseTo(1.7, 9);
  });

  it("flickers within its range", () => {
    for (let t = 0; t < 20000; t += 37) {
      const f = flicker(t, 3);
      expect(f).toBeGreaterThanOrEqual(FLICKER_MIN);
      expect(f).toBeLessThanOrEqual(FLICKER_MAX);
    }
    expect(flicker(Number.NaN)).toBe(flicker(0));
  });

  it("wraps cloud drift within the span", () => {
    for (let t = 0; t < 600000; t += 7919) {
      const x = cloudOffset(2, t, 0.4, 80);
      expect(x).toBeGreaterThanOrEqual(-40);
      expect(x).toBeLessThan(40);
    }
    expect(cloudOffset(0, 1000, 1, 0)).toBe(0);
  });

  it("keeps the bats above the roof with a gentle flap", () => {
    for (let i = 0; i < 4; i++) {
      for (let t = 0; t < 60000; t += 997) {
        const p = batPose(i, t);
        expect(p.y).toBeGreaterThan(BAT_LOOP.y - 0.5);
        expect(p.flap).toBeGreaterThanOrEqual(0.55);
        expect(p.flap).toBeLessThanOrEqual(1);
      }
    }
  });
});
