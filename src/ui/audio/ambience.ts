// The Ambience player (soundtrack spec, Requirement 5): builds each Threat's layers from the pure plans
// in src/sim/music-ambience.ts, fades them in and out, and plays the Ambience_Cues (the earthquake
// rumble and the fridge hum winding down at "Lights out").
import { AMBIENCE, AMBIENCE_FADE_SECONDS, FRIDGE_WIND_DOWN_SECONDS, RUMBLE_SECONDS } from "../../sim/music-ambience.ts";
import type { AmbienceCue, AmbienceLayer } from "../../sim/music-ambience.ts";
import type { ThreatId } from "../../model/threat.ts";
import { rampParam } from "./mixer.ts";
import type { IntervalTimers } from "./scheduler.ts";

/** Seconds of noise in the shared looping buffer. */
export const NOISE_SECONDS = 2;
/** How often the crackle decides on new ticks, in milliseconds. */
export const CRACKLE_TICK_MS = 50;
/** Peak of the earthquake rumble on the effects bus: below the loudest effect voice (0.18). */
export const RUMBLE_GAIN = 0.15;

export interface AmbienceOptions {
  readonly ctx: BaseAudioContext;
  /** The Ambience bus. */
  readonly out: AudioNode;
  /** Where the rumble plays: the effects bus, so it can be heard over the quiet Ambience. */
  readonly cueOut: AudioNode;
  readonly random?: () => number;
  readonly timers?: IntervalTimers;
}

export interface AmbiencePlayer {
  /** Play the Ambience of a Threat, or fade to none. The same Threat again changes nothing. */
  set(threat: ThreatId | null, options?: { readonly fridgeOn?: boolean }): void;
  current(): ThreatId | null;
  cue(cue: AmbienceCue): void;
  /** True while the fridge hum runs. */
  fridgeOn(): boolean;
  /** Cues played so far, for the dev mirror and tests. */
  cuesPlayed(): readonly AmbienceCue[];
  dispose(): void;
}

interface Bed {
  readonly threat: ThreatId;
  readonly gain: GainNode;
  readonly stops: (() => void)[];
  hum: { readonly gain: GainNode; readonly oscs: OscillatorNode[] } | null;
  crackle: unknown;
}

const browserTimers: IntervalTimers = {
  setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
  clearInterval: (handle) => globalThis.clearInterval(handle as ReturnType<typeof setInterval>),
};

