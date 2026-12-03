import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import {
  BASE_PITCH_DEG,
  BASE_YAW_DEG,
  CAMERA_FOV_DEG,
  cameraTargetFor,
  clampDrag,
  dprCap,
  dragAngles,
} from "../../../src/sim/camera.ts";
import { boxCenter, boxCorners, ROOM_BOXES } from "../../../src/sim/house-layout.ts";
import type { Vec3 } from "../../../src/sim/house-layout.ts";

// Largest |NDC| of the room corners on each axis, seen from the camera target.
function spread(room: (typeof STAGE_ROOM_IDS)[number], aspect: number): { x: number; y: number } {
  const { target, position } = cameraTargetFor(room, aspect);
  const f = norm(sub(target, position));
  const r = norm(cross(f, { x: 0, y: 1, z: 0 }));
  const u = cross(r, f);
  const tanV = Math.tan((CAMERA_FOV_DEG * Math.PI) / 360);
  let x = 0;
  let y = 0;
  for (const c of boxCorners(ROOM_BOXES[room])) {
    const v = sub(c, position);
    const z = dot(v, f);
    x = Math.max(x, Math.abs(dot(v, r)) / (z * tanV * aspect));
    y = Math.max(y, Math.abs(dot(v, u)) / (z * tanV));
  }
  return { x, y };
}
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a.x, a.y, a.z);
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

describe("camera target", () => {
  it("aims at the room center from 45 degrees yaw and 30 degrees pitch", () => {
    for (const room of STAGE_ROOM_IDS) {
      const { target, position } = cameraTargetFor(room, 16 / 10);
      expect(target).toEqual(boxCenter(ROOM_BOXES[room]));
      const d = sub(position, target);
      expect((Math.atan2(d.x, d.z) * 180) / Math.PI).toBeCloseTo(BASE_YAW_DEG, 9);
      expect((Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180) / Math.PI).toBeCloseTo(BASE_PITCH_DEG, 9);
    }
  });

  it("zooms so the room fills the binding dimension (Requirement 3.5)", () => {
    for (const room of STAGE_ROOM_IDS) {
      for (const aspect of [390 / 500, 1280 / 560, 1440 / 640]) {
        const s = spread(room, aspect);
        expect(Math.max(s.x, s.y)).toBeGreaterThan(0.9);
        expect(Math.max(s.x, s.y)).toBeLessThan(1);
      }
    }
  });

  it("a portrait panel moves the camera farther back than a landscape one", () => {
    const portrait = cameraTargetFor("garage", 0.5);
    const landscape = cameraTargetFor("garage", 2);
    const dist = (c: { target: Vec3; position: Vec3 }): number => Math.hypot(...Object.values(sub(c.position, c.target)));
    expect(dist(portrait)).toBeGreaterThan(dist(landscape));
  });

  it("treats a bad aspect as 1", () => {
    expect(cameraTargetFor("kitchen", Number.NaN)).toEqual(cameraTargetFor("kitchen", 1));
    expect(cameraTargetFor("kitchen", 0)).toEqual(cameraTargetFor("kitchen", 1));
  });
});

describe("drag clamp", () => {
  it("clamps yaw to 15 and pitch to 8 degrees either side", () => {
    expect(clampDrag({ yaw: 40, pitch: -20 })).toEqual({ yaw: 15, pitch: -8 });
    expect(clampDrag({ yaw: -3, pitch: 2 })).toEqual({ yaw: -3, pitch: 2 });
    expect(clampDrag({ yaw: Number.NaN, pitch: Number.POSITIVE_INFINITY })).toEqual({ yaw: 0, pitch: 8 });
  });
  it("a zero drag is the base angle", () => {
    expect(clampDrag({ yaw: -0, pitch: 0 })).toEqual({ yaw: 0, pitch: 0 });
    expect(dragAngles({ yaw: 0, pitch: 0 })).toEqual({ yaw: BASE_YAW_DEG, pitch: BASE_PITCH_DEG });
  });
});

describe("DPR cap", () => {
  it("caps at 2 above 480 px and 1.5 at 480 px or less", () => {
    expect(dprCap(3, 1280)).toBe(2);
    expect(dprCap(3, 481)).toBe(2);
    expect(dprCap(3, 480)).toBe(1.5);
    expect(dprCap(3, 390)).toBe(1.5);
    expect(dprCap(1, 390)).toBe(1);
    expect(dprCap(1.25, 1280)).toBe(1.25);
  });
  it("treats a missing pixel ratio as 1", () => {
    expect(dprCap(0, 1280)).toBe(1);
    expect(dprCap(Number.NaN, 390)).toBe(1);
  });
});
