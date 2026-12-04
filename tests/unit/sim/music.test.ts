import { describe, expect, it } from "vitest";
import {
  BARS,
  CHORDS,
  KEY_PITCH_CLASSES,
  RHYTHMS,
  SONG_STEPS,
  STEPS_PER_BAR,
  THEMES,
  THEME_IDS,
  VOICE_RANGES,
  composeTheme,
  inKey,
  midiToHz,
  nightMood,
  nightProgressionIndex,
  pitchClass,
  songSeconds,
  stepTime,
  swungPosition,
  themeForScreen,
} from "../../../src/sim/music.ts";
import type { ChordName } from "../../../src/sim/music.ts";

// Soundtrack spec, Requirements 1 to 4.
describe("music theory", () => {
  it("converts MIDI to Hz and reads pitch classes above A", () => {
    expect(midiToHz(69)).toBeCloseTo(440, 6);
    expect(midiToHz(57)).toBeCloseTo(220, 6);
    expect(pitchClass(57)).toBe(0);
    expect(pitchClass(68)).toBe(11);
    expect(pitchClass(45)).toBe(0);
    expect(inKey(68, "minor")).toBe(true);
    expect(inKey(61, "minor")).toBe(false);
    expect(inKey(61, "major")).toBe(true);
  });

  it("every chord a theme uses lies inside that theme's key", () => {
    for (const id of THEME_IDS) {
      const spec = THEMES[id];
      for (const progression of spec.progressions) {
        expect([4, 8], id).toContain(progression.length);
        for (const name of progression) for (const pc of CHORDS[name]) expect(KEY_PITCH_CLASSES[spec.mode], `${id} ${name}`).toContain(pc);
      }
    }
  });

  it("the theme table matches Requirement 2.1 and 2.2", () => {
    expect(THEMES.title.tempo).toEqual([72, 84]);
    expect(THEMES.creator.tempo).toEqual([104, 120]);
    expect(THEMES.hunt.tempo).toEqual([104, 120]);
    expect(THEMES.night.tempo).toEqual([88, 100]);
    expect(THEMES.dawn.tempo).toEqual([76, 88]);
    expect(THEMES.zombie.tempo).toEqual([84, 96]);
    for (const id of THEME_IDS) expect(THEMES[id].mode, id).toBe(id === "dawn" ? "major" : "minor");
    for (const id of THEME_IDS.filter((t) => t !== "dawn")) expect(THEMES[id].swing[0], id).toBeGreaterThan(0.5);
    expect(THEMES.zombie.bass).toBe("tuba");
    expect(THEMES.night.progressions.length).toBeGreaterThanOrEqual(3);
  });

  it("every rhythm fits two bars and starts on the downbeat", () => {
    for (const [style, list] of Object.entries(RHYTHMS)) {
      for (const rhythm of list) {
        expect(rhythm[0]?.[0], style).toBe(0);
        for (const [at, len] of rhythm) {
          expect(len, style).toBeGreaterThanOrEqual(1);
          expect(at + len, style).toBeLessThanOrEqual(2 * STEPS_PER_BAR);
        }
      }
    }
  });

  it("swing moves the off-beat eighth later and keeps a beat a beat", () => {
    expect([0, 1, 2, 3].map((s) => swungPosition(s, 0.5))).toEqual([0, 0.25, 0.5, 0.75]);
    expect(swungPosition(2, 0.6)).toBeCloseTo(0.6, 9);
    expect(stepTime(4, 120, 0.6)).toBeCloseTo(0.5, 9);
    expect(stepTime(2, 120, 0.6)).toBeCloseTo(0.3, 9);
    expect(songSeconds({ tempo: 120, swing: 0.6 })).toBeCloseTo(16, 9);
  });
});

