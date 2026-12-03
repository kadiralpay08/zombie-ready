import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { BASE_PITCH_DEG, BASE_YAW_DEG, clampDrag, dragAngles } from "../../src/sim/camera.ts";

const angle = fc.oneof(fc.double({ noNaN: false }), fc.double({ min: -40, max: 40, noNaN: true }));

describe("drag clamp", () => {
  // Feature: showtime, Property 26: Drag clamp is bounded and idempotent
  // For all drags, clampDrag keeps yaw within 15 degrees and pitch within 8 degrees of the base
  // angle, returns the base angle for a zero drag, and is idempotent.
  // **Validates: Requirements 45.5, 55.1**
  it("Property 26: bounded, idempotent, and zero drag gives the base angle", () => {
    fc.assert(
      fc.property(angle, angle, (yaw, pitch) => {
        const c = clampDrag({ yaw, pitch });
        expect(Math.abs(c.yaw)).toBeLessThanOrEqual(15);
        expect(Math.abs(c.pitch)).toBeLessThanOrEqual(8);
        expect(clampDrag(c)).toEqual(c);
        const a = dragAngles({ yaw, pitch });
        expect(Math.abs(a.yaw - BASE_YAW_DEG)).toBeLessThanOrEqual(15);
        expect(Math.abs(a.pitch - BASE_PITCH_DEG)).toBeLessThanOrEqual(8);
      }),
      { numRuns: 300 },
    );
    for (const zero of [0, -0]) {
      expect(clampDrag({ yaw: zero, pitch: zero })).toEqual({ yaw: 0, pitch: 0 });
      expect(dragAngles({ yaw: zero, pitch: zero })).toEqual({ yaw: BASE_YAW_DEG, pitch: BASE_PITCH_DEG });
    }
  });
});