export function createAmbience(options: AmbienceOptions): AmbiencePlayer {
  const { ctx, out, cueOut } = options;
  const random = options.random ?? Math.random;
  const timers = options.timers ?? browserTimers;
  let bed: Bed | null = null;
  let noise: AudioBuffer | null = null;
  const cues: AmbienceCue[] = [];

  function noiseBuffer(): AudioBuffer {
    if (noise !== null) return noise;
    const length = Math.max(1, Math.ceil(ctx.sampleRate * NOISE_SECONDS));
    noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = random() * 2 - 1;
    return noise;
  }

  function loopNoise(at: number): AudioBufferSourceNode {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer();
    source.loop = true;
    source.start(at, random() * NOISE_SECONDS * 0.9);
    return source;
  }

  /** A sine LFO into `param`, swinging it by ±depth. */
  function lfo(rate: number, depth: number, param: AudioParam, at: number, stops: (() => void)[]): void {
    if (rate <= 0 || depth === 0) return;
    const osc = ctx.createOscillator();
    osc.frequency.value = rate;
    const amount = ctx.createGain();
    amount.gain.value = depth;
    osc.connect(amount);
    amount.connect(param);
    osc.start(at);
    stops.push(() => osc.stop());
  }

  function buildLayer(layer: AmbienceLayer, into: GainNode, at: number, b: Bed): void {
    switch (layer.kind) {
      case "noise": {
        const source = loopNoise(at);
        const filter = ctx.createBiquadFilter();
        filter.type = layer.filter;
        filter.frequency.value = layer.freq;
        filter.Q.value = layer.q;
        const level = ctx.createGain();
        // The LFO swings the level between gain × (1 − depth) and gain.
        level.gain.value = layer.gain * (1 - layer.lfoDepth / 2);
        source.connect(filter);
        filter.connect(level);
        level.connect(into);
        lfo(layer.lfoRate, (layer.gain * layer.lfoDepth) / 2, level.gain, at, b.stops);
        lfo(layer.lfoRate * 0.7, layer.sweep, filter.frequency, at, b.stops);
        b.stops.push(() => source.stop());
        return;
      }
      case "cicada": {
        const source = loopNoise(at);
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = layer.freq;
        filter.Q.value = 8;
        const pulse = ctx.createGain();
        pulse.gain.value = 0.5;
        const wave = ctx.createGain();
        wave.gain.value = layer.gain / 2;
        source.connect(filter);
        filter.connect(pulse);
        pulse.connect(wave);
        wave.connect(into);
        lfo(layer.pulseHz, 0.5, pulse.gain, at, b.stops);
        lfo(layer.waveRate, layer.gain / 2, wave.gain, at, b.stops);
        b.stops.push(() => source.stop());
        return;
      }
      case "hum": {
        const gain = ctx.createGain();
        gain.gain.value = layer.gain;
        gain.connect(into);
        const oscs = [1, 2].map((k) => {
          const osc = ctx.createOscillator();
          osc.frequency.value = layer.freq * k;
          const level = ctx.createGain();
          level.gain.value = k === 1 ? 0.7 : 0.3;
          osc.connect(level);
          level.connect(gain);
          osc.start(at);
          return osc;
        });
        b.hum = { gain, oscs };
        b.stops.push(() => oscs.forEach((o) => o.stop()));
        return;
      }
      case "crackle": {
        const level = ctx.createGain();
        level.gain.value = layer.gain;
        level.connect(into);
        const chance = (layer.rate * CRACKLE_TICK_MS) / 1000;
        b.crackle = timers.setInterval(() => {
          if (random() >= chance) return;
          const t = ctx.currentTime + random() * (CRACKLE_TICK_MS / 1000);
          const source = ctx.createBufferSource();
          source.buffer = noiseBuffer();
          const filter = ctx.createBiquadFilter();
          filter.type = "bandpass";
          filter.frequency.value = layer.freq * (0.6 + random() * 0.8);
          filter.Q.value = 1.5;
          const env = ctx.createGain();
          const len = 0.006 + random() * 0.02;
          env.gain.setValueAtTime(0.0001, t);
          env.gain.linearRampToValueAtTime(0.4 + random() * 0.6, t + 0.002);
          env.gain.exponentialRampToValueAtTime(0.0001, t + len);
          source.connect(filter);
          filter.connect(env);
          env.connect(level);
          source.start(t, random() * NOISE_SECONDS * 0.9);
          source.stop(t + len + 0.01);
        }, CRACKLE_TICK_MS);
        return;
      }
    }
  }

  function windDownFridge(b: Bed, seconds: number): void {
    if (b.hum === null) return;
    const now = ctx.currentTime;
    const { gain, oscs } = b.hum;
    rampParam(gain.gain, 0, now, seconds);
    for (const osc of oscs) osc.frequency.exponentialRampToValueAtTime(osc.frequency.value * 0.6, now + seconds);
    b.hum = null;
  }

  function release(b: Bed): void {
    const now = ctx.currentTime;
    rampParam(b.gain.gain, 0, now, AMBIENCE_FADE_SECONDS);
    if (b.crackle !== null) timers.clearInterval(b.crackle);
    const stops = b.stops;
    // Stop and disconnect once the fade is over.
    globalThis.setTimeout(() => {
      for (const stop of stops) {
        try {
          stop();
        } catch {
          // Already stopped.
        }
      }
      b.gain.disconnect();
    }, (AMBIENCE_FADE_SECONDS + 0.1) * 1000);
  }

  function rumble(): void {
    const now = ctx.currentTime;
    const source = loopNoise(now);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 90;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(RUMBLE_GAIN, now + 0.8);
    env.gain.linearRampToValueAtTime(RUMBLE_GAIN * 0.6, now + 1.6);
    env.gain.exponentialRampToValueAtTime(0.0001, now + RUMBLE_SECONDS);
    const low = ctx.createOscillator();
    low.frequency.setValueAtTime(42, now);
    low.frequency.linearRampToValueAtTime(34, now + RUMBLE_SECONDS);
    const lowLevel = ctx.createGain();
    lowLevel.gain.value = 0.5;
    source.connect(filter);
    filter.connect(env);
    low.connect(lowLevel);
    lowLevel.connect(env);
    env.connect(cueOut);
    low.start(now);
    source.stop(now + RUMBLE_SECONDS + 0.05);
    low.stop(now + RUMBLE_SECONDS + 0.05);
  }

  return {
    set(threat, opts = {}) {
      if (bed !== null && bed.threat === threat) {
        if (opts.fridgeOn === false) windDownFridge(bed, FRIDGE_WIND_DOWN_SECONDS);
        return;
      }
      if (bed !== null) release(bed);
      bed = null;
      if (threat === null) return;
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + AMBIENCE_FADE_SECONDS);
      gain.connect(out);
      const next: Bed = { threat, gain, stops: [], hum: null, crackle: null };
      for (const layer of AMBIENCE[threat]) {
        if (layer.kind === "hum" && opts.fridgeOn === false) continue;
        buildLayer(layer, gain, now, next);
      }
      bed = next;
    },
    current: () => bed?.threat ?? null,
    cue(cue) {
      cues.push(cue);
      if (cue === "rumble") rumble();
      else if (bed !== null) windDownFridge(bed, FRIDGE_WIND_DOWN_SECONDS);
    },
    fridgeOn: () => bed?.hum !== null && bed?.hum !== undefined,
    cuesPlayed: () => cues,
    dispose() {
      if (bed !== null) release(bed);
      bed = null;
    },
  };
}
