import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { DEFAULT_SETTINGS, checkState, emptyState, musicSettings } from "../../../src/services/app-state.ts";
import { exportState, importState } from "../../../src/services/export-import.ts";

// Soundtrack spec, Requirements 8.2, 8.4 and 8.5.
const withSettings = (settings: unknown) => ({ ...emptyState(), settings });

describe("music settings in the App state", () => {
  it("defaults to music on at 35 percent, and leaves the existing defaults alone (Requirement 8.2)", () => {
    expect(DEFAULT_SETTINGS).toEqual({ soundOn: false, noTimer: false });
    expect(musicSettings(DEFAULT_SETTINGS)).toEqual({ musicOn: true, musicVolume: 35 });
    expect(musicSettings({ soundOn: true, noTimer: false, musicOn: false, musicVolume: 0 })).toEqual({ musicOn: false, musicVolume: 0 });
  });

  it("a state without the music fields loads with the defaults and keeps its shape", () => {
    const check = checkState(withSettings({ soundOn: true, noTimer: false }));
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.state.settings).toEqual({ soundOn: true, noTimer: false });
    expect("musicOn" in check.state.settings).toBe(false);
    expect(musicSettings(check.state.settings)).toEqual({ musicOn: true, musicVolume: 35 });
  });

  it("saved music fields survive export and import (Requirement 8.4)", () => {
    fc.assert(
      fc.property(fc.boolean(), fc.integer({ min: 0, max: 100 }), fc.boolean(), (musicOn, musicVolume, soundOn) => {
        const state = withSettings({ soundOn, noTimer: false, musicOn, musicVolume });
        const back = importState(exportState(checkState(state).ok ? (state as ReturnType<typeof emptyState>) : emptyState()));
        return back.ok && back.state.settings.musicOn === musicOn && back.state.settings.musicVolume === musicVolume;
      }),
    );
  });

  it("rejects a wrong type with shape and a value out of range with range (Requirement 8.5)", () => {
    const problem = (settings: unknown) => {
      const check = checkState(withSettings(settings));
      return check.ok ? null : check.problem;
    };
    expect(problem({ soundOn: false, noTimer: false, musicOn: "yes" })).toEqual({ code: "shape", path: "settings.musicOn" });
    expect(problem({ soundOn: false, noTimer: false, musicVolume: "35" })).toEqual({ code: "shape", path: "settings.musicVolume" });
    expect(problem({ soundOn: false, noTimer: false, musicVolume: 101 })).toEqual({ code: "range", path: "settings.musicVolume" });
    expect(problem({ soundOn: false, noTimer: false, musicVolume: -5 })).toEqual({ code: "range", path: "settings.musicVolume" });
    expect(problem({ soundOn: false, noTimer: false, musicVolume: 12.5 })).toEqual({ code: "range", path: "settings.musicVolume" });
    expect(problem({ soundOn: false, noTimer: false, musicOn: false, musicVolume: 100 })).toBeNull();
  });
});
