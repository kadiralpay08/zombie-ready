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

// ---- Soundtrack spec (Lane F), Requirement 6: Game_Effects and footsteps. Additions only. ----

/** Short game sounds of the soundtrack spec. Wick's giggle is the existing "giggle" effect. */
export const GAME_EFFECT_IDS = ["cupboard", "drawer", "itemFound", "bagPop", "door", "cardFlip", "stamp", "drip", "sparkle"] as const;
export type GameEffectId = (typeof GAME_EFFECT_IDS)[number];
/** Every effect the engine can play by id. */
export type AnyEffectId = SoundEffectId | GameEffectId;

/** The Game_Effects, built from plain oscillators and noise like the five Sound_Effects. */
export const GAME_SOUND_PLANS: Readonly<Record<GameEffectId, readonly Voice[]>> = {
  // A wooden door swings, then settles with a soft knock.
  cupboard: [tone("sawtooth", 240, 170, 0, 0.35, 0.22, 900), noise(0.3, 0.12, 0.45, 500), tone("sine", 110, 70, 0.3, 0.18, 0.5, 400)],
  // A drawer slides out and stops.
  drawer: [noise(0, 0.35, 0.35, 1500), tone("triangle", 160, 150, 0, 0.35, 0.15, 600), noise(0.33, 0.08, 0.5, 700)],
  // A bright little arpeggio: you found it.
  itemFound: [
    tone("sine", 880, 880, 0, 0.5, 0.4),
    tone("sine", 1108.73, 1108.73, 0.08, 0.5, 0.4),
    tone("sine", 1318.51, 1318.51, 0.16, 0.5, 0.4),
    tone("sine", 1760, 1760, 0.24, 0.6, 0.35),
  ],
  // A round pop as an item drops into the go-bag.
  bagPop: [tone("sine", 300, 900, 0, 0.09, 0.5), noise(0, 0.06, 0.35, 3000), tone("triangle", 600, 500, 0.06, 0.2, 0.3)],
  // A long, friendly door creak and the latch.
  door: [tone("sawtooth", 140, 230, 0, 0.7, 0.28, 800), tone("sawtooth", 230, 160, 0.55, 0.5, 0.22, 800), noise(1.05, 0.06, 0.5, 4000)],
  // Paper flipping over.
  cardFlip: [noise(0, 0.12, 0.5, 5000), noise(0.06, 0.1, 0.3, 2500)],
  // A rubber stamp landing: a soft thunk.
  stamp: [tone("sine", 160, 60, 0, 0.25, 0.7, 500), noise(0, 0.1, 0.5, 900)],
  // One drop of candle wax: a gentle plip.
  drip: [tone("sine", 1400, 2400, 0, 0.09, 0.4), tone("sine", 900, 700, 0.1, 0.25, 0.2)],
  // A rising twinkle for a correct answer.
  sparkle: [
    tone("sine", 1568, 1568, 0, 0.4, 0.3),
    tone("sine", 2093, 2093, 0.06, 0.4, 0.3),
    tone("sine", 2637, 2637, 0.12, 0.45, 0.3),
    tone("triangle", 3136, 3136, 0.18, 0.5, 0.25),
  ],
};

export function isGameEffectId(value: unknown): value is GameEffectId {
  return typeof value === "string" && (GAME_EFFECT_IDS as readonly string[]).includes(value);
}

/** The Voices of any effect id. */
export function voicesFor(effect: AnyEffectId): readonly Voice[] {
  return isGameEffectId(effect) ? GAME_SOUND_PLANS[effect] : SOUND_PLANS[effect];
}

/** Footstep_Surfaces for Walk_Mode (Requirement 6.2). */
export const FOOTSTEP_SURFACES = ["wood", "tile", "carpet", "grass", "concrete"] as const;
export type FootstepSurface = (typeof FOOTSTEP_SURFACES)[number];
/** Consecutive footsteps cycle through this many variants. */
export const FOOTSTEP_VARIANTS = 4;

interface StepSound {
  /** The body of the step: a low thump in Hz and its level. */
  readonly thumpHz: number;
  readonly thumpGain: number;
  /** The surface noise: low-pass cutoff in Hz and its level. */
  readonly noiseLowpass: number;
  readonly noiseGain: number;
  readonly dur: number;
}

const STEP_SOUNDS: Readonly<Record<FootstepSurface, StepSound>> = {
  wood: { thumpHz: 180, thumpGain: 0.5, noiseLowpass: 1800, noiseGain: 0.35, dur: 0.14 },
  tile: { thumpHz: 260, thumpGain: 0.25, noiseLowpass: 7000, noiseGain: 0.45, dur: 0.08 },
  carpet: { thumpHz: 110, thumpGain: 0.35, noiseLowpass: 500, noiseGain: 0.3, dur: 0.12 },
  grass: { thumpHz: 140, thumpGain: 0.15, noiseLowpass: 4500, noiseGain: 0.3, dur: 0.18 },
  concrete: { thumpHz: 150, thumpGain: 0.3, noiseLowpass: 3200, noiseGain: 0.4, dur: 0.09 },
};

const VARIANT_PITCH = [-0.04, 0.03, -0.01, 0.05] as const;

/** One footstep on a surface. Variants 0 to 3 shift pitch and level a little, so a walk never sounds mechanical. */
export function footstepVoices(surface: FootstepSurface, variant: number): readonly Voice[] {
  const s = STEP_SOUNDS[surface];
  const v = ((Math.floor(variant) % FOOTSTEP_VARIANTS) + FOOTSTEP_VARIANTS) % FOOTSTEP_VARIANTS;
  const f = 1 + (VARIANT_PITCH[v] as number);
  const level = 1 - 0.06 * (v % 2);
  const voices: Voice[] = [
    noise(0, s.dur, s.noiseGain * level, s.noiseLowpass * f),
    tone("sine", s.thumpHz * f, s.thumpHz * f * 0.7, 0, s.dur + 0.04, s.thumpGain * level, 600),
  ];
  // Grass rustles twice.
  if (surface === "grass") voices.push(noise(0.05, s.dur * 0.8, s.noiseGain * 0.6 * level, s.noiseLowpass * 0.8));
  return voices;
}