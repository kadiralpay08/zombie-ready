// The pure side of the Sound_Effects (game-feel Requirement 14): which effect belongs to which moment,
// what each effect is made of, and the caps on length and volume. No DOM and no audio here, so it is
// testable without a browser. sound.ts turns these plans into Web Audio calls.

export const SOUND_EFFECT_IDS = ["thunder", "creak", "giggle", "puff", "chime"] as const;
export type SoundEffectId = (typeof SOUND_EFFECT_IDS)[number];

/** Requirement 14.6: no effect plays longer than this many seconds. */
export const MAX_EFFECT_SECONDS = 2;
/** Requirement 14.6: one fixed, moderate master volume (0 to 1) for every effect. */
export const MASTER_VOLUME = 0.2;

/** One sound inside an effect: a pitched tone that glides from `from` to `to` Hz, or a burst of noise. */
export interface Voice {
  readonly kind: "tone" | "noise";
  readonly wave: "sine" | "triangle" | "sawtooth";
  /** Start and end pitch in Hz (tones only). */
  readonly from: number;
  readonly to: number;
  /** Seconds after the effect starts. */
  readonly at: number;
  /** Seconds the voice lasts. */
  readonly dur: number;
  /** Peak level before the master volume, 0 to 1. */
  readonly gain: number;
  /** Low-pass cutoff in Hz, to soften the voice. */
  readonly lowpass: number;
}

const tone = (wave: Voice["wave"], from: number, to: number, at: number, dur: number, gain: number, lowpass = 6000): Voice => ({
  kind: "tone",
  wave,
  from,
  to,
  at,
  dur,
  gain,
  lowpass,
});
const noise = (at: number, dur: number, gain: number, lowpass: number): Voice => ({ kind: "noise", wave: "sine", from: 0, to: 0, at, dur, gain, lowpass });

/** Five original effects, built from plain oscillators and noise. No recording and no third-party sound. */
export const SOUND_PLANS: Readonly<Record<SoundEffectId, readonly Voice[]>> = {
  // A low rumble that rolls away.
  thunder: [noise(0, 1.8, 0.9, 320), tone("sine", 70, 38, 0, 1.6, 0.8, 200)],
  // A slow wooden creak: a wobbling saw that sags in pitch, then a short answer.
  creak: [tone("sawtooth", 190, 95, 0, 0.5, 0.35, 700), tone("sawtooth", 120, 210, 0.3, 0.3, 0.3, 700)],
  // Four quick rising blips, a friendly "hee hee hee hee".
  giggle: [
    tone("triangle", 700, 1000, 0, 0.12, 0.6),
    tone("triangle", 800, 1150, 0.17, 0.12, 0.6),
    tone("triangle", 900, 1300, 0.34, 0.13, 0.6),
    tone("triangle", 1000, 1450, 0.51, 0.18, 0.6),
  ],
  // A soft puff of air and a small drop in pitch.
  puff: [noise(0, 0.35, 0.6, 1200), tone("sine", 320, 120, 0, 0.3, 0.4, 1000)],
  // Four bell notes climbing, each ringing out.
  chime: [
    tone("sine", 1046.5, 1046.5, 0, 1.1, 0.5),
    tone("sine", 1318.5, 1318.5, 0.25, 1.1, 0.5),
    tone("sine", 1568, 1568, 0.5, 1.1, 0.5),
    tone("sine", 2093, 2093, 0.75, 1.1, 0.4),
  ],
};

/** Seconds from the start of an effect to the end of its last voice. */
export function effectDuration(effect: SoundEffectId): number {
  return Math.max(0, ...SOUND_PLANS[effect].map((v) => v.at + v.dur));
}

/** A moment in the night that may have a sound. */
export type SoundMoment =
  | { readonly kind: "nightStart" }
  | { readonly kind: "roomChange" }
  | { readonly kind: "event"; readonly passed: boolean; readonly meterAfter: number; readonly dawn: boolean }
  | { readonly kind: "decision"; readonly correct: boolean; readonly meterAfter: number; readonly dawn: boolean };

/**
 * Which effect plays for a moment, or null for none (Requirement 14.4). The candle puff wins over everything
 * at meter 0; the dawn chime wins over the giggle at Dawn.
 */
export function effectFor(moment: SoundMoment): SoundEffectId | null {
  switch (moment.kind) {
    case "nightStart":
      return "thunder";
    case "roomChange":
      return "creak";
    case "event":
      if (moment.meterAfter <= 0) return "puff";
      if (moment.dawn) return "chime";
      return moment.passed ? "giggle" : null;
    case "decision":
      if (moment.meterAfter <= 0) return "puff";
      if (moment.dawn) return "chime";
      return moment.correct ? "giggle" : null;
  }
}

export type SoundToggleText = "sound.toggle.on" | "sound.toggle.off" | "sound.toggle.unavailable";

/** What the Sound_Toggle shows (Requirements 14.2 and 14.8): pressed only while sound is on and works. */
export function toggleView(soundOn: boolean, unavailable: boolean): { readonly pressed: boolean; readonly textKey: SoundToggleText } {
  if (unavailable) return { pressed: false, textKey: "sound.toggle.unavailable" };
  return soundOn ? { pressed: true, textKey: "sound.toggle.on" } : { pressed: false, textKey: "sound.toggle.off" };
}
