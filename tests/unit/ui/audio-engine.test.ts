import { describe, expect, it } from "vitest";
import { AMBIENCE } from "../../../src/sim/music-ambience.ts";
import { CROSSFADE_SECONDS, MIN_RAMP_SECONDS, MUSIC_MAX_GAIN, VOICE_PEAKS } from "../../../src/sim/music-mix.ts";
import { composeTheme, songSeconds } from "../../../src/sim/music.ts";
import { createAmbience, RUMBLE_GAIN } from "../../../src/ui/audio/ambience.ts";
import { INSTRUMENTS, playNote, voiceOfTimbre } from "../../../src/ui/audio/instruments.ts";
import type { Timbre } from "../../../src/ui/audio/instruments.ts";
import { COMPRESSOR, LIMITER, createMixer } from "../../../src/ui/audio/mixer.ts";
import { LOOKAHEAD_SECONDS, createMusicScheduler } from "../../../src/ui/audio/scheduler.ts";
import { FakeContext, FakeDynamics, FakeGain, FakeSource, asContext, manualTimers } from "./fake-audio.ts";

// Soundtrack spec, Requirements 4, 5 and 9, with a mocked AudioContext (Requirement 12.2).
describe("Mixer", () => {
  it("routes the three buses through the master, a compressor and a limiter to the speakers (Requirement 9.1)", () => {
    const ctx = new FakeContext();
    const mixer = createMixer(asContext(ctx));
    const master = mixer.master as unknown as FakeGain;
    for (const bus of [mixer.music, mixer.ambience, mixer.effects]) expect((bus as unknown as FakeGain).outputs).toEqual([master]);
    const [compressor, limiter] = ctx.of<FakeDynamics>("dynamics");
    expect(master.outputs).toEqual([compressor]);
    expect(compressor!.outputs).toEqual([limiter]);
    expect(limiter!.outputs).toEqual([ctx.destination]);
    expect(compressor!.threshold.value).toBe(COMPRESSOR.threshold);
    expect(limiter!.ratio.value).toBe(LIMITER.ratio);
    expect(limiter!.threshold.value).toBeLessThan(0);
    expect((mixer.music as unknown as FakeGain).gain.value).toBe(0);
  });

  it("ramps a bus instead of jumping, never faster than 5 ms (Requirement 9.2)", () => {
    const ctx = new FakeContext();
    ctx.currentTime = 3;
    const mixer = createMixer(asContext(ctx));
    mixer.setBus("music", 0.07, 0);
    const param = (mixer.music as unknown as FakeGain).gain;
    expect(param.last()).toEqual({ kind: "linear", value: 0.07, time: 3 + MIN_RAMP_SECONDS });
    expect(mixer.targets().music).toBe(0.07);
  });
});

describe("instruments", () => {
  it("every note ramps in and out and stops its sources (Requirements 4.4, 9.2)", () => {
    for (const timbre of Object.keys(INSTRUMENTS) as Timbre[]) {
      const ctx = new FakeContext();
      const out = new FakeGain(ctx);
      const played = playNote(asContext(ctx), out as unknown as AudioNode, timbre, 64, 1, 1, 1.5);
      expect(played.peak, timbre).toBeCloseTo(VOICE_PEAKS[voiceOfTimbre(timbre)], 9);
      const oscs = ctx.of<FakeSource>("oscillator");
      expect(oscs.length, timbre).toBe(INSTRUMENTS[timbre].partials.length);
      for (const osc of oscs) {
        expect(osc.startedAt).toBe(1);
        expect(osc.stoppedAt).toBeGreaterThan(1.5 - 0.5);
      }
      const gains = ctx.of<FakeGain>("gain").filter((g) => g !== out);
      for (const g of gains) {
        const [first, attack] = g.gain.events;
        expect(first).toEqual({ kind: "set", value: 0.0001, time: 1 });
        expect(attack!.kind).toBe("linear");
        expect(attack!.time - 1).toBeGreaterThanOrEqual(MIN_RAMP_SECONDS - 1e-9);
        expect(g.gain.last()!.kind).toBe("exp");
      }
      // Shares add up to 1, so the voice peak is the real peak.
      expect(INSTRUMENTS[timbre].partials.reduce((s, p) => s + p.share, 0), timbre).toBeCloseTo(1, 9);
    }
  });
});

