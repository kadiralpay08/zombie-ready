import { describe, expect, it } from "vitest";
import { addSurvivor } from "../../../src/model/household.ts";
import { emptyState } from "../../../src/services/app-state.ts";
import type { AppState } from "../../../src/services/app-state.ts";
import { exportState, importState } from "../../../src/services/export-import.ts";
import { STORAGE_KEY, clearAll, createSaver, restoreState, saveState } from "../../../src/services/persistence.ts";
import type { StorageLike, Timers } from "../../../src/services/persistence.ts";

function fakeStorage(initial: Record<string, string> = {}, failWrites = false): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (failWrites) throw new Error("QuotaExceededError");
      data.set(k, v);
    },
    removeItem: (k) => void data.delete(k),
  };
}

const sample = (): AppState => ({
  ...emptyState(),
  household: addSurvivor(emptyState().household, { type: "adult", name: "Ana" }),
  threat: "flood",
  unitSystem: "metric",
  lastResult: { hoursSurvived: 14 },
  badges: ["beamFinder", "firstDawn"],
  settings: { soundOn: true, noTimer: true },
});

describe("persistence", () => {
  it("starts empty and silently when nothing is saved", () => {
    expect(restoreState(fakeStorage())).toEqual({ kind: "empty" });
  });

  it("restores what it saved", () => {
    const storage = fakeStorage();
    expect(saveState(storage, sample())).toBe(true);
    expect(restoreState(storage)).toEqual({ kind: "restored", state: sample() });
  });

  it("reports unreadable data and leaves the stored bytes alone", () => {
    const storage = fakeStorage({ [STORAGE_KEY]: "{not json" });
    expect(restoreState(storage)).toMatchObject({ kind: "unreadable", problem: { code: "parse" } });
    expect(storage.data.get(STORAGE_KEY)).toBe("{not json");
  });

  it("reports invalid data with the path of the first problem", () => {
    const bad = { ...sample(), household: { survivors: [{ id: "s1", type: "wizard", name: null, flags: {} }], pets: [] } };
    expect(restoreState(fakeStorage({ [STORAGE_KEY]: JSON.stringify(bad) }))).toEqual({
      kind: "unreadable",
      problem: { code: "range", path: "household.survivors[0].type" },
    });
  });

  it("reads a save from before a yes/no item existed, with that item unchecked", () => {
    const old = sample() as unknown as { inventory: { has: Record<string, boolean> } };
    const { refrigeratedMedicinePlanConfirmed: _gone, ...has } = old.inventory.has;
    const text = JSON.stringify({ ...old, inventory: { ...old.inventory, has } });
    const restored = restoreState(fakeStorage({ [STORAGE_KEY]: text }));
    expect(restored.kind).toBe("restored");
    if (restored.kind === "restored") expect(restored.state.inventory.has.refrigeratedMedicinePlanConfirmed).toBe(false);
  });

  it("reports a failed write instead of throwing", () => {
    expect(saveState(fakeStorage({}, true), sample())).toBe(false);
  });

  it("debounces saves into one write", () => {
    const storage = fakeStorage();
    let fire: (() => void) | null = null;
    const timers: Timers = { setTimeout: (fn) => ((fire = fn), 1), clearTimeout: () => undefined };
    const results: boolean[] = [];
    const saver = createSaver(storage, (ok) => results.push(ok), timers);
    saver.schedule(emptyState());
    saver.schedule(sample());
    expect(storage.data.size).toBe(0);
    fire!();
    expect(results).toEqual([true]);
    expect(restoreState(storage)).toEqual({ kind: "restored", state: sample() });
  });

  it("clears all saved data", () => {
    const storage = fakeStorage({ [STORAGE_KEY]: "x" });
    expect(clearAll(storage)).toBe(true);
    expect(storage.data.size).toBe(0);
  });
});

describe("export and import", () => {
  it("round-trips a state", () => {
    expect(importState(exportState(sample()))).toEqual({ ok: true, state: sample() });
  });

  it.each([
    ["unparseable text", "{", "parse"],
    ["an unknown version", JSON.stringify({ ...sample(), v: 3 }), "version"],
    ["a wrong shape", JSON.stringify({ ...sample(), plan: [] }), "shape"],
    ["an out-of-range count", JSON.stringify({ ...sample(), inventory: { ...sample().inventory, flashlights: 10000 } }), "range"],
    ["negative water", JSON.stringify({ ...sample(), inventory: { ...sample().inventory, waterGallons: -1 } }), "range"],
    ["an untrimmed name", JSON.stringify({ ...sample(), household: { survivors: [{ ...sample().household.survivors[0], name: " Ana" }], pets: [] } }), "range"],
  ])("rejects %s", (_n, text, code) => {
    expect(importState(text)).toMatchObject({ ok: false, problem: { code } });
  });

  it("rejects files over 5 MB without parsing them", () => {
    expect(importState("{}", 5 * 1024 * 1024 + 1)).toEqual({ ok: false, problem: { code: "tooLarge", path: "(file)" } });
  });
});