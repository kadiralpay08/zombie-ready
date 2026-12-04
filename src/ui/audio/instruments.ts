// The instruments of the soundtrack (soundtrack spec, Requirements 2 and 9.2): a music box, a celesta,
// a soft pad, a plucked bass, a tuba-like bass and a bell, each made from oscillators, a filter and a
// gain envelope. Every note ramps in (5 ms or more) and out, so no note clicks.
import { midiToHz } from "../../sim/music.ts";
import type { BassTimbre, LeadTimbre, VoiceId } from "../../sim/music.ts";
import { MIN_RAMP_SECONDS, VOICE_PEAKS } from "../../sim/music-mix.ts";

export type Timbre = LeadTimbre | BassTimbre | "pad" | "padShort" | "bell";

/** A partial of an instrument: frequency ratio, share of the note's level, wave and how fast it decays. */
interface Partial {
  readonly ratio: number;
  readonly share: number;
  readonly wave: OscillatorType;
  /** Decay time multiplier (1 is the note's decay). */
  readonly decay: number;
  /** Detune in cents. */
  readonly detune?: number;
}

interface InstrumentSpec {
  readonly partials: readonly Partial[];
  readonly attack: number;
  /** Seconds to fall to near silence after the attack (struck instruments), or null for a held note. */
  readonly decay: number | null;
  /** Seconds the note takes to fade after its end (held notes). */
  readonly release: number;
  readonly lowpass: number;
  /** Where the filter starts for a plucked sweep (null for a fixed filter). */
  readonly sweepFrom: number | null;
  /** Semitones the pitch scoops up from at the start (the tuba's "blat"). */
  readonly scoop: number;
}

/** Shares of each instrument add up to 1, so the voice peak in music-mix.ts is the real peak. */
export const INSTRUMENTS: Readonly<Record<Timbre, InstrumentSpec>> = {
  musicBox: {
    partials: [
      { ratio: 1, share: 0.75, wave: "sine", decay: 1 },
      { ratio: 4, share: 0.15, wave: "sine", decay: 0.35 },
      { ratio: 2, share: 0.1, wave: "sine", decay: 0.6 },
    ],
    attack: 0.005,
    decay: 1.4,
    release: 0.1,
    lowpass: 9000,
    sweepFrom: null,
    scoop: 0,
  },
  celesta: {
    partials: [
      { ratio: 1, share: 0.7, wave: "sine", decay: 1 },
      { ratio: 2, share: 0.3, wave: "triangle", decay: 0.5 },
    ],
    attack: 0.008,
    decay: 1.1,
    release: 0.1,
    lowpass: 7000,
    sweepFrom: null,
    scoop: 0,
  },
  pad: {
    partials: [
      { ratio: 1, share: 0.5, wave: "sawtooth", decay: 1, detune: -6 },
      { ratio: 1, share: 0.5, wave: "sawtooth", decay: 1, detune: 6 },
    ],
    attack: 0.4,
    decay: null,
    release: 0.5,
    lowpass: 900,
    sweepFrom: null,
    scoop: 0,
  },
  padShort: {
    partials: [
      { ratio: 1, share: 0.5, wave: "triangle", decay: 1, detune: -5 },
      { ratio: 1, share: 0.5, wave: "sawtooth", decay: 1, detune: 5 },
    ],
    attack: 0.015,
    decay: null,
    release: 0.08,
    lowpass: 1400,
    sweepFrom: null,
    scoop: 0,
  },
  pluck: {
    partials: [{ ratio: 1, share: 1, wave: "triangle", decay: 1 }],
    attack: 0.005,
    decay: 0.6,
    release: 0.08,
    lowpass: 300,
    sweepFrom: 1800,
    scoop: 0,
  },
  tuba: {
    partials: [
      { ratio: 1, share: 0.7, wave: "sawtooth", decay: 1 },
      { ratio: 0.5, share: 0.3, wave: "sine", decay: 1 },
    ],
    attack: 0.03,
    decay: null,
    release: 0.12,
    lowpass: 450,
    sweepFrom: null,
    scoop: 1,
  },
  bell: {
    partials: [
      { ratio: 1, share: 0.6, wave: "sine", decay: 1 },
      { ratio: 2, share: 0.25, wave: "sine", decay: 0.6 },
      { ratio: 3.01, share: 0.15, wave: "sine", decay: 0.35 },
    ],
    attack: 0.005,
    decay: 1.6,
    release: 0.1,
    lowpass: 10000,
    sweepFrom: null,
    scoop: 0,
  },
};

/** The voice whose peak a timbre plays at. */
export function voiceOfTimbre(timbre: Timbre): VoiceId {
  if (timbre === "musicBox" || timbre === "celesta") return "lead";
  if (timbre === "pluck" || timbre === "tuba") return "bass";
  if (timbre === "bell") return "bell";
  return "pad";
}

export interface PlayedNote {
  /** When the last source stops, in audio-clock seconds. */
  readonly stopAt: number;
  readonly peak: number;
}

/**
 * Play one note between `start` and `end` (audio-clock seconds) into `out`.
 * `vel` is 0 to 1; the note peaks at the voice's VOICE_PEAKS level times `vel`.
 */
export function playNote(ctx: BaseAudioContext, out: AudioNode, timbre: Timbre, midi: number, vel: number, start: number, end: number): PlayedNote {
  const spec = INSTRUMENTS[timbre];
  const peak = VOICE_PEAKS[voiceOfTimbre(timbre)] * Math.min(1, Math.max(0, vel));
  const attack = Math.max(MIN_RAMP_SECONDS, spec.attack);
  const held = spec.decay === null;
  const length = Math.max(end - start, attack + MIN_RAMP_SECONDS);
  const stopAt = held ? start + length + spec.release : start + attack + (spec.decay as number);
  const hz = midiToHz(midi);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 0.7;
  if (spec.sweepFrom !== null) {
    filter.frequency.setValueAtTime(spec.sweepFrom, start);
    filter.frequency.exponentialRampToValueAtTime(spec.lowpass, start + 0.25);
  } else {
    filter.frequency.value = spec.lowpass;
  }
  filter.connect(out);

  for (const p of spec.partials) {
    const level = ctx.createGain();
    const g = level.gain;
    const top = Math.max(0.0002, peak * p.share);
    g.setValueAtTime(0.0001, start);
    g.linearRampToValueAtTime(top, start + attack);
    if (held) {
      g.setValueAtTime(top, start + length);
      g.exponentialRampToValueAtTime(0.0001, stopAt);
    } else {
      g.exponentialRampToValueAtTime(0.0001, start + attack + (spec.decay as number) * p.decay);
    }
    level.connect(filter);
    const osc = ctx.createOscillator();
    osc.type = p.wave;
    const f = hz * p.ratio;
    if (spec.scoop > 0) {
      osc.frequency.setValueAtTime(f * 2 ** (-spec.scoop / 12), start);
      osc.frequency.exponentialRampToValueAtTime(f, start + 0.06);
    } else {
      osc.frequency.setValueAtTime(f, start);
    }
    if (p.detune !== undefined) osc.detune.value = p.detune;
    osc.connect(level);
    osc.start(start);
    osc.stop(stopAt + 0.02);
  }
  return { stopAt, peak };
}