describe("Music_Scheduler", () => {
  function setup(mood = 0.2) {
    const ctx = new FakeContext();
    const out = new FakeGain(ctx);
    const timers = manualTimers();
    let currentMood = mood;
    const scheduler = createMusicScheduler({ ctx: asContext(ctx), out: out as unknown as AudioNode, seed: 9, getMood: () => currentMood, timers });
    return { ctx, out, timers, scheduler, setMood: (m: number) => (currentMood = m) };
  }

  it("schedules only the notes inside the look-ahead window, on the audio clock (Requirement 4.4)", () => {
    const { ctx, scheduler, timers } = setup();
    scheduler.play("title");
    expect(timers.count()).toBe(1);
    const first = scheduler.notesScheduled();
    for (const s of ctx.started) expect(s.startedAt!).toBeLessThanOrEqual(ctx.currentTime + LOOKAHEAD_SECONDS + 1e-9);
    ctx.currentTime = 4;
    timers.run();
    expect(scheduler.notesScheduled()).toBeGreaterThan(first);
    for (const s of ctx.started) expect(s.startedAt!).toBeLessThanOrEqual(4 + LOOKAHEAD_SECONDS + 1e-9);
  });

  it("crossfades in 1 second and removes the old deck afterwards (Requirement 4.2)", () => {
    const { ctx, scheduler, timers, out } = setup();
    scheduler.play("title");
    const deckA = out.ctx.of<FakeGain>("gain").find((g) => g.outputs.includes(out))!;
    expect(deckA.gain.last()).toEqual({ kind: "linear", value: 1, time: CROSSFADE_SECONDS });
    ctx.currentTime = 2;
    timers.run();
    scheduler.play("night");
    expect(scheduler.current()).toBe("night");
    expect(scheduler.deckCount()).toBe(2);
    expect(deckA.gain.last()).toEqual({ kind: "linear", value: 0, time: 2 + CROSSFADE_SECONDS });
    expect(CROSSFADE_SECONDS).toBeGreaterThanOrEqual(0.8);
    expect(CROSSFADE_SECONDS).toBeLessThanOrEqual(1.2);
    ctx.currentTime = 3.2;
    timers.run();
    expect(scheduler.deckCount()).toBe(1);
    expect(deckA.disconnected).toBe(true);
  });

  it("asking for the theme that plays changes nothing (Requirement 4.3)", () => {
    const { scheduler, ctx } = setup();
    scheduler.play("hunt");
    const nodes = ctx.nodes.length;
    scheduler.play("hunt");
    expect(scheduler.deckCount()).toBe(1);
    expect(ctx.nodes.length).toBe(nodes);
  });

  it("the Night_Theme takes a new mood at the next loop without stopping (Requirement 3.3)", () => {
    const { ctx, scheduler, timers, setMood } = setup(0);
    scheduler.play("night");
    expect(scheduler.song()!.progressionIndex).toBe(0);
    setMood(1);
    ctx.currentTime = songSeconds(composeTheme("night", 9)) * 0.5;
    timers.run();
    expect(scheduler.song()!.progressionIndex).toBe(0);
    ctx.currentTime = songSeconds(composeTheme("night", 9)) + 0.1;
    timers.run();
    expect(scheduler.song()!.progressionIndex).toBe(2);
    expect(scheduler.deckCount()).toBe(1);
  });

  it("skips notes that fell behind after a pause instead of piling them up", () => {
    const { ctx, scheduler, timers } = setup();
    scheduler.play("creator");
    const before = ctx.started.length;
    ctx.currentTime = 60;
    timers.run();
    const late = ctx.started.slice(before).filter((s) => s.startedAt! < 60 - 0.02);
    expect(late).toEqual([]);
  });

  it("stop fades every deck and the timer ends once they are gone", () => {
    const { ctx, scheduler, timers } = setup();
    scheduler.play("zombie");
    scheduler.stop(0.3);
    expect(scheduler.current()).toBeNull();
    ctx.currentTime = 1;
    timers.run();
    expect(scheduler.deckCount()).toBe(0);
    expect(timers.count()).toBe(0);
  });

  it("the music bus at 100 percent keeps the summed voice peaks at the effect level (Requirement 9.3)", () => {
    expect(MUSIC_MAX_GAIN).toBeLessThanOrEqual(0.2);
  });
});

