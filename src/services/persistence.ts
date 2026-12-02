// Saving and restoring the App state in browser storage (Requirement 9.1 to 9.5).
// Storage is passed in, so this module never touches window or the DOM and can be tested
// with a fake. In the app, src/ui passes localStorage.
import { parseState } from "./app-state.ts";
import type { AppState, StateProblem } from "./app-state.ts";

export const STORAGE_KEY = "zombie-ready:state";

/** The part of the Web Storage API this module uses. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type RestoreResult =
  | { readonly kind: "empty" }
  | { readonly kind: "restored"; readonly state: AppState }
  | { readonly kind: "unreadable"; readonly problem: StateProblem };

/**
 * Read the saved state. A missing key is a silent empty start. Unreadable or invalid data
 * is reported, and the stored bytes are left untouched.
 */
export function restoreState(storage: StorageLike): RestoreResult {
  let text: string | null;
  try {
    text = storage.getItem(STORAGE_KEY);
  } catch {
    return { kind: "unreadable", problem: { code: "parse", path: "(storage)" } };
  }
  if (text === null) return { kind: "empty" };
  const checked = parseState(text);
  return checked.ok ? { kind: "restored", state: checked.state } : { kind: "unreadable", problem: checked.problem };
}

/** Write the state. Returns false if storage refused the write (for example when full). */
export function saveState(storage: StorageLike, state: AppState): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Remove all App data from storage. */
export function clearAll(storage: StorageLike): boolean {
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const SAVE_DELAY_MS = 300;

/**
 * A debounced saver: many quick changes cause one write, at most SAVE_DELAY_MS after the
 * last change, well inside the 1-second limit of Requirement 9.1.
 */
export function createSaver(
  storage: StorageLike,
  onResult: (ok: boolean) => void,
  timers: Timers = { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) },
): { schedule(state: AppState): void; flush(): void } {
  let pending: AppState | null = null;
  let handle: unknown = null;
  const flush = (): void => {
    if (handle !== null) timers.clearTimeout(handle);
    handle = null;
    if (pending === null) return;
    const state = pending;
    pending = null;
    onResult(saveState(storage, state));
  };
  return {
    schedule(state) {
      pending = state;
      if (handle !== null) timers.clearTimeout(handle);
      handle = timers.setTimeout(flush, SAVE_DELAY_MS);
    },
    flush,
  };
}