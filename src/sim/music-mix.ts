// The levels of the Mixer (soundtrack spec, Requirement 9.3). Pure numbers, so the comfort rules are
// testable without a browser. src/ui/audio/ applies them.
import type { VoiceId } from "./music.ts";

/** Peak level of one note of each Music_Voice before the music bus. The pad plays three notes at once. */
export const VOICE_PEAKS: Readonly<Record<VoiceId, number>> = { lead: 0.3, pad: 0.06, bass: 0.3, bell: 0.12 };
/** Notes of a voice that may sound at the same time. */
export const VOICE_POLYPHONY: Readonly<Record<VoiceId, number>> = { lead: 1, pad: 3, bass: 1, bell: 1 };
/** The summed peak of every Music_Voice: 0.3 + 3 × 0.06 + 0.3 + 0.12 = 0.9. */
export const MUSIC_PEAK_SUM = (Object.keys(VOICE_PEAKS) as VoiceId[]).reduce((sum, v) => sum + VOICE_PEAKS[v] * VOICE_POLYPHONY[v], 0);

/** Music bus gain at 100 percent Music_Volume. */
export const MUSIC_MAX_GAIN = 0.2;
/** The Ambience bus gain, fixed. */
export const AMBIENCE_GAIN = 0.05;
/** The effects bus gain; every effect already carries the Sound_Effects' MASTER_VOLUME. */
export const EFFECTS_GAIN = 1;

export const DEFAULT_MUSIC_ON = true;
/** Requirement 8.2: low by default. */
export const DEFAULT_MUSIC_VOLUME = 35;
export const MUSIC_VOLUME_STEP = 5;

/** Requirement 4.2: the Crossfade lasts 1 second. */
export const CROSSFADE_SECONDS = 1;
/** Requirement 7.4: everything fades out within 0.5 seconds when Sound turns off. */
export const MASTER_FADE_SECONDS = 0.3;
/** Requirement 8.4: a volume change reaches the music within 0.3 seconds. */
export const VOLUME_RAMP_SECONDS = 0.1;
/** Requirement 9.2: no sound starts or stops faster than this. */
export const MIN_RAMP_SECONDS = 0.005;

/** The music bus gain for a Music_Volume in percent. */
export function musicBusGain(volume: number): number {
  return (Math.min(100, Math.max(0, volume)) / 100) * MUSIC_MAX_GAIN;
}
