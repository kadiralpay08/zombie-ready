// The Sequencer of the soundtrack spec (Requirements 1 to 4): keys, chords, the six Music_Themes and a
// seeded composer that turns a theme into a Song of plain notes. Pure: no DOM, no Web Audio and no
// randomness other than the seed, so the same seed always gives the same music. src/ui/audio/ plays it.
import { hashString, xorshift32 } from "./seed.ts";

export const THEME_IDS = ["title", "creator", "hunt", "night", "dawn", "zombie"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const VOICE_IDS = ["lead", "pad", "bass", "bell"] as const;
export type VoiceId = (typeof VOICE_IDS)[number];

export type Mode = "minor" | "major";
export type LeadTimbre = "musicBox" | "celesta";
export type BassTimbre = "pluck" | "tuba";

/** A sixteenth note is one step; a bar has 16 steps and a Song has 8 bars (Requirement 1.3). */
export const STEPS_PER_BEAT = 4;
export const STEPS_PER_BAR = 16;
export const BARS = 8;
export const SONG_STEPS = STEPS_PER_BAR * BARS;

/** Every theme is built on A: MIDI 57 is A3. */
export const TONIC_MIDI = 57;

/** Theme_Keys as pitch classes above the tonic. Minor adds the raised seventh for the major V chord. */
export const KEY_PITCH_CLASSES: Readonly<Record<Mode, readonly number[]>> = {
  minor: [0, 2, 3, 5, 7, 8, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
};

/** The scale the melody moves along, step by step (the natural minor, or the major scale). */
export const MOTION_SCALE: Readonly<Record<Mode, readonly number[]>> = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
};

/** Triads as pitch classes above the tonic: root, third, fifth. */
export const CHORDS = {
  i: [0, 3, 7],
  iidim: [2, 5, 8],
  III: [3, 7, 10],
  iv: [5, 8, 0],
  V: [7, 11, 2],
  VI: [8, 0, 3],
  VII: [10, 2, 5],
  I: [0, 4, 7],
  ii: [2, 5, 9],
  iii: [4, 7, 11],
  IV: [5, 9, 0],
  vi: [9, 0, 4],
} as const satisfies Record<string, readonly [number, number, number]>;
export type ChordName = keyof typeof CHORDS;

export type RhythmStyle = "sparse" | "bouncy" | "skip" | "tense" | "warm" | "waddle";
export type BassPattern = "half" | "bounce" | "walk" | "pulse" | "tuba";

export interface ThemeSpec {
  readonly id: ThemeId;
  /** Beats per minute, inclusive (Requirement 2.1). */
  readonly tempo: readonly [number, number];
  /** 0.5 is straight; higher pushes the off-beat eighth later. */
  readonly swing: readonly [number, number];
  readonly mode: Mode;
  readonly lead: LeadTimbre;
  readonly bass: BassTimbre;
  readonly rhythm: RhythmStyle;
  readonly bassPattern: BassPattern;
  /** Chord progressions of 4 or 8 bars; a 4-bar one plays twice. The Night_Theme's are ordered bright to dark. */
  readonly progressions: readonly (readonly ChordName[])[];
  /** True when the pad plays short "pah" chords on beats 2 and 4 instead of holding the bar. */
  readonly padPah: boolean;
  /** True when the Dawn bell counter-melody plays. */
  readonly bell: boolean;
}

/** Pitch range of each Music_Voice, MIDI inclusive (Requirement 1.5). */
export const VOICE_RANGES: Readonly<Record<VoiceId, readonly [number, number]>> = {
  lead: [69, 88],
  pad: [52, 71],
  bass: [33, 52],
  bell: [81, 96],
};

/** The six themes (design, "Themes"). Every progression is original and plain. */
export const THEMES: Readonly<Record<ThemeId, ThemeSpec>> = {
  title: {
    id: "title",
    tempo: [72, 84],
    swing: [0.58, 0.62],
    mode: "minor",
    lead: "musicBox",
    bass: "pluck",
    rhythm: "sparse",
    bassPattern: "half",
    progressions: [
      ["i", "VI", "iv", "V"],
      ["i", "III", "VI", "V"],
    ],
    padPah: false,
    bell: false,
  },
  creator: {
    id: "creator",
    tempo: [104, 120],
    swing: [0.62, 0.66],
    mode: "minor",
    lead: "celesta",
    bass: "pluck",
    rhythm: "bouncy",
    bassPattern: "bounce",
    progressions: [
      ["i", "VII", "VI", "V"],
      ["i", "iv", "VII", "III"],
    ],
    padPah: false,
    bell: false,
  },
  hunt: {
    id: "hunt",
    tempo: [104, 120],
    swing: [0.62, 0.66],
    mode: "minor",
    lead: "musicBox",
    bass: "pluck",
    rhythm: "skip",
    bassPattern: "walk",
    progressions: [
      ["i", "iv", "V", "i"],
      ["i", "VI", "VII", "i"],
    ],
    padPah: false,
    bell: false,
  },
  night: {
    id: "night",
    tempo: [88, 100],
    swing: [0.56, 0.6],
    mode: "minor",
    lead: "celesta",
    bass: "pluck",
    rhythm: "tense",
    bassPattern: "pulse",
    // Bright to dark (Requirement 3.2).
    progressions: [
      ["i", "VI", "III", "VII"],
      ["i", "iv", "VI", "V"],
      ["i", "iidim", "iv", "V"],
    ],
    padPah: false,
    bell: false,
  },
  dawn: {
    id: "dawn",
    tempo: [76, 88],
    swing: [0.5, 0.54],
    mode: "major",
    lead: "musicBox",
    bass: "pluck",
    rhythm: "warm",
    bassPattern: "half",
    // Eight bars that end on I (Requirement 2.2).
    progressions: [["I", "vi", "IV", "V", "I", "IV", "V", "I"]],
    padPah: false,
    bell: true,
  },
  zombie: {
    id: "zombie",
    tempo: [84, 96],
    swing: [0.6, 0.64],
    mode: "minor",
    lead: "musicBox",
    bass: "tuba",
    rhythm: "waddle",
    bassPattern: "tuba",
    progressions: [
      ["i", "iv", "i", "V"],
      ["i", "VI", "iv", "V"],
    ],
    padPah: true,
    bell: false,
  },
};

/** Two-bar melody rhythms as [step, length] pairs inside 32 steps. Each style has its own catchy shapes. */
export const RHYTHMS: Readonly<Record<RhythmStyle, readonly (readonly (readonly [number, number])[])[]>> = {
  sparse: [
    [[0, 6], [6, 2], [8, 8], [16, 4], [20, 4], [24, 8]],
    [[0, 4], [4, 4], [8, 6], [14, 2], [16, 12], [28, 4]],
  ],
  bouncy: [
    [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4], [16, 2], [18, 2], [20, 2], [22, 2], [24, 8]],
    [[0, 3], [3, 1], [4, 2], [6, 2], [8, 4], [12, 4], [16, 3], [19, 1], [20, 4], [24, 4], [28, 4]],
  ],
  skip: [
    [[0, 3], [3, 1], [4, 3], [7, 1], [8, 4], [12, 2], [14, 2], [16, 3], [19, 1], [20, 3], [23, 1], [24, 8]],
    [[0, 2], [2, 2], [4, 3], [7, 1], [8, 6], [14, 2], [16, 3], [19, 1], [20, 4], [24, 8]],
  ],
  tense: [
    [[0, 4], [4, 2], [6, 2], [8, 8], [16, 2], [18, 2], [20, 4], [24, 8]],
    [[0, 6], [6, 2], [8, 4], [12, 4], [16, 4], [20, 4], [24, 8]],
  ],
  warm: [
    [[0, 4], [4, 4], [8, 8], [16, 4], [20, 2], [22, 2], [24, 8]],
    [[0, 6], [6, 2], [8, 8], [16, 6], [22, 2], [24, 8]],
  ],
  waddle: [
    [[0, 2], [4, 2], [8, 4], [12, 2], [14, 2], [16, 2], [20, 2], [24, 8]],
    [[0, 3], [3, 1], [4, 2], [8, 2], [12, 4], [16, 2], [20, 2], [24, 8]],
  ],
};

