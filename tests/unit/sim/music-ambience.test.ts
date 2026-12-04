import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { THREAT_IDS } from "../../../src/model/threat.ts";
import {
  AMBIENCE,
  RUMBLE_SECONDS,
  THUNDER_DELAY_MAX,
  THUNDER_DELAY_MIN,
  ambienceCueFor,
  ambiencePeak,
  fridgeRunning,
  thunderDelay,
} from "../../../src/sim/music-ambience.ts";
import { AMBIENCE_GAIN, DEFAULT_MUSIC_VOLUME, MUSIC_MAX_GAIN, MUSIC_PEAK_SUM, musicBusGain } from "../../../src/sim/music-mix.ts";
import { MASTER_VOLUME, SOUND_PLANS, SOUND_EFFECT_IDS } from "../../../src/ui/components/sound-plan.ts";
import { catalogs } from "../../helpers/sim-fixtures.ts";

const events = catalogs.events;

// Soundtrack spec, Requirements 5 and 9.3.
describe("Ambience plans", () => {
  it("every Threat has its own layers with sane values (Requirement 5.1)", () => {
    for (const threat of THREAT_IDS) {
      const layers = AMBIENCE[threat];
      expect(layers.length, threat).toBeGreaterThan(0);
      for (const layer of layers) {
        expect(layer.gain, threat).toBeGreaterThan(0);
        expect(layer.freq, threat).toBeGreaterThan(20);
        expect(layer.freq, threat).toBeLessThan(12000);
        if (layer.kind === "noise") {
          expect(layer.lfoDepth).toBeGreaterThanOrEqual(0);
          expect(layer.lfoDepth).toBeLessThanOrEqual(1);
          expect(layer.sweep).toBeLessThan(layer.freq);
        }
      }
      expect(ambiencePeak(threat), threat).toBeLessThanOrEqual(1);
    }
    expect(AMBIENCE.wildfire.some((l) => l.kind === "crackle")).toBe(true);
    expect(AMBIENCE.heatWave.some((l) => l.kind === "cicada")).toBe(true);
    expect(AMBIENCE.powerOutage.some((l) => l.kind === "hum")).toBe(true);
    // Each Threat sounds different from every other one.
    const fingerprints = THREAT_IDS.map((t) => JSON.stringify(AMBIENCE[t]));
    expect(new Set(fingerprints).size).toBe(THREAT_IDS.length);
  });

  it("rumbles at every earthquake event and cuts the fridge at Lights out only (Requirements 5.2, 5.3)", () => {
    for (const e of events) {
      expect(ambienceCueFor("earthquake", e.id)).toBe("rumble");
      expect(ambienceCueFor("powerOutage", e.id)).toBe(e.id === "lights-out" ? "fridgeOff" : null);
      expect(ambienceCueFor("hurricane", e.id)).toBeNull();
    }
    expect(events.some((e) => e.id === "lights-out")).toBe(true);
    expect(RUMBLE_SECONDS).toBeLessThanOrEqual(3);
    expect(fridgeRunning("powerOutage", ["the-warning"])).toBe(true);
    expect(fridgeRunning("powerOutage", ["the-warning", "lights-out"])).toBe(false);
    expect(fridgeRunning("flood", [])).toBe(false);
  });

  it("thunder follows lightning after 0.6 to 1.6 seconds, the same for the same seed (Requirement 5.4)", () => {
    fc.assert(
      fc.property(fc.integer(), fc.nat({ max: 1000 }), (seed, n) => {
        const d = thunderDelay(seed, n);
        return d >= THUNDER_DELAY_MIN && d <= THUNDER_DELAY_MAX && d === thunderDelay(seed, n);
      }),
    );
  });
});

describe("Mixer levels (Requirement 9.3)", () => {
  const loudestEffectVoice = Math.max(...SOUND_EFFECT_IDS.flatMap((id) => SOUND_PLANS[id].map((v) => v.gain))) * MASTER_VOLUME;

  it("music at 100 percent peaks no higher than the loudest effect voice", () => {
    expect(MUSIC_PEAK_SUM).toBeCloseTo(0.9, 9);
    expect(MUSIC_MAX_GAIN * MUSIC_PEAK_SUM).toBeLessThanOrEqual(loudestEffectVoice + 1e-9);
    expect(musicBusGain(100)).toBe(MUSIC_MAX_GAIN);
    expect(musicBusGain(0)).toBe(0);
    expect(musicBusGain(150)).toBe(MUSIC_MAX_GAIN);
  });

  it("every Ambience peaks below the music at the default volume", () => {
    const musicAtDefault = musicBusGain(DEFAULT_MUSIC_VOLUME) * MUSIC_PEAK_SUM;
    for (const threat of THREAT_IDS) expect(ambiencePeak(threat) * AMBIENCE_GAIN, threat).toBeLessThan(musicAtDefault);
  });
});
