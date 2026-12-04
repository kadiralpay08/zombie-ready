import { describe, expect, it } from "vitest";
import {
  FOOTSTEP_SURFACES,
  FOOTSTEP_VARIANTS,
  GAME_EFFECT_IDS,
  GAME_SOUND_PLANS,
  MASTER_VOLUME,
  MAX_EFFECT_SECONDS,
  SOUND_EFFECT_IDS,
  SOUND_PLANS,
  footstepVoices,
  isGameEffectId,
  voicesFor,
} from "../../../src/ui/components/sound-plan.ts";
import type { Voice } from "../../../src/ui/components/sound-plan.ts";

// Soundtrack spec, Requirement 6.
const length = (voices: readonly Voice[]) => Math.max(...voices.map((v) => v.at + v.dur));

describe("Game_Effects", () => {
  it("each lasts 2 seconds or less with levels no louder than the Sound_Effects (Requirement 6.1)", () => {
    const loudest = Math.max(...SOUND_EFFECT_IDS.flatMap((id) => SOUND_PLANS[id].map((v) => v.gain)));
    for (const id of GAME_EFFECT_IDS) {
      const voices = GAME_SOUND_PLANS[id];
      expect(voices.length, id).toBeGreaterThan(0);
      expect(length(voices), id).toBeLessThanOrEqual(MAX_EFFECT_SECONDS);
      for (const v of voices) {
        expect(v.gain, id).toBeGreaterThan(0);
        expect(v.gain, id).toBeLessThanOrEqual(loudest);
        expect(v.dur, id).toBeGreaterThan(0);
        expect(v.at, id).toBeGreaterThanOrEqual(0);
        if (v.kind === "tone") expect(Math.min(v.from, v.to), id).toBeGreaterThan(20);
      }
    }
    expect(MASTER_VOLUME).toBeLessThanOrEqual(0.3);
  });

  it("keeps the five Sound_Effects unchanged and separate", () => {
    expect([...SOUND_EFFECT_IDS]).toEqual(["thunder", "creak", "giggle", "puff", "chime"]);
    for (const id of GAME_EFFECT_IDS) expect((SOUND_EFFECT_IDS as readonly string[]).includes(id)).toBe(false);
    expect(isGameEffectId("drawer")).toBe(true);
    expect(isGameEffectId("thunder")).toBe(false);
    expect(isGameEffectId(3)).toBe(false);
    expect(voicesFor("thunder")).toBe(SOUND_PLANS.thunder);
    expect(voicesFor("sparkle")).toBe(GAME_SOUND_PLANS.sparkle);
  });

  it("footsteps are short, differ by surface and vary from step to step (Requirement 6.2)", () => {
    const bySurface = FOOTSTEP_SURFACES.map((s) => JSON.stringify(footstepVoices(s, 0)));
    expect(new Set(bySurface).size).toBe(FOOTSTEP_SURFACES.length);
    for (const surface of FOOTSTEP_SURFACES) {
      const variants = Array.from({ length: FOOTSTEP_VARIANTS }, (_, v) => JSON.stringify(footstepVoices(surface, v)));
      expect(new Set(variants).size, surface).toBe(FOOTSTEP_VARIANTS);
      for (let v = -2; v < 10; v++) {
        const voices = footstepVoices(surface, v);
        expect(length(voices)).toBeLessThanOrEqual(0.3);
        for (const voice of voices) expect(voice.gain).toBeLessThanOrEqual(0.5);
      }
      expect(footstepVoices(surface, 5)).toEqual(footstepVoices(surface, 1));
    }
  });
});
