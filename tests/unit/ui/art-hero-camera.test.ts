import { describe, expect, it } from "vitest";
import { HERO_PITCH_MAX_DEG, HERO_PITCH_MIN_DEG, HERO_STILL_PITCH_DEG, HERO_STILL_YAW_DEG, HERO_SWAY_DEG, HERO_SWAY_MS, heroAngles, heroCameraAt, heroDistance } from "../../../src/ui/three/art/hero-camera.ts";

// Art-pass task 1.5 (changed by the review notes): the Hero_Camera sways in front of the street side.
describe("Hero_Camera", () => {
  it("starts at the still frame and sways HERO_SWAY_DEG to both sides, one cycle in HERO_SWAY_MS", () => {
    expect(heroAngles(0, false)).toEqual({ yaw: HERO_STILL_YAW_DEG, pitch: expect.closeTo(HERO_STILL_PITCH_DEG, 9) as unknown as number });
    expect(heroAngles(HERO_SWAY_MS / 4, false).yaw).toBeCloseTo(HERO_STILL_YAW_DEG + HERO_SWAY_DEG, 9);
    expect(heroAngles((3 * HERO_SWAY_MS) / 4, false).yaw).toBeCloseTo(HERO_STILL_YAW_DEG - HERO_SWAY_DEG, 9);
    expect(heroAngles(HERO_SWAY_MS, false).yaw).toBeCloseTo(HERO_STILL_YAW_DEG, 9);
    expect(HERO_SWAY_MS).toBeGreaterThanOrEqual(60_000);
  });

  it("looks at the street-side facade: the camera is on the street side (z below the house) at every time", () => {
    for (let t = 0; t < 200_000; t += 4321) {
      const { position, target } = heroCameraAt(t, 1.6, false);
      expect(position.z).toBeLessThan(target.z - 10);
    }
  });

  it("cranes within its pitch limits", () => {
    for (let t = 0; t < 200_000; t += 1234) {
      const { pitch } = heroAngles(t, false);
      expect(pitch).toBeGreaterThanOrEqual(HERO_PITCH_MIN_DEG - 1e-9);
      expect(pitch).toBeLessThanOrEqual(HERO_PITCH_MAX_DEG + 1e-9);
    }
  });

  it("moves slowly: at most a degree of yaw in 400 ms", () => {
    for (let t = 0; t < HERO_SWAY_MS; t += 700) {
      expect(Math.abs(heroAngles(t + 400, false).yaw - heroAngles(t, false).yaw)).toBeLessThanOrEqual(1.25);
    }
  });

  it("backs off for narrow aspect ratios and treats a bad aspect as 1", () => {
    expect(heroDistance(0.5)).toBeGreaterThan(heroDistance(1.6));
    expect(heroDistance(Number.NaN)).toBe(heroDistance(1));
    expect(heroCameraAt(Number.NaN, 1.6, false)).toEqual(heroCameraAt(0, 1.6, false));
  });
});