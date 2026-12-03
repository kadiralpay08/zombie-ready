import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { STAGE_ROOM_IDS } from "../../src/data/loaders/room-map.loader.ts";
import { BASE_PITCH_DEG, BASE_YAW_DEG, CAMERA_FOV_DEG, CAMERA_NEAR, cameraTargetFor } from "../../src/sim/camera.ts";
import { boxCorners, ROOM_BOXES } from "../../src/sim/house-layout.ts";
import type { Vec3 } from "../../src/sim/house-layout.ts";

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a.x, a.y, a.z);
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

describe("camera target", () => {
  // Feature: showtime, Property 25: Camera target frames every room for every aspect
  // For all Stage_Rooms and aspect ratios from 0.4 to 3, cameraTargetFor returns the same target for
  // the same input and frames the room's bounding box completely inside the view.
  // **Validates: Requirements 45.1, 45.2, 55.1**
  it("Property 25: frames every room for every aspect from 0.4 to 3", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...STAGE_ROOM_IDS),
        fc.double({ min: 0.4, max: 3, noNaN: true, noDefaultInfinity: true }),
        (room, aspect) => {
          const cam = cameraTargetFor(room, aspect);
          expect(cameraTargetFor(room, aspect)).toEqual(cam);

          // Independent look-at projection from the returned position toward the returned target.
          const forward = norm(sub(cam.target, cam.position));
          const right = norm(cross(forward, { x: 0, y: 1, z: 0 }));
          const up = cross(right, forward);
          const back = sub(cam.position, cam.target);
          expect((Math.atan2(back.x, back.z) * 180) / Math.PI).toBeCloseTo(BASE_YAW_DEG, 6);
          expect((Math.atan2(back.y, Math.hypot(back.x, back.z)) * 180) / Math.PI).toBeCloseTo(BASE_PITCH_DEG, 6);

          const tanV = Math.tan((CAMERA_FOV_DEG * Math.PI) / 360);
          const tanH = tanV * aspect;
          for (const corner of boxCorners(ROOM_BOXES[room])) {
            const v = sub(corner, cam.position);
            const depth = dot(v, forward);
            expect(depth).toBeGreaterThan(CAMERA_NEAR);
            expect(Math.abs(dot(v, right) / (depth * tanH))).toBeLessThanOrEqual(1);
            expect(Math.abs(dot(v, up) / (depth * tanV))).toBeLessThanOrEqual(1);
          }
        },
      ),
      { numRuns: 300 },
    );
  });
});
