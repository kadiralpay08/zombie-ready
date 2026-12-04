// The Music_Scheduler (soundtrack spec, Requirements 3.3 and 4): plays Songs from the Sequencer with
// Web Audio. A short timer schedules every note that starts within the look-ahead window on the audio
// clock, so timing never depends on the frame rate. Each theme plays on its own deck; changing the
// theme crossfades the decks in 1 second.
import { THEMES, composeTheme, songSeconds, stepTime } from "../../sim/music.ts";
import type { Note, Song, ThemeId } from "../../sim/music.ts";
import { CROSSFADE_SECONDS } from "../../sim/music-mix.ts";
import { playNote } from "./instruments.ts";
import type { Timbre } from "./instruments.ts";
import { rampParam } from "./mixer.ts";

/** Seconds ahead of the audio clock that notes are scheduled. */
export const LOOKAHEAD_SECONDS = 0.15;
/** How often the scheduler wakes up, in milliseconds. */
export const TICK_MS = 25;
/** The first note of a new deck starts this long after the request. */
export const START_DELAY_SECONDS = 0.05;

export interface IntervalTimers {
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}

const browserTimers: IntervalTimers = {
  setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
  clearInterval: (handle) => globalThis.clearInterval(handle as ReturnType<typeof setInterval>),
};

export interface SchedulerOptions {
  readonly ctx: BaseAudioContext;
  readonly out: AudioNode;
  readonly seed: number;
  /** The Night_Mood, read at the start of every Night_Theme loop. */
  readonly getMood: () => number;
  readonly timers?: IntervalTimers;
}

export interface MusicScheduler {
  /** Play a theme, crossfading from whatever plays. Asking for the theme that plays does nothing. */
  play(theme: ThemeId): void;
  /** The theme that plays (not fading out), or null. */
  current(): ThemeId | null;
  /** The Song of the current deck's loop, or null. */
  song(): Song | null;
  /** Fade everything out over `seconds`. */
  stop(seconds: number): void;
  /** Schedule notes up to the look-ahead; the timer calls it, tests may too. */
  tick(): void;
  /** Notes scheduled so far, for the dev mirror and tests. */
  notesScheduled(): number;
  /** Decks still connected, the fading ones included. */
  deckCount(): number;
  dispose(): void;
}

interface Deck {
  readonly theme: ThemeId;
  readonly gain: GainNode;
  song: Song;
  loop: number;
  loopStart: number;
  next: number;
  /** Audio-clock time after which a fading deck is removed, or null while it plays. */
  removeAt: number | null;
}

export function timbreFor(song: Song, note: Note): Timbre {
  switch (note.voice) {
    case "lead":
      return song.lead;
    case "bass":
      return song.bass;
    case "bell":
      return "bell";
    case "pad":
      return THEMES[song.theme].padPah ? "padShort" : "pad";
  }
}

export function createMusicScheduler(options: SchedulerOptions): MusicScheduler {
  const { ctx, out, seed, getMood } = options;
  const timers = options.timers ?? browserTimers;
  let decks: Deck[] = [];
  let handle: unknown = null;
  let scheduled = 0;

  const compose = (theme: ThemeId, loop: number): Song => composeTheme(theme, seed, { mood: getMood(), loop });

  function ensureTimer(): void {
    if (handle === null && decks.length > 0) handle = timers.setInterval(() => scheduler.tick(), TICK_MS);
    if (handle !== null && decks.length === 0) {
      timers.clearInterval(handle);
      handle = null;
    }
  }

  function fade(deck: Deck, now: number, seconds: number): void {
    if (deck.removeAt !== null) return;
    rampParam(deck.gain.gain, 0, now, seconds);
    deck.removeAt = now + seconds + 0.05;
  }

  function scheduleDeck(deck: Deck, now: number, horizon: number): void {
    for (;;) {
      if (deck.next >= deck.song.notes.length) {
        deck.loopStart += songSeconds(deck.song);
        deck.loop += 1;
        deck.song = compose(deck.theme, deck.loop);
        deck.next = 0;
      }
      const note = deck.song.notes[deck.next] as Note;
      const start = deck.loopStart + stepTime(note.step, deck.song.tempo, deck.song.swing);
      if (start > horizon) return;
      // A fading deck schedules nothing that would start after it is gone.
      if (deck.removeAt !== null && start >= deck.removeAt) return;
      deck.next += 1;
      // Notes that fell behind (a suspended tab, a slow tick) are skipped instead of piling up.
      if (start < now - 0.02) continue;
      const end = deck.loopStart + stepTime(note.step + note.len, deck.song.tempo, deck.song.swing);
      playNote(ctx, deck.gain, timbreFor(deck.song, note), note.midi, note.vel, start, end);
      scheduled += 1;
    }
  }

  const scheduler: MusicScheduler = {
    play(theme) {
      const now = ctx.currentTime;
      const live = decks.find((d) => d.removeAt === null);
      if (live?.theme === theme) return;
      if (live !== undefined) fade(live, now, CROSSFADE_SECONDS);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + CROSSFADE_SECONDS);
      gain.connect(out);
      decks.push({ theme, gain, song: compose(theme, 0), loop: 0, loopStart: now + START_DELAY_SECONDS, next: 0, removeAt: null });
      ensureTimer();
      scheduler.tick();
    },
    current: () => decks.find((d) => d.removeAt === null)?.theme ?? null,
    song: () => decks.find((d) => d.removeAt === null)?.song ?? null,
    stop(seconds) {
      const now = ctx.currentTime;
      for (const deck of decks) fade(deck, now, seconds);
    },
    tick() {
      const now = ctx.currentTime;
      const horizon = now + LOOKAHEAD_SECONDS;
      for (const deck of decks) scheduleDeck(deck, now, horizon);
      const gone = decks.filter((d) => d.removeAt !== null && now >= d.removeAt);
      for (const deck of gone) deck.gain.disconnect();
      if (gone.length > 0) decks = decks.filter((d) => !gone.includes(d));
      ensureTimer();
    },
    notesScheduled: () => scheduled,
    deckCount: () => decks.length,
    dispose() {
      for (const deck of decks) deck.gain.disconnect();
      decks = [];
      ensureTimer();
    },
  };
  return scheduler;
}
