import { describe, expect, it } from "vitest";
import { AMBIENT_ON, BEAM_OPACITY, LIGHTS_OUT_AMBIENT_FACTOR, MOONLIGHT_ON, WARM_ON, lightingState } from "../../../src/sim/lighting.ts";
import { LIGHTNING_AMBIENT_GAIN_LIMIT, lightningLook } from "../../../src/sim/lightning.ts";
import type { LightingInput } from "../../../src/sim/lighting.ts";

const base: LightingInput = { hour: 3, lightsOutPresented: false, flashlights: 1, threat: "hurricane", fallHour: null, reduced: false, lightning: 0, warmLightCount: 4 };

describe("lightingState: the lights-out numbers (showtime task 3.27)", () => {
  it("keeps the named constants inside their limits (Requirements 44.14, 44.16)", () => {
    expect(LIGHTS_OUT_AMBIENT_FACTOR).toBe(0.3);
    expect(LIGHTS_OUT_AMBIENT_FACTOR).toBeLessThanOrEqual(0.35);
    expect(BEAM_OPACITY).toBe(0.25);
    expect(BEAM_OPACITY).toBeGreaterThan(0);
    expect(BEAM_OPACITY).toBeLessThanOrEqual(0.5);
  });

  it("lights the house before lights out, with the flashlight off (Requirement 44.3)", () => {
    const s = lightingState(base);
    expect(s.ambient.intensity).toBe(AMBIENT_ON);
    expect(s.warmLights).toEqual([WARM_ON, WARM_ON, WARM_ON, WARM_ON]);
    expect(s.warmLightsOn).toBe(true);
    expect(s.windows).toBe("lit");
    expect(s.flashlightOn).toBe(false);
    expect(s.flashlightBeam).toBe(false);
  });

  it("after lights out: ambient at 30 percent, warm lights 0, windows dark, moonlight unchanged, beam on (Requirements 44.4, 44.5, 44.14 to 44.16)", () => {
    const before = lightingState(base);
    const s = lightingState({ ...base, lightsOutPresented: true });
    expect(s.ambient.intensity).toBeCloseTo(AMBIENT_ON * 0.3, 10);
    expect(s.warmLights).toEqual([0, 0, 0, 0]);
    expect(s.warmLightsOn).toBe(false);
    expect(s.windows).toBe("dark");
    expect(s.moonlight).toEqual(before.moonlight);
    expect(s.moonlight.intensity).toBe(MOONLIGHT_ON);
    expect(s.flashlightOn).toBe(true);
    expect(s.flashlightBeam).toBe(true);
  });

  it("shows no flashlight or beam after lights out without a flashlight (Requirement 44.5)", () => {
    const s = lightingState({ ...base, lightsOutPresented: true, flashlights: 0 });
    expect(s.flashlightOn).toBe(false);
    expect(s.flashlightBeam).toBe(false);
    expect(s.windows).toBe("dark");
  });

  it("darkens the far windows from hour 0 under a power outage only (Requirement 13.5)", () => {
    expect(lightingState({ ...base, hour: 0, threat: "powerOutage" }).farWindows).toBe("dark");
    expect(lightingState({ ...base, hour: 0 }).farWindows).toBe("lit");
    expect(lightingState({ ...base, lightsOutPresented: true }).farWindows).toBe("lit");
  });

  it("holds the Dawn_Mix at the Fall_Hour (Requirement 13.11)", () => {
    expect(lightingState({ ...base, hour: 72 }).dawnMix).toBe(1);
    expect(lightingState({ ...base, hour: 72, fallHour: 30 }).dawnMix).toBe(0);
    expect(lightingState({ ...base, hour: 72, fallHour: 56 }).dawnMix).toBeCloseTo(0.5, 10);
  });

  it("forces the lightning level to 0 under reduced motion", () => {
    expect(lightingState({ ...base, lightning: 1 }).lightningLevel).toBe(1);
    expect(lightingState({ ...base, lightning: 1, reduced: true }).lightningLevel).toBe(0);
  });

  it("folds the whole-scene lightning in: sky mix, ambient gain at most 3, flash light, identity at 0 (Requirements 13.7, 13.15, 44.11)", () => {
    for (const lightsOutPresented of [false, true]) {
      const calm = lightingState({ ...base, lightsOutPresented });
      expect(calm.skyMix).toBe(0);
      expect(calm.flashLight).toBe(0);
      expect(calm.ambientLit).toBe(calm.ambient.intensity);
      for (const level of [0.25, 0.5, 1]) {
        const s = lightingState({ ...base, lightsOutPresented, lightning: level });
        const look = lightningLook(calm.ambient.intensity, level, false);
        expect(s.skyMix).toBe(look.skyMix);
        expect(s.ambientLit).toBe(look.ambient);
        expect(s.flashLight).toBe(look.flashLight);
        expect(s.ambientLit).toBeGreaterThan(s.ambient.intensity);
        expect(s.ambientLit).toBeLessThanOrEqual(s.ambient.intensity * LIGHTNING_AMBIENT_GAIN_LIMIT);
        // Lightning changes only the sky, the ambient gain and the flash light.
        expect({ ...s, skyMix: 0, ambientLit: calm.ambientLit, flashLight: 0, lightningLevel: 0 }).toEqual(calm);
      }
      const reduced = lightingState({ ...base, lightsOutPresented, lightning: 1, reduced: true });
      expect(reduced).toEqual(calm);
    }
  });
});
