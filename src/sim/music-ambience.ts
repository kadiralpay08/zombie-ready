// Ambience of each Threat on the Night_Stage and its Ambience_Cues (soundtrack spec, Requirement 5),
// as plain data. Pure: src/ui/audio/ambience.ts builds the Web Audio nodes from these plans.
import type { ThreatId } from "../model/threat.ts";
import { hashString, xorshift32 } from "./seed.ts";

/**
 * One continuous layer. `noise` is filtered noise whose level (and optionally filter) a slow LFO moves;
 * `crackle` is random short noise ticks; `cicada` is band-passed noise pulsed fast in slow waves;
 * `hum` is a quiet tone with its second harmonic.
 */
export type AmbienceLayer =
  | {
      readonly kind: "noise";
      readonly filter: "lowpass" | "bandpass" | "highpass";
      /** Filter frequency in Hz. */
      readonly freq: number;
      readonly q: number;
      /** Peak level, 0 to 1. The LFO only ever lowers it. */
      readonly gain: number;
      /** LFO rate in Hz and how far (0 to 1 of the gain) it dips. */
      readonly lfoRate: number;
      readonly lfoDepth: number;
      /** How far in Hz the LFO sweeps the filter (0 for none). */
      readonly sweep: number;
    }
  | { readonly kind: "crackle"; readonly freq: number; readonly gain: number; /** Average ticks per second. */ readonly rate: number }
  | { readonly kind: "cicada"; readonly freq: number; readonly gain: number; readonly pulseHz: number; readonly waveRate: number }
  | { readonly kind: "hum"; readonly freq: number; readonly gain: number };

const noise = (filter: "lowpass" | "bandpass" | "highpass", freq: number, q: number, gain: number, lfoRate: number, lfoDepth: number, sweep = 0): AmbienceLayer => ({
  kind: "noise",
  filter,
  freq,
  q,
  gain,
  lfoRate,
  lfoDepth,
  sweep,
});

/** The Ambience of every Threat (Requirement 5.1). Levels add up to at most 1 per Threat. */
export const AMBIENCE: Readonly<Record<ThreatId, readonly AmbienceLayer[]>> = {
  // Rain and wind.
  hurricane: [noise("highpass", 2500, 0.5, 0.45, 0.13, 0.2), noise("bandpass", 450, 0.8, 0.4, 0.07, 0.6, 250)],
  // A deep wind roar with a lighter wind on top.
  tornado: [noise("lowpass", 220, 0.7, 0.6, 0.05, 0.5, 90), noise("bandpass", 700, 1.2, 0.25, 0.11, 0.7, 300)],
  // Rushing water.
  flood: [noise("bandpass", 600, 0.6, 0.55, 1.7, 0.25, 120), noise("lowpass", 300, 0.5, 0.3, 0.09, 0.3)],
  // A soft fire crackle over a low warm bed.
  wildfire: [{ kind: "crackle", freq: 2400, gain: 0.35, rate: 7 }, noise("lowpass", 350, 0.5, 0.3, 0.2, 0.4)],
  // A quiet low bed; the rumble comes with each Event_Card.
  earthquake: [noise("lowpass", 120, 0.6, 0.3, 0.06, 0.4)],
  // A hushed snowy wind.
  winterStorm: [noise("bandpass", 900, 0.9, 0.35, 0.08, 0.7, 350), noise("highpass", 4000, 0.4, 0.12, 0.05, 0.5)],
  // Dry buzzing heat: cicadas over a thin dry bed.
  heatWave: [{ kind: "cicada", freq: 4500, gain: 0.3, pulseHz: 28, waveRate: 0.18 }, noise("highpass", 6000, 0.3, 0.1, 0.1, 0.3)],
  // The fridge hum, until "Lights out".
  powerOutage: [{ kind: "hum", freq: 60, gain: 0.5 }],
};

export type AmbienceCue = "rumble" | "fridgeOff";

/** The event whose card cuts the fridge hum (events.json). */
export const LIGHTS_OUT_EVENT_ID = "lights-out";

/** Seconds the earthquake rumble lasts, swell and fade included (Requirement 5.3: within 3 seconds). */
export const RUMBLE_SECONDS = 2.8;
/** Seconds the fridge hum takes to wind down at "Lights out". */
export const FRIDGE_WIND_DOWN_SECONDS = 0.8;
/** Seconds the Ambience fades in and out (Requirements 5.5 and 9.2). */
export const AMBIENCE_FADE_SECONDS = 1;

/** The Ambience_Cue for an Event_Card, or null (Requirements 5.2 and 5.3). */
export function ambienceCueFor(threat: ThreatId, eventId: string): AmbienceCue | null {
  if (threat === "earthquake") return "rumble";
  if (threat === "powerOutage" && eventId === LIGHTS_OUT_EVENT_ID) return "fridgeOff";
  return null;
}

/** True while the fridge hum should still run: a power-outage night before its "Lights out" card. */
export function fridgeRunning(threat: ThreatId, shownEventIds: readonly string[]): boolean {
  return threat === "powerOutage" && !shownEventIds.includes(LIGHTS_OUT_EVENT_ID);
}

export const THUNDER_DELAY_MIN = 0.6;
export const THUNDER_DELAY_MAX = 1.6;

/** Seconds from the n-th Lightning_Flash event to its thunder, 0.6 to 1.6 (Requirement 5.4). */
export function thunderDelay(seed: number, n: number): number {
  const r = xorshift32(hashString(`thunder:${seed}:${n}`)) / 2 ** 32;
  return Math.round((THUNDER_DELAY_MIN + r * (THUNDER_DELAY_MAX - THUNDER_DELAY_MIN)) * 1000) / 1000;
}

/** The summed peak of a Threat's layers before the Ambience bus. */
export function ambiencePeak(threat: ThreatId): number {
  return AMBIENCE[threat].reduce((sum, layer) => sum + layer.gain, 0);
}
