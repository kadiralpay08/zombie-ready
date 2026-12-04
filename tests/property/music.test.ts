import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  CHORDS,
  SONG_STEPS,
  STEPS_PER_BAR,
  THEMES,
  THEME_IDS,
  VOICE_RANGES,
  composeTheme,
  inKey,
  nightMood,
  nightProgressionIndex,
  pitchClass,
  swungPosition,
} from "../../src/sim/music.ts";

// Soundtrack spec, design "Correctness properties" 1 to 8.
const themeArb = fc.constantFrom(...THEME_IDS);
const seedArb = fc.integer({ min: 0, max: 2 ** 31 - 1 });
const optionsArb = fc.record({ mood: fc.double({ min: 0, max: 1, noNaN: true }), loop: fc.nat({ max: 50 }) });

describe("Sequencer properties", () => {
  it("Property 1: the same theme, seed and options give an equal Song", () => {
    fc.assert(fc.property(themeArb, seedArb, optionsArb, (theme, seed, options) => {
      expect(composeTheme(theme, seed, options)).toEqual(composeTheme(theme, seed, options));
    }), { numRuns: 150 });
  });

  it("Property 2 and 3: every note is in the key, in its voice range and inside the loop", () => {
    fc.assert(fc.property(themeArb, seedArb, optionsArb, (theme, seed, options) => {
      const song = composeTheme(theme, seed, options);
      for (const n of song.notes) {
        if (!inKey(n.midi, THEMES[theme].mode)) return false;
        const [lo, hi] = VOICE_RANGES[n.voice];
        if (n.midi < lo || n.midi > hi) return false;
        if (n.step < 0 || n.len < 1 || n.step + n.len > SONG_STEPS) return false;
        if (n.vel <= 0 || n.vel > 1) return false;
      }
      return true;
    }), { numRuns: 300 });
  });

  it("Property 4: lead notes on beats 1 and 3 are tones of the bar's chord", () => {
    fc.assert(fc.property(themeArb, seedArb, optionsArb, (theme, seed, options) => {
      const song = composeTheme(theme, seed, options);
      return song.notes
        .filter((n) => n.voice === "lead" && n.step % 8 === 0)
        .every((n) => (CHORDS[song.chords[Math.floor(n.step / STEPS_PER_BAR)]!] as readonly number[]).includes(pitchClass(n.midi)));
    }), { numRuns: 300 });
  });

  it("Property 5: the tempo and swing stay inside the theme's ranges", () => {
    fc.assert(fc.property(themeArb, seedArb, (theme, seed) => {
      const { tempo, swing } = composeTheme(theme, seed);
      const spec = THEMES[theme];
      return Number.isInteger(tempo) && tempo >= spec.tempo[0] && tempo <= spec.tempo[1] && swing >= spec.swing[0] && swing <= spec.swing[1];
    }), { numRuns: 300 });
  });

  it("Property 6: swing keeps the four sixteenths of a beat in order and inside the beat", () => {
    fc.assert(fc.property(fc.double({ min: 0.5, max: 0.7, noNaN: true }), (swing) => {
      const positions = [0, 1, 2, 3].map((s) => swungPosition(s, swing));
      return positions.every((p, i) => p >= 0 && p < 1 && (i === 0 || p > positions[i - 1]!));
    }));
  });

  it("Property 7: the Night_Mood stays in [0, 1], never brightens as the meter falls and never darkens as the hour rises", () => {
    const meter = fc.integer({ min: 0, max: 100 });
    const hour = fc.integer({ min: 0, max: 72 });
    fc.assert(fc.property(meter, meter, hour, hour, (m1, m2, h1, h2) => {
      const [lowM, highM] = m1 <= m2 ? [m1, m2] : [m2, m1];
      const [early, late] = h1 <= h2 ? [h1, h2] : [h2, h1];
      const mood = nightMood(m1, h1);
      return mood >= 0 && mood <= 1 && nightMood(lowM, h1) >= nightMood(highM, h1) && nightMood(m1, late) <= nightMood(m1, early);
    }), { numRuns: 500 });
  });

  it("Property 8: a darker mood never picks a brighter Night_Theme progression", () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (a, b) => {
      const [lo, hi] = a <= b ? [a, b] : [b, a];
      return nightProgressionIndex(lo) <= nightProgressionIndex(hi);
    }));
  });
});