describe("Ambience", () => {
  function setup() {
    const ctx = new FakeContext();
    const out = new FakeGain(ctx);
    const cueOut = new FakeGain(ctx);
    const timers = manualTimers();
    let r = 0;
    const random = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const player = createAmbience({ ctx: asContext(ctx), out: out as unknown as AudioNode, cueOut: cueOut as unknown as AudioNode, random, timers });
    return { ctx, out, cueOut, timers, player };
  }

  it("builds every Threat's Ambience with a fade-in of at least 0.5 seconds (Requirements 5.1, 9.2)", () => {
    for (const threat of Object.keys(AMBIENCE) as (keyof typeof AMBIENCE)[]) {
      const { ctx, out, player } = setup();
      player.set(threat);
      expect(player.current()).toBe(threat);
      const bed = ctx.of<FakeGain>("gain").find((g) => g.outputs.includes(out))!;
      expect(bed.gain.last()!.kind).toBe("linear");
      expect(bed.gain.last()!.time).toBeGreaterThanOrEqual(0.5);
      if (threat !== "wildfire") expect(ctx.started.length, threat).toBeGreaterThan(0);
    }
  });

  it("the wildfire crackle ticks on its timer and the same Threat again changes nothing", () => {
    const { ctx, player, timers } = setup();
    player.set("wildfire");
    const nodes = ctx.nodes.length;
    for (let i = 0; i < 60; i++) timers.run();
    expect(ctx.of<FakeSource>("buffer").length).toBeGreaterThan(1);
    const after = ctx.nodes.length;
    expect(after).toBeGreaterThan(nodes);
    player.set("wildfire");
    expect(ctx.nodes.length).toBe(after);
  });

  it("winds the fridge hum down at Lights out and starts without it when asked (Requirement 5.2)", () => {
    const { player } = setup();
    player.set("powerOutage");
    expect(player.fridgeOn()).toBe(true);
    player.cue("fridgeOff");
    expect(player.fridgeOn()).toBe(false);
    const again = setup();
    again.player.set("powerOutage", { fridgeOn: false });
    expect(again.player.fridgeOn()).toBe(false);
  });

  it("the rumble swells and fades within 3 seconds on the cue bus (Requirement 5.3)", () => {
    const { ctx, player, cueOut } = setup();
    player.set("earthquake");
    player.cue("rumble");
    const env = ctx.of<FakeGain>("gain").find((g) => g.outputs.includes(cueOut))!;
    const top = Math.max(...env.gain.events.map((e) => e.value));
    expect(top).toBe(RUMBLE_GAIN);
    expect(Math.max(...env.gain.events.map((e) => e.time))).toBeLessThanOrEqual(3);
    expect(player.cuesPlayed()).toEqual(["rumble"]);
  });

  it("fades out within 1 second when the Night_Stage is left (Requirement 5.5)", () => {
    const { ctx, out, player } = setup();
    player.set("hurricane");
    const bed = ctx.of<FakeGain>("gain").find((g) => g.outputs.includes(out))!;
    ctx.currentTime = 5;
    player.set(null);
    expect(player.current()).toBeNull();
    expect(bed.gain.last()).toEqual({ kind: "linear", value: 0, time: 6 });
  });
});