describe("composeTheme", () => {
  it("is deterministic for the same theme, seed and options (Requirement 1.2)", () => {
    for (const id of THEME_IDS) {
      expect(composeTheme(id, 42, { mood: 0.5, loop: 1 })).toEqual(composeTheme(id, 42, { mood: 0.5, loop: 1 }));
    }
    const a = THEME_IDS.map((id) => JSON.stringify(composeTheme(id, 1).notes));
    const b = THEME_IDS.map((id) => JSON.stringify(composeTheme(id, 2).notes));
    expect(a).not.toEqual(b);
  });

  it("gives 8 bars with every voice, in key and in range (Requirements 1.3 to 1.5)", () => {
    for (const id of THEME_IDS) {
      const song = composeTheme(id, 7);
      expect(song.chords).toHaveLength(BARS);
      const voices = new Set(song.notes.map((n) => n.voice));
      expect([...voices].sort(), id).toEqual(THEMES[id].bell ? ["bass", "bell", "lead", "pad"] : ["bass", "lead", "pad"]);
      for (const n of song.notes) {
        expect(inKey(n.midi, song.mode), `${id} ${n.voice} ${n.midi}`).toBe(true);
        expect(n.midi).toBeGreaterThanOrEqual(VOICE_RANGES[n.voice][0]);
        expect(n.midi).toBeLessThanOrEqual(VOICE_RANGES[n.voice][1]);
        expect(n.step + n.len).toBeLessThanOrEqual(SONG_STEPS);
      }
    }
  });

  it("repeats the motif rhythm in bars 1-2, 3-4 and 7-8 (A A' B A'', Requirement 1.6)", () => {
    for (const id of THEME_IDS) {
      const lead = composeTheme(id, 11).notes.filter((n) => n.voice === "lead");
      const rhythmOf = (bar0: number) =>
        lead.filter((n) => n.step >= bar0 * STEPS_PER_BAR && n.step < (bar0 + 2) * STEPS_PER_BAR).map((n) => [n.step - bar0 * STEPS_PER_BAR, n.len]);
      expect(rhythmOf(2), id).toEqual(rhythmOf(0));
      expect(rhythmOf(6), id).toEqual(rhythmOf(0));
    }
  });

  it("the Dawn_Theme ends each loop on the tonic chord and the tonic note (Requirement 2.2)", () => {
    for (const seed of [1, 2, 3, 99]) {
      const song = composeTheme("dawn", seed);
      expect(song.chords[BARS - 1]).toBe("I");
      const lead = song.notes.filter((n) => n.voice === "lead");
      expect(pitchClass(lead[lead.length - 1]!.midi)).toBe(0);
    }
  });

  it("the Zombie_Theme bass plays oom on beats 1 and 3 with a two-note pickup (Requirement 2.3)", () => {
    const song = composeTheme("zombie", 5);
    for (let bar = 0; bar < BARS; bar++) {
      const steps = song.notes.filter((n) => n.voice === "bass" && Math.floor(n.step / STEPS_PER_BAR) === bar).map((n) => n.step % STEPS_PER_BAR);
      expect(steps).toEqual([0, 8, 12, 14]);
      const pah = song.notes.filter((n) => n.voice === "pad" && Math.floor(n.step / STEPS_PER_BAR) === bar).map((n) => n.step % STEPS_PER_BAR);
      expect(new Set(pah)).toEqual(new Set([4, 12]));
    }
  });

  it("the Night_Theme follows the mood and keeps its tempo (Requirement 3.2)", () => {
    const bright = composeTheme("night", 3, { mood: 0 });
    const dark = composeTheme("night", 3, { mood: 1 });
    expect(bright.progressionIndex).toBe(0);
    expect(dark.progressionIndex).toBe(2);
    expect(dark.chords).toContain("iidim" satisfies ChordName);
    expect(dark.tempo).toBe(bright.tempo);
    expect(dark.swing).toBe(bright.swing);
  });

  it("odd loops play a different answer phrase but the same motif", () => {
    const even = composeTheme("hunt", 8, { loop: 0 }).notes.filter((n) => n.voice === "lead");
    const odd = composeTheme("hunt", 8, { loop: 1 }).notes.filter((n) => n.voice === "lead");
    const bars = (notes: typeof even, from: number, to: number) => notes.filter((n) => n.step >= from * 16 && n.step < to * 16);
    expect(bars(odd, 0, 2)).toEqual(bars(even, 0, 2));
    expect(composeTheme("hunt", 8, { loop: 2 })).toEqual(composeTheme("hunt", 8, { loop: 0 }));
  });
});

describe("Night_Mood and the screen map", () => {
  it("starts a little tense, darkens as the meter falls and brightens near dawn (Requirement 3.1)", () => {
    expect(nightMood(100, 0)).toBe(0.25);
    expect(nightMood(0, 0)).toBe(1);
    expect(nightMood(100, 72)).toBe(0);
    expect(nightMood(30, 30)).toBeGreaterThan(nightMood(60, 30));
    expect(nightMood(50, 68)).toBeLessThan(nightMood(50, 10));
    expect(nightProgressionIndex(0)).toBe(0);
    expect(nightProgressionIndex(0.5)).toBe(1);
    expect(nightProgressionIndex(1)).toBe(2);
  });

  it("maps every screen to its theme (Requirement 4.1)", () => {
    expect(themeForScreen("title", null)).toBe("title");
    expect(themeForScreen("manual", null)).toBe("title");
    expect(themeForScreen("household", null)).toBe("creator");
    expect(themeForScreen("creator", null)).toBe("creator");
    expect(themeForScreen("hunt", null)).toBe("hunt");
    expect(themeForScreen("threat", null)).toBe("hunt");
    expect(themeForScreen("supplies", null)).toBe("hunt");
    expect(themeForScreen("night", null)).toBe("night");
    expect(themeForScreen("result", "dawn")).toBe("dawn");
    expect(themeForScreen("result", "zombified")).toBe("zombie");
    expect(themeForScreen("result", null)).toBe("title");
    expect(themeForScreen("anything-new", null)).toBe("title");
  });
});