/** Scale-step moves the contour draws from; repeated values make small steps more likely. */
const MOVES = [-2, -1, -1, 0, 1, 1, 1, 2] as const;

export interface Note {
  readonly voice: VoiceId;
  /** Start step, 0 to 127. */
  readonly step: number;
  /** Length in steps, at least 1. */
  readonly len: number;
  readonly midi: number;
  /** Loudness from 0 to 1, before the instrument's own level. */
  readonly vel: number;
}

export interface Song {
  readonly theme: ThemeId;
  readonly seed: number;
  readonly tempo: number;
  readonly swing: number;
  readonly mode: Mode;
  readonly lead: LeadTimbre;
  readonly bass: BassTimbre;
  /** The chord of each of the 8 bars. */
  readonly chords: readonly ChordName[];
  readonly progressionIndex: number;
  /** Notes sorted by step, then voice. */
  readonly notes: readonly Note[];
}

export interface ComposeOptions {
  /** Night_Mood from 0 to 1; only the Night_Theme reads it. */
  readonly mood?: number;
  /** Loop index: odd loops play a second answer phrase. */
  readonly loop?: number;
}

/** Frequency of a MIDI note in Hz. */
export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Pitch class of a MIDI note above the tonic A, 0 to 11. */
export function pitchClass(midi: number): number {
  return (((midi - TONIC_MIDI) % 12) + 12) % 12;
}

