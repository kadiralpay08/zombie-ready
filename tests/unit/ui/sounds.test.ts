import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createSoundEngine } from "../../../src/ui/components/sound.ts";
import {
  MASTER_VOLUME,
  MAX_EFFECT_SECONDS,
  SOUND_EFFECT_IDS,
  SOUND_PLANS,
  effectDuration,
  effectFor,
  toggleView,
} from "../../../src/ui/components/sound-plan.ts";

const ROOT = resolve(import.meta.dirname, "../../..");

/** A recording stand-in for AudioContext: counts constructions and keeps every stop time. */
function recordingContext(options: { state?: "running" | "suspended"; throwOnCreate?: boolean } = {}) {
  const log = { created: 0, stops: [] as number[], masterGains: [] as number[], started: 0 };
  const node = () => ({ connect: () => undefined, gain: { value: 1, setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined } });
  class FakeContext {
    state = options.state ?? "running";
    currentTime = 10;
    sampleRate = 8000;
    destination = {};
    constructor() {
      if (options.throwOnCreate) throw new Error("blocked");
      log.created += 1;
    }
    resume() {
      this.state = "running";
      return Promise.resolve();
    }
    createGain() {
      const gain = node();
      log.masterGains.push(0);
      Object.defineProperty(gain.gain, "value", {
        get: () => 1,
        set: (v: number) => void (log.masterGains[log.masterGains.length - 1] = v),
      });
      return gain;
    }
    createBiquadFilter() {
      return { type: "", frequency: { value: 0 }, connect: () => undefined };
    }
    createBuffer(_c: number, length: number) {
      return { getChannelData: () => new Float32Array(length) };
    }
    createBufferSource() {
      return { buffer: null, connect: () => undefined, start: () => void (log.started += 1), stop: (t: number) => void log.stops.push(t) };
    }
    createOscillator() {
      return {
        type: "sine",
        frequency: { setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined },
        connect: () => undefined,
        start: () => void (log.started += 1),
        stop: (t: number) => void log.stops.push(t),
      };
    }
  }
  return { log, ctor: FakeContext as unknown as new () => AudioContext };
}

describe("Sound_Effects", () => {
  it("is off by default and creates no audio context until start() is called (Requirements 14.1, 14.3)", () => {
    const { log, ctor } = recordingContext();
    const engine = createSoundEngine(() => ctor);
    expect(engine.isEnabled()).toBe(false);
    expect(engine.hasContext()).toBe(false);
    engine.setEnabled(true);
    engine.play("thunder");
    expect(log.created).toBe(0);
    expect(log.started).toBe(0);
    expect(engine.start()).toBe(true);
    expect(log.created).toBe(1);
  });

  it("plays nothing while sound is off, even with a context", () => {
    const { log, ctor } = recordingContext();
    const engine = createSoundEngine(() => ctor);
    engine.start();
    engine.play("chime");
    expect(log.started).toBe(0);
    engine.setEnabled(true);
    engine.play("chime");
    expect(log.started).toBeGreaterThan(0);
  });

  it("falls back to 'unavailable' without Web Audio or when the context throws (Requirement 14.8)", () => {
    for (const engine of [createSoundEngine(() => undefined), createSoundEngine(() => recordingContext({ throwOnCreate: true }).ctor)]) {
      let notified = 0;
      engine.subscribe(() => (notified += 1));
      expect(() => engine.start()).not.toThrow();
      expect(engine.start()).toBe(false);
      expect(engine.isUnavailable()).toBe(true);
      expect(notified).toBeGreaterThan(0);
      engine.setEnabled(true);
      expect(() => engine.play("giggle")).not.toThrow();
      expect(toggleView(true, engine.isUnavailable())).toEqual({ pressed: false, textKey: "sound.toggle.unavailable" });
    }
  });

  it("the toggle states the current state in words (Requirement 14.2)", () => {
    expect(toggleView(false, false)).toEqual({ pressed: false, textKey: "sound.toggle.off" });
    expect(toggleView(true, false)).toEqual({ pressed: true, textKey: "sound.toggle.on" });
  });

  it("every effect lasts 2 seconds or less, and so does everything the engine schedules (Requirement 14.6)", () => {
    expect(MAX_EFFECT_SECONDS).toBe(2);
    expect(MASTER_VOLUME).toBeGreaterThan(0);
    expect(MASTER_VOLUME).toBeLessThanOrEqual(0.3);
    for (const id of SOUND_EFFECT_IDS) {
      expect(SOUND_PLANS[id].length, id).toBeGreaterThan(0);
      expect(effectDuration(id), id).toBeGreaterThan(0.2);
      expect(effectDuration(id), id).toBeLessThanOrEqual(MAX_EFFECT_SECONDS);
      const { log, ctor } = recordingContext();
      const engine = createSoundEngine(() => ctor);
      engine.start();
      engine.setEnabled(true);
      engine.play(id);
      expect(log.stops.length, id).toBe(SOUND_PLANS[id].length);
      // The fake clock starts at 10 s; the engine adds a 0.01 s lead-in.
      for (const stop of log.stops) expect(stop - 10, id).toBeLessThanOrEqual(MAX_EFFECT_SECONDS + 0.011);
      // One fixed volume for every effect.
      expect(log.masterGains[0], id).toBe(MASTER_VOLUME);
    }
  });

  it("maps each moment to its effect (Requirement 14.4)", () => {
    expect(effectFor({ kind: "nightStart" })).toBe("thunder");
    expect(effectFor({ kind: "roomChange" })).toBe("creak");
    expect(effectFor({ kind: "event", passed: true, meterAfter: 60, dawn: false })).toBe("giggle");
    expect(effectFor({ kind: "event", passed: false, meterAfter: 60, dawn: false })).toBeNull();
    expect(effectFor({ kind: "event", passed: false, meterAfter: 0, dawn: false })).toBe("puff");
    expect(effectFor({ kind: "event", passed: true, meterAfter: 40, dawn: true })).toBe("chime");
    expect(effectFor({ kind: "decision", correct: true, meterAfter: 50, dawn: false })).toBe("giggle");
    expect(effectFor({ kind: "decision", correct: false, meterAfter: 50, dawn: false })).toBeNull();
    expect(effectFor({ kind: "decision", correct: false, meterAfter: 50, dawn: true })).toBe("chime");
  });
});

describe("sound files and requests", () => {
  const assets = readFileSync(resolve(ROOT, "docs/assets.md"), "utf8");
  const soundDir = resolve(ROOT, "public/sounds");

  it("ships no sound file, or lists each shipped one in the Asset_Record (Requirements 14.5, 14.10)", () => {
    const shipped = existsSync(soundDir) ? readdirSync(soundDir) : [];
    for (const file of shipped) expect(assets, file).toContain(file);
    const stray = readdirSync(resolve(ROOT, "public"), { recursive: true, encoding: "utf8" }).filter((f) => /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(f));
    for (const file of stray) expect(assets, file).toContain(file.split(/[\\/]/).pop() ?? file);
  });

  it("the sound code makes no network request and loads no audio file", () => {
    for (const file of ["sound.ts", "sound-plan.ts"]) {
      const code = readFileSync(resolve(ROOT, "src/ui/components", file), "utf8");
      expect(code, file).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|new Audio\s*\(|<audio|https?:\/\//);
      expect(code, file).not.toMatch(/\.(mp3|wav|ogg|m4a)\b/i);
    }
  });
});
