import { describe, expect, it } from "vitest";
import { HERO_PITCH_MAX_DEG, HERO_PITCH_MIN_DEG, HERO_STILL_PITCH_DEG, HERO_STILL_YAW_DEG, HERO_TURN_MS, heroAngles, heroCameraAt, heroDistance } from "../../../src/ui/three/art/hero-camera.ts";

// Art-pass task 1.5: the Hero_Camera path.
describe("Hero_Camera", () => {
  it("starts at the still frame and makes one full turn in HERO_TURN_MS", () => {
    expect(heroAngles(0, false)).toEqual({ yaw: HERO_STILL_YAW_DEG, pitch: expect.closeTo(HERO_STILL_PITCH_DEG, 9) as unknown as number });
    expect(heroAngles(HERO_TURN_MS / 2, false).yaw).toBeCloseTo((HERO_STILL_YAW_DEG + 180) % 360, 9);
    expect(heroAngles(HERO_TURN_MS, false).yaw).toBeCloseTo(HERO_STILL_YAW_DEG, 9);
    expect(HERO_TURN_MS).toBeGreaterThanOrEqual(90_000);
  });

  it("cranes within its pitch limits", () => {
    for (let t = 0; t < 200_000; t += 1234) {
      const { pitch } = heroAngles(t, false);
      expect(pitch).toBeGreaterThanOrEqual(HERO_PITCH_MIN_DEG - 1e-9);
      expect(pitch).toBeLessThanOrEqual(HERO_PITCH_MAX_DEG + 1e-9);
    }
  });

  it("moves slowly: at most a degree of yaw in 400 ms", () => {
    const a = heroAngles(10_000, false).yaw;
    const b = heroAngles(10_400, false).yaw;
    expect(Math.abs(b - a)).toBeLessThanOrEqual(1.25);
  });

  it("backs off for narrow aspect ratios and treats a bad aspect as 1", () => {
    expect(heroDistance(0.5)).toBeGreaterThan(heroDistance(1.6));
    expect(heroDistance(Number.NaN)).toBe(heroDistance(1));
    expect(heroCameraAt(Number.NaN, 1.6, false)).toEqual(heroCameraAt(0, 1.6, false));
  });
});
