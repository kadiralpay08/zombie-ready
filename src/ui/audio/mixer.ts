// The Mixer of the soundtrack spec (Requirement 9.1): music, ambience and effects buses, then a master
// gain, a compressor and a limiter, before the speakers. Every level change is a ramp, never a jump.
import { AMBIENCE_GAIN, EFFECTS_GAIN, MIN_RAMP_SECONDS } from "../../sim/music-mix.ts";

export const BUS_IDS = ["music", "ambience", "effects", "master"] as const;
export type BusId = (typeof BUS_IDS)[number];

/** Compressor and limiter settings (design, "Mixer"). */
export const COMPRESSOR = { threshold: -20, knee: 12, ratio: 3, attack: 0.01, release: 0.25 } as const;
export const LIMITER = { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 } as const;

export interface Mixer {
  readonly music: GainNode;
  readonly ambience: GainNode;
  readonly effects: GainNode;
  readonly master: GainNode;
  /** Ramp a bus to a level over `seconds` (at least 5 ms). */
  setBus(bus: BusId, value: number, seconds: number): void;
  /** The level each bus is heading to. */
  targets(): Readonly<Record<BusId, number>>;
  dispose(): void;
}

function setDynamics(node: DynamicsCompressorNode, s: { threshold: number; knee: number; ratio: number; attack: number; release: number }): void {
  node.threshold.value = s.threshold;
  node.knee.value = s.knee;
  node.ratio.value = s.ratio;
  node.attack.value = s.attack;
  node.release.value = s.release;
}

/** Ramp an AudioParam from where it is now to `value`. */
export function rampParam(param: AudioParam, value: number, now: number, seconds: number): void {
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  param.linearRampToValueAtTime(value, now + Math.max(MIN_RAMP_SECONDS, seconds));
}

export function createMixer(ctx: BaseAudioContext): Mixer {
  const compressor = ctx.createDynamicsCompressor();
  setDynamics(compressor, COMPRESSOR);
  const limiter = ctx.createDynamicsCompressor();
  setDynamics(limiter, LIMITER);
  const master = ctx.createGain();
  const music = ctx.createGain();
  const ambience = ctx.createGain();
  const effects = ctx.createGain();
  // The music bus starts silent and is ramped up by the Soundtrack; the Ambience and the music fade in on their own gains.
  const targets: Record<BusId, number> = { music: 0, ambience: AMBIENCE_GAIN, effects: EFFECTS_GAIN, master: 1 };
  music.gain.value = 0;
  ambience.gain.value = AMBIENCE_GAIN;
  effects.gain.value = EFFECTS_GAIN;
  master.gain.value = 1;
  music.connect(master);
  ambience.connect(master);
  effects.connect(master);
  master.connect(compressor);
  compressor.connect(limiter);
  limiter.connect(ctx.destination);
  const nodes: Record<BusId, GainNode> = { music, ambience, effects, master };
  return {
    music,
    ambience,
    effects,
    master,
    setBus(bus, value, seconds) {
      targets[bus] = value;
      rampParam(nodes[bus].gain, value, ctx.currentTime, seconds);
    },
    targets: () => ({ ...targets }),
    dispose() {
      limiter.disconnect();
    },
  };
}
