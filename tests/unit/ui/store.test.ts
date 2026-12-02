import { describe, expect, it } from "vitest";
import { addSurvivor } from "../../../src/model/household.ts";
import { emptyState } from "../../../src/services/app-state.ts";
import { STORAGE_KEY } from "../../../src/services/persistence.ts";
import type { StorageLike, Timers } from "../../../src/services/persistence.ts";
import { createStore } from "../../../src/ui/store.ts";
import { catalogs } from "../../helpers/sim-fixtures.ts";

function fakeStorage(initial: Record<string, string> = {}, failWrites = false): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (failWrites) throw new Error("full");
      data.set(k, v);
    },
    removeItem: (k) => void data.delete(k),
  };
}

function manualTimers(): Timers & { fire(): void } {
  let pending: (() => void) | null = null;
  return {
    setTimeout: (fn) => ((pending = fn), 1),
    clearTimeout: () => (pending = null),
    fire: () => pending?.(),
  };
}

describe("store", () => {
  it("has no result until there is a survivor and a threat", () => {
    const store = createStore({ storage: fakeStorage(), catalogs, timers: manualTimers() });
    expect(store.getDerived().result).toBeNull();
    store.update((s) => ({ ...s, threat: "hurricane" }));
    expect(store.getDerived().result).toBeNull();
    store.update((s) => ({ ...s, household: addSurvivor(s.household, { type: "adult", name: null }) }));
    expect(store.getDerived().result?.outcome).toBe("zombified");
    expect(store.getDerived().autopsy.length).toBeGreaterThan(0);
  });

  it("notifies subscribers and stops after unsubscribe", () => {
    const store = createStore({ storage: fakeStorage(), catalogs, timers: manualTimers() });
    let calls = 0;
    const off = store.subscribe(() => calls++);
    store.update((s) => ({ ...s, unitSystem: "metric" }));
    off();
    store.update((s) => ({ ...s, unitSystem: "us" }));
    expect(calls).toBe(1);
  });

  it("saves after the debounce and restores on the next start", () => {
    const storage = fakeStorage();
    const timers = manualTimers();
    const a = createStore({ storage, catalogs, timers });
    a.update((s) => ({ ...s, threat: "flood" }));
    expect(storage.data.has(STORAGE_KEY)).toBe(false);
    timers.fire();
    const b = createStore({ storage, catalogs, timers: manualTimers() });
    expect(b.getState().threat).toBe("flood");
    expect(b.getStatus().restoreProblem).toBeNull();
  });

  it("reports unreadable saved data and starts empty", () => {
    const store = createStore({ storage: fakeStorage({ [STORAGE_KEY]: "nope" }), catalogs, timers: manualTimers() });
    expect(store.getState()).toEqual(emptyState());
    expect(store.getStatus().restoreProblem?.code).toBe("parse");
  });

  it("flags a failed save and keeps the state in memory", () => {
    const timers = manualTimers();
    const store = createStore({ storage: fakeStorage({}, true), catalogs, timers });
    let calls = 0;
    store.subscribe(() => calls++);
    store.update((s) => ({ ...s, threat: "tornado" }));
    timers.fire();
    expect(store.getStatus().saveFailed).toBe(true);
    expect(store.getState().threat).toBe("tornado");
    expect(calls).toBe(2);
  });
});