// The single App state, with subscribe/notify, persistence and the derived simulation
// result. No framework: screens subscribe and patch their own DOM (design, src/ui).
import type { Catalogs } from "../data/catalogs.ts";
import { emptyState } from "../services/app-state.ts";
import type { AppState, StateProblem } from "../services/app-state.ts";
import { createSaver, restoreState } from "../services/persistence.ts";
import type { StorageLike, Timers } from "../services/persistence.ts";
import { buildAutopsy } from "../sim/autopsy.ts";
import type { AutopsyEntry } from "../sim/autopsy.ts";
import { runSimulation } from "../sim/engine.ts";
import { clearHuntAnswer, recordAnswer } from "../sim/hunt.ts";
import type { HuntAnswer } from "../sim/hunt.ts";
import type { SimulationResult } from "../sim/engine.ts";

export interface Derived {
  /** Null until there is at least one survivor and a chosen threat. */
  readonly result: SimulationResult | null;
  readonly autopsy: readonly AutopsyEntry[];
}

export interface StoreStatus {
  readonly restoreProblem: StateProblem | null;
  readonly saveFailed: boolean;
}

export interface Store {
  getState(): AppState;
  getDerived(): Derived;
  getStatus(): StoreStatus;
  /** Replace the state. Saves (debounced) and notifies subscribers. */
  setState(next: AppState): void;
  update(change: (state: AppState) => AppState): void;
  subscribe(listener: () => void): () => void;
  /** Write any pending save now, for example before the page unloads. */
  flush(): void;
}

export function derive(state: AppState, catalogs: Catalogs, seed?: number | string): Derived {
  if (state.threat === null || state.household.survivors.length === 0) return { result: null, autopsy: [] };
  const input = { household: state.household, inventory: state.inventory, plan: state.plan, threat: state.threat };
  // No Decision_Answers: this is the Baseline_Run (every slot unanswered) that feeds the Survival_Clock.
  const result = runSimulation(input, catalogs, seed);
  return { result, autopsy: buildAutopsy(result, input, catalogs.events) };
}

export function createStore(options: {
  storage: StorageLike;
  catalogs: Catalogs;
  seed?: number | string;
  timers?: Timers;
}): Store {
  const { storage, catalogs, seed } = options;
  const restored = restoreState(storage);
  let state = restored.kind === "restored" ? restored.state : emptyState();
  let derived = derive(state, catalogs, seed);
  let status: StoreStatus = { restoreProblem: restored.kind === "unreadable" ? restored.problem : null, saveFailed: false };
  const listeners = new Set<() => void>();
  const notify = (): void => {
    for (const listener of [...listeners]) listener();
  };
  const saver = createSaver(
    storage,
    (ok) => {
      if (ok === !status.saveFailed) return;
      status = { ...status, saveFailed: !ok };
      notify();
    },
    options.timers,
  );
  const setState = (next: AppState): void => {
    state = next;
    derived = derive(state, catalogs, seed);
    saver.schedule(state);
    notify();
  };
  return {
    getState: () => state,
    getDerived: () => derived,
    getStatus: () => status,
    setState,
    update: (change) => setState(change(state)),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    flush: () => saver.flush(),
  };
}
/** Hunt_Answers in the saved state (showtime task 5.12): record one answer with its Inventory effect. */
export function withHuntAnswer(state: AppState, itemId: string, answer: HuntAnswer, count?: number): AppState {
  const next = recordAnswer(state.inventory, state.hunt, itemId, answer, count);
  return { ...state, inventory: next.inventory, hunt: next.hunt };
}

/** A Quick_List change of one item removes that item's Hunt_Answer (Requirement 37.8). */
export function withoutHuntAnswer(state: AppState, itemId: string): AppState {
  const hunt = clearHuntAnswer(state.hunt, itemId);
  return hunt === state.hunt ? state : { ...state, hunt };
}
