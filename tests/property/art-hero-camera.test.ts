import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CAMERA_FOV_DEG } from "../../src/sim/camera.ts";
import { boxCorners } from "../../src/sim/house-layout.ts";
import type { Vec3 } from "../../src/sim/house-layout.ts";
import { PLOT_BOX, cameraBasis, heroCameraAt } from "../../src/ui/three/art/hero-camera.ts";

const RUNS = { numRuns: 300 };
const time = fc.double({ min: 0, max: 1e8, noNaN: true });
const aspect = fc.double({ min: 0.4, max: 3, noNaN: true });
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const tanV = Math.tan((CAMERA_FOV_DEG * Math.PI) / 180 / 2);

describe("Hero_Camera", () => {
  // Feature: art-pass, Property 6: the hero camera keeps the whole plot in view
  // For all times, aspect ratios from 0.4 to 3 and both motion settings, every corner of the
  // plot box lies in front of the camera and inside its horizontal and vertical field of view,
  // the camera is outside the plot and above the neighbor rooftops.
  // **Validates: Requirements 11.1, 11.3**
  it("Property 6: frames the plot from outside and above the rooftops", () => {
    fc.assert(
      fc.property(time, aspect, fc.boolean(), (t, a, reduced) => {
        const { position, target } = heroCameraAt(t, a, reduced);
        const { forward, right, up } = cameraBasis(sub(position, target));
        for (const c of boxCorners(PLOT_BOX)) {
          const rel = sub(c, position);
          const depth = dot(rel, forward);
          expect(depth).toBeGreaterThan(0);
          expect(Math.abs(dot(rel, right)) / depth).toBeLessThanOrEqual(tanV * a + 1e-9);
          expect(Math.abs(dot(rel, up)) / depth).toBeLessThanOrEqual(tanV + 1e-9);
        }
        const inside = position.x > PLOT_BOX.min.x && position.x < PLOT_BOX.max.x && position.y > PLOT_BOX.min.y && position.y < PLOT_BOX.max.y && position.z > PLOT_BOX.min.z && position.z < PLOT_BOX.max.z;
        expect(inside).toBe(false);
        expect(position.y).toBeGreaterThan(4);
      }),
      RUNS,
    );
  });

  // Feature: art-pass, Property 7: reduced motion gives one still frame
  // For all pairs of times and every aspect ratio, the reduced-motion hero camera is the same.
  // **Validates: Requirements 11.2**
  it("Property 7: the reduced-motion frame does not depend on time", () => {
    fc.assert(
      fc.property(time, time, aspect, (t1, t2, a) => {
        expect(heroCameraAt(t1, a, true)).toEqual(heroCameraAt(t2, a, true));
      }),
      RUNS,
    );
  });
});
