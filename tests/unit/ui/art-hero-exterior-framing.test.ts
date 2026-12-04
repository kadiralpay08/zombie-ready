import { describe, expect, it } from "vitest";
import { exteriorCameraAt, heroCameraAt, PLOT_BOX } from "../../../src/ui/three/art/hero-camera.ts";
import { boxCorners } from "../../../src/sim/house-layout.ts";
import type { CameraTarget } from "../../../src/sim/camera.ts";
import { CAMERA_FOV_DEG } from "../../../src/sim/camera.ts";

const ASPECTS = [0.6, 0.75, 1, 1.6, 2.4];

/** The largest |x| and |y| of the plot corners in normalized device coordinates (1 is the frame edge). */
function worstExtent({ position, target }: CameraTarget, aspect: number): number {
  const f = { x: target.x - position.x, y: target.y - position.y, z: target.z - position.z };
  const fl = Math.hypot(f.x, f.y, f.z);
  const forward = { x: f.x / fl, y: f.y / fl, z: f.z / fl };
  const right0 = { x: forward.z, y: 0, z: -forward.x };
  const rl = Math.hypot(right0.x, right0.z);
  const right = { x: right0.x / rl, y: 0, z: right0.z / rl };
  const up = {
    x: right.y * forward.z - right.z * forward.y,
    y: right.z * forward.x - right.x * forward.z,
    z: right.x * forward.y - right.y * forward.x,
  };
  const tanV = Math.tan((CAMERA_FOV_DEG * Math.PI) / 360);
  const tanH = tanV * aspect;
  let worst = 0;
  for (const c of boxCorners(PLOT_BOX)) {
    const rel = { x: c.x - position.x, y: c.y - position.y, z: c.z - position.z };
    const depth = rel.x * forward.x + rel.y * forward.y + rel.z * forward.z;
    expect(depth, "corner in front of the camera").toBeGreaterThan(0);
    const x = (rel.x * right.x + rel.y * right.y + rel.z * right.z) / (depth * tanH);
    const y = (rel.x * up.x + rel.y * up.y + rel.z * up.z) / (depth * tanV);
    worst = Math.max(worst, Math.abs(x), Math.abs(y));
  }
  return worst;
}

describe("Hero and exterior framing for any aspect", () => {
  it("the hero view keeps the whole plot in the frame at every sway yaw", () => {
    for (const aspect of ASPECTS) {
      for (let t = 0; t <= 70_000; t += 7_000) {
        expect(worstExtent(heroCameraAt(t, aspect, false), aspect), `hero aspect ${aspect} at ${t} ms`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("the exterior view keeps the whole plot in the frame for each aspect", () => {
    for (const aspect of ASPECTS) {
      expect(worstExtent(exteriorCameraAt(aspect), aspect), `exterior aspect ${aspect}`).toBeLessThanOrEqual(1);
    }
  });

  it("the exterior view pulls back for narrow aspects and keeps its direction", () => {
    const wide = exteriorCameraAt(2.4);
    const narrow = exteriorCameraAt(0.6);
    const dist = (c: CameraTarget): number => Math.hypot(c.position.x - c.target.x, c.position.y - c.target.y, c.position.z - c.target.z);
    expect(dist(narrow)).toBeGreaterThan(dist(wide));
    const dir = (c: CameraTarget): number[] => {
      const d = dist(c);
      return [(c.position.x - c.target.x) / d, (c.position.y - c.target.y) / d, (c.position.z - c.target.z) / d];
    };
    dir(narrow).forEach((v, i) => expect(v).toBeCloseTo(dir(wide)[i] ?? 0, 9));
  });
});
