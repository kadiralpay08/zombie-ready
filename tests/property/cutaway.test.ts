import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { STAGE_ROOM_IDS } from "../../src/data/loaders/room-map.loader.ts";
import { CAMERA_FOV_DEG, CAMERA_NEAR, cameraTargetFor } from "../../src/sim/camera.ts";
import { LIFTABLE_WALLS, boxCorners, cutawayFor, floorWallId } from "../../src/sim/house-layout.ts";
import type { RoomBox, Vec3 } from "../../src/sim/house-layout.ts";
import { PROP_BOXES, propsOf } from "../../src/sim/room-props.ts";

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a.x, a.y, a.z);
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

/**
 * Independent check of "the segment runs through the box": sample the open segment densely and
 * look for a point strictly inside the box. Conservative (it can miss a graze), so it may only
 * find walls the Cutaway must list, never walls it must not.
 */
function sampledHit(a: Vec3, b: Vec3, box: RoomBox): boolean {
  const steps = 400;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    const inside = (k: "x" | "y" | "z"): boolean => p[k] > box.min[k] + 1e-6 && p[k] < box.max[k] - 1e-6;
    if (inside("x") && inside("y") && inside("z")) return true;
  }
  return false;
}

describe("cutaway sightlines", () => {
  // Feature: showtime, Property 36: The Cutaway clears every Prop sightline and the camera frames every Prop
  // For all Stage_Rooms and aspect ratios from 0.4 to 3, every Liftable_Wall whose box intersects a
  // segment from the camera position of cameraTargetFor(room, aspect) to a corner of a Prop box of
  // the room is in cutawayFor(room, aspect); no listed wall is the focused room's own floor slab or
  // back wall; the list is sorted and the same for the same input; and every Prop corner projects
  // inside the camera frustum.
  // **Validates: Requirements 42.12, 42.13, 55.19**
  it("Property 36: lists every wall on a Prop sightline and frames every Prop", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...STAGE_ROOM_IDS),
        fc.double({ min: 0.4, max: 3, noNaN: true, noDefaultInfinity: true }),
        (room, aspect) => {
          const lifted = cutawayFor(room, aspect);
          expect(cutawayFor(room, aspect)).toEqual(lifted);
          expect([...lifted].sort()).toEqual(lifted);
          expect(new Set(lifted).size).toBe(lifted.length);
          expect(lifted).not.toContain(floorWallId(room));
          const known = new Set(LIFTABLE_WALLS.map((w) => w.id));
          for (const id of lifted) expect(known.has(id), id).toBe(true);

          const cam = cameraTargetFor(room, aspect);
          const forward = norm(sub(cam.target, cam.position));
          const right = norm(cross(forward, { x: 0, y: 1, z: 0 }));
          const up = cross(right, forward);
          const tanV = Math.tan((CAMERA_FOV_DEG * Math.PI) / 360);
          const tanH = tanV * aspect;
          for (const prop of propsOf(room)) {
            for (const corner of boxCorners(PROP_BOXES[prop])) {
              for (const wall of LIFTABLE_WALLS) {
                if (wall.id === floorWallId(room)) continue;
                if (sampledHit(cam.position, corner, wall.box)) expect(lifted, `${room} ${aspect} ${prop} -> ${wall.id}`).toContain(wall.id);
              }
              const v = sub(corner, cam.position);
              const depth = dot(v, forward);
              expect(depth).toBeGreaterThan(CAMERA_NEAR);
              expect(Math.abs(dot(v, right) / (depth * tanH))).toBeLessThanOrEqual(1);
              expect(Math.abs(dot(v, up) / (depth * tanV))).toBeLessThanOrEqual(1);
            }
          }
        },
      ),
      { numRuns: 120 },
    );
  }, 120_000);
});
