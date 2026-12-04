import { describe, expect, it } from "vitest";
import type { Settings } from "../../../src/services/app-state.ts";
import { MASTER_FADE_SECONDS, musicBusGain } from "../../../src/sim/music-mix.ts";
import { THUNDER_DELAY_MAX, THUNDER_DELAY_MIN } from "../../../src/sim/music-ambience.ts";
import { createSoundtrack } from "../../../src/ui/audio/soundtrack.ts";
import type { EngineLike } from "../../../src/ui/audio/soundtrack.ts";
import type { AnyEffectId } from "../../../src/ui/components/sound-plan.ts";
import { FakeContext, asContext, manualTimers } from "./fake-audio.ts";

// Soundtrack spec, Requirements 7 and 8, with a mocked AudioContext (Requirement 12.2).
function fakeEngine() {
  let ctx: FakeContext | null = null;
  let enabled = false;
  const listeners = new Set<() => void>();
  const contextListeners = new Set<(c: AudioContext) => void>();
  const played: AnyEffectId[] = [];
  let output: unknown = null;
  const engine: EngineLike = {
    context: () => (ctx === null ? null : asContext(ctx)),
    onContext: (l) => {
      contextListeners.add(l);
      return () => contextListeners.delete(l);
    },
    isEnabled: () => enabled,
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    setOutput: (pick) => void (output = pick),
    play: (id) => void (enabled && ctx !== null && played.push(id)),
  };
  return {
    engine,
    played,
    output: () => output,
    /** What a Sound_Toggle click does: create the context (once) and enable. */
    turnOn() {
      ctx ??= new FakeContext();
      contextListeners.forEach((l) => l(asContext(ctx as FakeContext)));
      enabled = true;
      listeners.forEach((l) => l());
      return ctx;
    },
    turnOff() {
      enabled = false;
      listeners.forEach((l) => l());
    },
  };
}

function setup(initial: Partial<Settings> = {}) {
  const fake = fakeEngine();
  let settings: Settings = { soundOn: false, noTimer: false, ...initial };
  const settingsListeners = new Set<() => void>();
  const doc = { hidden: false, listeners: new Set<() => void>() };
  const visibility = {
    get hidden() {
      return doc.hidden;
    },
    addEventListener: (_: "visibilitychange", l: () => void) => void doc.listeners.add(l),
    removeEventListener: (_: "visibilitychange", l: () => void) => void doc.listeners.delete(l),
  };
  const timeouts: { fn: () => void; ms: number }[] = [];
  const track = createSoundtrack({
    engine: fake.engine,
    getSettings: () => settings,
    subscribeSettings: (l) => {
      settingsListeners.add(l);
      return () => settingsListeners.delete(l);
    },
    doc: visibility,
    seed: 4,
    timers: manualTimers(),
    setTimeout: (fn, ms) => timeouts.push({ fn, ms }),
  });
  return {
    fake,
    track,
    timeouts,
    setSettings(patch: Partial<Settings>) {
      settings = { ...settings, ...patch };
      settingsListeners.forEach((l) => l());
    },
    setHidden(hidden: boolean) {
      doc.hidden = hidden;
      doc.listeners.forEach((l) => l());
    },
  };
}