export function inKey(midi: number, mode: Mode): boolean {
  return KEY_PITCH_CLASSES[mode].includes(pitchClass(midi));
}

/**
 * Where the four sixteenths of a beat fall, as fractions of the beat. Swing 0.5 is straight;
 * at 0.6 the off-beat eighth lands at 60 percent of the beat. Strictly increasing and below 1.
 */
export function swungPosition(stepInBeat: number, swing: number): number {
  const s = Math.min(0.75, Math.max(0.5, swing));
  switch (stepInBeat) {
    case 0:
      return 0;
    case 1:
      return s / 2;
    case 2:
      return s;
    default:
      return s + (1 - s) / 2;
  }
}

/** Start of a step in seconds from the start of the Song. Step 128 is the end of the loop. */
export function stepTime(step: number, tempo: number, swing: number): number {
  const beat = Math.floor(step / STEPS_PER_BEAT);
  const within = step - beat * STEPS_PER_BEAT;
  return (beat + swungPosition(within, swing)) * (60 / tempo);
}

/** Seconds one loop of a Song lasts. */
export function songSeconds(song: Pick<Song, "tempo" | "swing">): number {
  return stepTime(SONG_STEPS, song.tempo, song.swing);
}

/** A seeded generator of numbers in [0, 1). */
function generator(key: string): () => number {
  let state = hashString(key) || 1;
  return () => {
    state = xorshift32(state);
    return state / 2 ** 32;
  };
}

const pick = <T>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Night_Mood from 0 (bright) to 1 (dark) (Requirement 3.1). A lower Survival_Meter never makes it brighter
 * and a later hour never makes it darker. A full meter at hour 0 gives 0.25: the night starts a little tense.
 */
export function nightMood(meter: number, hour: number): number {
  const m = Math.min(100, Math.max(0, meter));
  const h = Math.min(72, Math.max(0, hour));
  return Math.round(clamp01(0.8 * (1 - m / 100) + 0.25 - (0.25 * h) / 72) * 100) / 100;
}

/** Which Night_Theme progression plays for a mood: 0 bright, 1 middle, 2 dark (Requirement 3.2). */
export function nightProgressionIndex(mood: number): number {
  const count = THEMES.night.progressions.length;
  return Math.min(count - 1, Math.floor(clamp01(mood) * count));
}

/** The result of a night as the Result screen knows it. */
export type NightOutcome = "dawn" | "zombified" | null;

/** The Music_Theme for a screen id (Requirement 4.1). Unknown screens get the Title_Theme. */
export function themeForScreen(screen: string, outcome: NightOutcome): ThemeId {
  switch (screen) {
    case "household":
    case "creator":
      return "creator";
    case "hunt":
    case "threat":
    case "supplies":
      return "hunt";
    case "night":
      return "night";
    case "result":
      return outcome === "dawn" ? "dawn" : outcome === "zombified" ? "zombie" : "title";
    default:
      return "title";
  }
}

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEME_IDS as readonly string[]).includes(value);
}

/** Every MIDI note of a pitch-class set inside a range, ascending. */
function notesIn(pcs: readonly number[], [lo, hi]: readonly [number, number]): number[] {
  const out: number[] = [];
  for (let m = lo; m <= hi; m++) if (pcs.includes(pitchClass(m))) out.push(m);
  return out;
}

