import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { roomBox } from "../../../src/sim/house-layout.ts";
import { CAMERA_PAN_MS, ROOM_BOXES, SHADOW_MAP_NARROW, SHADOW_MAP_WIDE, shadowMapSize } from "../../../src/ui/three/constants.ts";
import { domeDirections, easeInOut, familyPosition, rainDropHeight, rainDropSeed, skyToken, stageMark, tweenProgress } from "../../../src/ui/three/kit-math.ts";

describe("3D kit constants", () => {
  it("shares the room boxes with src/sim/house-layout.ts", () => {
    for (const room of STAGE_ROOM_IDS) expect(ROOM_BOXES[room]).toBe(roomBox(room));
  });

  it("picks the shadow-map size by viewport width (Requirement 47.3)", () => {
    expect(shadowMapSize(1280)).toBe(SHADOW_MAP_WIDE);
    expect(shadowMapSize(481)).toBe(2048);
    expect(shadowMapSize(480)).toBe(SHADOW_MAP_NARROW);
    expect(shadowMapSize(390)).toBe(1024);
  });

  it("keeps the Camera_Pan at 600 ms or less (Requirement 45.3)", () => {
    expect(CAMERA_PAN_MS).toBeGreaterThan(0);
    expect(CAMERA_PAN_MS).toBeLessThanOrEqual(600);
  });
});

describe("3D kit math", () => {
  it("eases in and out from 0 to 1 without going backward", () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 10);
    let prev = 0;
    for (let i = 1; i <= 100; i++) {
      const v = easeInOut(i / 100);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    expect(easeInOut(-1)).toBe(0);
    expect(easeInOut(2)).toBe(1);
  });

  it("measures tween progress and finishes an empty tween at once", () => {
    expect(tweenProgress(100, 100, 500)).toBe(0);
    expect(tweenProgress(100, 350, 500)).toBe(0.5);
    expect(tweenProgress(100, 900, 500)).toBe(1);
    expect(tweenProgress(100, 50, 500)).toBe(0);
    expect(tweenProgress(100, 100, 0)).toBe(1);
  });

  it("puts every stage mark on its room's floor, inside the room", () => {
    for (const room of STAGE_ROOM_IDS) {
      const b = roomBox(room);
      const m = stageMark(room);
      expect(m.y).toBe(b.min.y);
      expect(m.x).toBeGreaterThan(b.min.x);
      expect(m.x).toBeLessThan(b.max.x);
      expect(m.z).toBeGreaterThan(b.min.z);
      expect(m.z).toBeLessThan(b.max.z);
    }
  });

  it("walks the family along one floor and moves it between floors at the halfway point", () => {
    const k = stageMark("kitchen");
    const g = stageMark("garage");
    expect(familyPosition("kitchen", "garage", 0)).toEqual(k);
    expect(familyPosition("kitchen", "garage", 1)).toEqual(g);
    expect(familyPosition("kitchen", "garage", 0.5).x).toBeCloseTo((k.x + g.x) / 2, 10);
    expect(familyPosition("kitchen", "bedroom", 0.49)).toEqual(k);
    expect(familyPosition("kitchen", "bedroom", 0.5)).toEqual(stageMark("bedroom"));
  });

  it("keeps rain drops inside the rain volume and makes them fall", () => {
    for (let i = 0; i < 60; i++) {
      const s = rainDropSeed(i, 7);
      for (const v of [s.u, s.w, s.phase]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(1);
      }
      expect(rainDropSeed(i, 7)).toEqual(s);
      for (const t of [0, 16, 1000, 123456]) {
        const y = rainDropHeight(s.phase, t, 9, 8);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(8);
      }
    }
    expect(rainDropHeight(0.5, 100, 9, 8)).toBeLessThan(rainDropHeight(0.5, 0, 9, 8));
  });

  it("gives deterministic unit star directions", () => {
    const dirs = domeDirections(40, 3);
    expect(dirs).toHaveLength(40);
    expect(domeDirections(40, 3)).toEqual(dirs);
    for (const d of dirs) expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 6);
  });

  it("chooses the sky token for night, storm and a lit flash", () => {
    expect(skyToken(false, 0)).toBe("scene-sky-night");
    expect(skyToken(true, 0)).toBe("scene-sky-storm");
    expect(skyToken(true, 1)).toBe("scene-lightning");
    expect(skyToken(false, 1)).toBe("scene-lightning");
  });
});
