// Badges, settings and session answers in the App state (task 9.2; Requirements 8.14, 12.9-12.11).
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, checkState, emptyState } from "../../../src/services/app-state.ts";
import { exportState, importState } from "../../../src/services/export-import.ts";
import { STORAGE_KEY, clearAll, restoreState, saveState } from "../../../src/services/persistence.ts";
import type { StorageLike } from "../../../src/services/persistence.ts";

const storageOf = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};

const withExtras = () => ({ ...emptyState(), badges: ["beamFinder", "firstDawn"] as const, settings: { soundOn: true, noTimer: true } });

describe("badges and settings in the App state", () => {
  it("an older save without them loads with no Badges, sound off and timer on, with no problem", () => {
    const { badges: _b, settings: _s, ...older } = emptyState();
    const check = checkState(older);
    expect(check).toMatchObject({ ok: true });
    if (check.ok) {
      expect(check.state.badges).toEqual([]);
      expect(check.state.settings).toEqual(DEFAULT_SETTINGS);
      expect(check.state.settings).toEqual({ soundOn: false, noTimer: false });
    }
    const storage = storageOf();
    storage.setItem(STORAGE_KEY, JSON.stringify(older));
    expect(restoreState(storage).kind).toBe("restored");
  });

  it("a partial settings object fills the missing field", () => {
    const check = checkState({ ...emptyState(), settings: { soundOn: true } });
    expect(check.ok && check.state.settings).toEqual({ soundOn: true, noTimer: false });
  });

  it("rejects unknown Badge ids and wrong types", () => {
    expect(checkState({ ...emptyState(), badges: ["nope"] })).toMatchObject({ ok: false, problem: { path: "badges[0]" } });
    expect(checkState({ ...emptyState(), settings: { soundOn: "yes" } })).toMatchObject({ ok: false });
  });

  it("round trips through storage and State_Export, stored sorted", () => {
    const state = withExtras();
    const storage = storageOf();
    saveState(storage, state);
    expect(restoreState(storage)).toEqual({ kind: "restored", state });
    const back = importState(exportState(state));
    expect(back.ok && back.state).toEqual(state);
    const unsorted = checkState({ ...state, badges: ["firstDawn", "beamFinder", "firstDawn"] });
    expect(unsorted.ok && unsorted.state.badges).toEqual(["beamFinder", "firstDawn"]);
  });

  it("delete-all removes them", () => {
    const storage = storageOf();
    saveState(storage, withExtras());
    clearAll(storage);
    expect(restoreState(storage)).toEqual({ kind: "empty" });
    expect(emptyState().badges).toEqual([]);
    expect(emptyState().settings).toEqual(DEFAULT_SETTINGS);
  });

  it("never exports Decision_Answers or session runs", () => {
    const text = exportState(withExtras());
    for (const key of ["decisionAnswers", "baselineRun", "currentRun", "answers"]) expect(text).not.toContain(key);
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(
      ["badges", "household", "hunt", "inventory", "lastResult", "plan", "settings", "threat", "unitSystem", "v"],
    );
  });
});