describe("Soundtrack controller", () => {
  it("does nothing and creates nothing before the engine has a context (Requirement 7.1)", () => {
    const { track, fake } = setup({ soundOn: true });
    track.setTheme("title");
    track.setAmbience("hurricane");
    expect(track.snapshot().context).toBe("none");
    expect(track.snapshot().theme).toBeNull();
    expect(track.snapshot().notes).toBe(0);
    expect(fake.output()).toBeNull();
  });

  it("starts the screen's theme at low volume once Sound turns on, and routes effects into the Mixer (Requirements 7.2, 8.2)", () => {
    const { track, fake } = setup();
    track.setTheme("creator");
    fake.turnOn();
    const snap = track.snapshot();
    expect(snap.context).toBe("running");
    expect(snap.theme).toBe("creator");
    expect(snap.notes).toBeGreaterThan(0);
    expect(snap.buses!.music).toBeCloseTo(musicBusGain(35), 9);
    expect(snap.buses!.master).toBe(1);
    expect(typeof fake.output()).toBe("function");
  });

  it("Sound off fades everything out within 0.5 seconds and stops the music; on again resumes it (Requirements 7.3, 7.4)", () => {
    const { track, fake } = setup();
    track.setTheme("night");
    track.setAmbience("tornado");
    fake.turnOn();
    expect(track.snapshot().ambience).toBe("tornado");
    fake.turnOff();
    const off = track.snapshot();
    expect(off.buses!.master).toBe(0);
    expect(off.buses!.music).toBe(0);
    expect(off.theme).toBeNull();
    expect(off.ambience).toBeNull();
    expect(MASTER_FADE_SECONDS).toBeLessThanOrEqual(0.5);
    track.effect("sparkle");
    expect(fake.played).toEqual([]);
    fake.turnOn();
    expect(track.snapshot().theme).toBe("night");
    expect(track.snapshot().ambience).toBe("tornado");
  });

  it("the Music_Toggle and Music_Volume change only the music (Requirement 8.4)", () => {
    const { track, fake, setSettings } = setup();
    track.setTheme("hunt");
    fake.turnOn();
    setSettings({ musicVolume: 80 });
    expect(track.snapshot().buses!.music).toBeCloseTo(musicBusGain(80), 9);
    setSettings({ musicOn: false });
    expect(track.snapshot().theme).toBeNull();
    expect(track.snapshot().buses!.music).toBe(0);
    expect(track.snapshot().buses!.master).toBe(1);
    track.effect("drawer");
    expect(fake.played).toEqual(["drawer"]);
    setSettings({ musicOn: true, musicVolume: 0 });
    expect(track.snapshot().theme).toBeNull();
    setSettings({ musicVolume: 20 });
    expect(track.snapshot().theme).toBe("hunt");
  });

  it("follows the screen with one theme at a time", () => {
    const { track, fake } = setup();
    fake.turnOn();
    track.setTheme("title");
    track.setTheme("dawn");
    expect(track.snapshot().theme).toBe("dawn");
    track.setTheme(null);
    expect(track.snapshot().theme).toBeNull();
  });

  it("suspends the context while the document is hidden and resumes it when visible (Requirement 7.5)", () => {
    const { track, fake, setHidden } = setup();
    track.setTheme("title");
    const ctx = fake.turnOn();
    setHidden(true);
    expect(ctx.suspends).toBe(1);
    expect(track.snapshot().buses!.master).toBe(0);
    setHidden(false);
    expect(ctx.resumes).toBe(1);
    expect(track.snapshot().buses!.master).toBe(1);
    expect(track.snapshot().theme).toBe("title");
  });

  it("thunder follows each lightning event after 0.6 to 1.6 seconds (Requirement 5.4)", () => {
    const { track, fake, timeouts } = setup();
    fake.turnOn();
    track.lightning();
    track.lightning();
    expect(timeouts).toHaveLength(2);
    for (const t of timeouts) {
      expect(t.ms).toBeGreaterThanOrEqual(THUNDER_DELAY_MIN * 1000);
      expect(t.ms).toBeLessThanOrEqual(THUNDER_DELAY_MAX * 1000);
      t.fn();
    }
    expect(fake.played).toEqual(["thunder", "thunder"]);
  });

  it("plays the cues only with Sound on and an Ambience, and remembers the fridge is off", () => {
    const { track, fake } = setup();
    track.setAmbience("powerOutage");
    track.cue("fridgeOff");
    fake.turnOn();
    expect(track.snapshot().fridgeOn).toBe(false);
    track.setAmbience("earthquake");
    track.cue("rumble");
    expect(track.snapshot().cues).toEqual(["rumble"]);
    track.setAmbience(null);
    track.cue("rumble");
    expect(track.snapshot().cues).toEqual(["rumble"]);
  });

  it("dispose lets go of the effects output", () => {
    const { track, fake } = setup();
    fake.turnOn();
    track.dispose();
    expect(fake.output()).toBeNull();
  });
});