/** The note of `candidates` nearest to `target`; the lower one on a tie. */
function nearest(candidates: readonly number[], target: number): number {
  let best = candidates[0] as number;
  for (const c of candidates) if (Math.abs(c - target) < Math.abs(best - target)) best = c;
  return best;
}

/** Move `from` by `steps` along the motion scale, then fold it back into the range by octaves. */
function moveAlongScale(from: number, steps: number, mode: Mode, range: readonly [number, number]): number {
  const [lo, hi] = range;
  const ladder = notesIn(MOTION_SCALE[mode], [lo - 12, hi + 12]);
  const index = ladder.indexOf(nearest(ladder, from));
  let next = ladder[Math.min(ladder.length - 1, Math.max(0, index + steps))] as number;
  while (next > hi) next -= 12;
  while (next < lo) next += 12;
  return next;
}

function chordOfBar(progression: readonly ChordName[], bar: number): ChordName {
  return progression[bar % progression.length] as ChordName;
}

/** Lead notes for one two-bar phrase, starting at `bar0`, following a rhythm and a contour. */
function phrase(
  rhythm: readonly (readonly [number, number])[],
  contour: readonly number[],
  bar0: number,
  chords: readonly ChordName[],
  mode: Mode,
  anchor: number,
  ending: boolean,
): { notes: Note[]; last: number } {
  const range = VOICE_RANGES.lead;
  const notes: Note[] = [];
  let pitch = anchor;
  rhythm.forEach(([at, len], i) => {
    const step = bar0 * STEPS_PER_BAR + at;
    const bar = Math.floor(step / STEPS_PER_BAR);
    const inBar = step % STEPS_PER_BAR;
    const chord: readonly number[] = CHORDS[chordOfBar(chords, bar)];
    const strong = inBar === 0 || inBar === 8;
    pitch = i === 0 ? pitch : moveAlongScale(pitch, contour[i] ?? 0, mode, range);
    const isLast = ending && i === rhythm.length - 1;
    if (strong || i === 0 || isLast) {
      // Chord tones on beats 1 and 3 (Requirement 1.7); the very last note rests on the tonic if the chord has it.
      const tones: readonly number[] = isLast ? (chord.includes(0) ? [0] : [chord[0] as number]) : chord;
      pitch = nearest(notesIn(tones, range), pitch);
    }
    notes.push({ voice: "lead", step, len, midi: pitch, vel: strong ? 0.85 : 0.65 });
  });
  return { notes, last: pitch };
}

function contourFor(rand: () => number, length: number): number[] {
  return Array.from({ length }, () => pick(rand, MOVES));
}

/** The bass note of a pitch class: the one nearest the middle of the bass range. */
function bassNote(pc: number): number {
  return nearest(notesIn([pc], VOICE_RANGES.bass), 42);
}

/** A bass note one scale step toward `target`, used for pickups into the next bar. */
function approach(target: number, mode: Mode): number {
  return moveAlongScale(target, -1, mode, VOICE_RANGES.bass);
}

function bassBar(pattern: BassPattern, bar: number, chord: readonly number[], nextChord: readonly number[], mode: Mode): Note[] {
  const at = bar * STEPS_PER_BAR;
  const root = bassNote(chord[0] as number);
  const fifth = bassNote(chord[2] as number);
  const third = bassNote(chord[1] as number);
  const nextRoot = bassNote(nextChord[0] as number);
  const n = (step: number, len: number, midi: number, vel: number): Note => ({ voice: "bass", step: at + step, len, midi, vel });
  switch (pattern) {
    case "half":
      return [n(0, 8, root, 0.8), n(8, 8, fifth, 0.6)];
    case "bounce":
      return [n(0, 3, root, 0.85), n(4, 2, fifth, 0.6), n(8, 3, root, 0.75), n(12, 2, fifth, 0.55), n(14, 2, approach(nextRoot, mode), 0.5)];
    case "walk":
      return [n(0, 3, root, 0.8), n(4, 3, third, 0.6), n(8, 3, fifth, 0.7), n(12, 3, approach(nextRoot, mode), 0.55)];
    case "pulse":
      return Array.from({ length: 8 }, (_, i) => n(i * 2, 1, i === 6 ? fifth : root, i % 2 === 0 ? 0.7 : 0.45));
    case "tuba": {
      // Oom on beats 1 and 3, then a two-note waddle into the next root (Requirement 2.3).
      // The second "oom" sits on the fifth below the root where the range allows it.
      const low = fifth > root && fifth - 12 >= VOICE_RANGES.bass[0] ? fifth - 12 : fifth;
      const pickup2 = approach(nextRoot, mode);
      const pickup1 = moveAlongScale(pickup2, -1, mode, VOICE_RANGES.bass);
      return [n(0, 3, root, 0.9), n(8, 3, low, 0.8), n(12, 2, pickup1, 0.6), n(14, 2, pickup2, 0.65)];
    }
  }
}

function padBar(bar: number, chord: readonly number[], pah: boolean): Note[] {
  const used = new Set<number>();
  const voicing = chord.map((pc) => {
    const options = notesIn([pc], VOICE_RANGES.pad).filter((m) => !used.has(m));
    const m = nearest(options, 62);
    used.add(m);
    return m;
  });
  const at = bar * STEPS_PER_BAR;
  if (pah) return [4, 12].flatMap((s) => voicing.map((midi) => ({ voice: "pad" as const, step: at + s, len: 2, midi, vel: 0.7 })));
  return voicing.map((midi) => ({ voice: "pad" as const, step: at, len: STEPS_PER_BAR, midi, vel: 0.6 }));
}

function bellBar(bar: number, chord: readonly number[]): Note[] {
  const at = bar * STEPS_PER_BAR;
  const tones = notesIn(chord, VOICE_RANGES.bell).slice(0, 3);
  return tones.map((midi, i) => ({ voice: "bell" as const, step: at + 2 + i * 4, len: 4, midi, vel: 0.5 }));
}

/**
 * Compose one loop of a Music_Theme (Requirement 1). The melody is a two-bar motif in the form A A' B A'':
 * the motif, the motif fitted to new chords, an answer, and the motif again ending on the tonic.
 */
export function composeTheme(theme: ThemeId, seed: number, options: ComposeOptions = {}): Song {
  const spec = THEMES[theme];
  const rand = generator(`music:${theme}:${seed}`);
  const tempo = spec.tempo[0] + Math.floor(rand() * (spec.tempo[1] - spec.tempo[0] + 1));
  const swing = Math.round((spec.swing[0] + rand() * (spec.swing[1] - spec.swing[0])) * 1000) / 1000;
  const seededProgression = Math.floor(rand() * spec.progressions.length);
  const progressionIndex = theme === "night" ? nightProgressionIndex(options.mood ?? 0) : seededProgression;
  const progression = spec.progressions[progressionIndex] as readonly ChordName[];
  const chords = Array.from({ length: BARS }, (_, bar) => chordOfBar(progression, bar));

  const rhythm = pick(rand, RHYTHMS[spec.rhythm]);
  const contourA = contourFor(rand, rhythm.length);
  const answerRand = generator(`music:${theme}:${seed}:answer:${(options.loop ?? 0) % 2}`);
  const answerRhythm = pick(answerRand, RHYTHMS[spec.rhythm]);
  const contourB = contourFor(answerRand, answerRhythm.length);

  const middle = Math.round((VOICE_RANGES.lead[0] + VOICE_RANGES.lead[1]) / 2);
  const a = phrase(rhythm, contourA, 0, chords, spec.mode, middle, false);
  const a2 = phrase(rhythm, contourA, 2, chords, spec.mode, a.notes[0]?.midi ?? middle, false);
  const b = phrase(answerRhythm, contourB, 4, chords, spec.mode, a2.last, false);
  const a3 = phrase(rhythm, contourA, 6, chords, spec.mode, a.notes[0]?.midi ?? middle, true);
  const lead = [...a.notes, ...a2.notes, ...b.notes, ...a3.notes];

  const harmony = chords.flatMap((name, bar) => {
    const chord = CHORDS[name];
    const next = CHORDS[chords[(bar + 1) % BARS] as ChordName];
    return [...padBar(bar, chord, spec.padPah), ...bassBar(spec.bassPattern, bar, chord, next, spec.mode), ...(spec.bell ? bellBar(bar, chord) : [])];
  });

  const order: Record<VoiceId, number> = { lead: 0, pad: 1, bass: 2, bell: 3 };
  const notes = [...lead, ...harmony].sort((x, y) => x.step - y.step || order[x.voice] - order[y.voice] || x.midi - y.midi);
  return { theme, seed, tempo, swing, mode: spec.mode, lead: spec.lead, bass: spec.bass, chords, progressionIndex, notes };
}
