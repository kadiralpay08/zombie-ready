// What every screen gets from the app shell.
import type { Catalogs } from "../data/catalogs.ts";
import type { Inventory } from "../model/inventory.ts";
import type { Plan } from "../model/plan.ts";
import type { AutopsyEntry } from "../sim/autopsy.ts";
import type { Settings } from "../services/app-state.ts";
import type { SimInput } from "../sim/scoring.ts";
import type { SimulationResult } from "../sim/engine.ts";
import type { DecisionAnswers } from "../sim/decisions.ts";
import type { BadgeId } from "../sim/badges.ts";
import type { GoBagOutcome } from "../sim/go-bag.ts";
import type { MiniGameRecord } from "../sim/minigames.ts";
import type { Store } from "./store.ts";

export const SCREEN_IDS = ["household", "hunt", "threat", "supplies", "night", "result", "manual"] as const;
export type ScreenId = (typeof SCREEN_IDS)[number];

/** One night and its autopsy, kept in memory while the user fixes and replays. */
export interface Run {
  /** The run shown as Event_Cards. Always the same object as `currentRun`; replaced together with it. */
  result: SimulationResult;
  /** Decision_Answers given tonight, by hour. In memory only: never saved or exported. */
  decisionAnswers: DecisionAnswers;
  /** Mini-game results for the Badges. In memory only: never saved or exported. */
  minigames: MiniGameRecord;
  /** The Go_Bag_Report waiting to be left with Next. In memory only. While set, the night resumes at the report. */
  goBagReport?: GoBagOutcome | null;
  /** The all-unanswered run, set once at night start and never changed that night. */
  readonly baselineRun: SimulationResult;
  /** The run for `decisionAnswers`. Replaced by a fresh run after every answer, never merged. */
  currentRun: SimulationResult;
  /** Inputs at the start of the night. Fixes are applied on top of these. */
  readonly baseline: SimInput;
  /**
   * The autopsy checklist. Built from the Final_Run when the Result screen opens with no fix applied,
   * then stable while fixes are checked.
   */
  autopsy: readonly AutopsyEntry[];
  applied: string[];
  revealed: number;
  delta: string | null;
  replayFailed: boolean;
}

export interface Session {
  run: Run | null;
  /** True while the player visits Supplies from the Go_Bag_Report: edits there keep the night (Requirement 10.14). */
  returnToNight?: boolean;
}

export interface ScreenContext {
  readonly store: Store;
  readonly catalogs: Catalogs;
  readonly session: Session;
  /** The seed the store runs with: it picks story variants, Decision_Questions and option order. */
  readonly seed?: number;
  go(screen: ScreenId): void;
  /** Open Supplies with keyboard focus on one item's control, keeping the night to return to. */
  openSupplies(itemId: string): void;
  /** Rebuild the current screen, after an import or delete. */
  refresh(): void;
  /** Start a night from the current state. Returns false if it is not allowed yet. */
  startNight(): boolean;
  /** Apply the fixes of the given events to the baseline and replay. */
  applyFixIds(ids: string[]): void;
  /** Update the state from a screen without discarding the current run. */
  updateKeepingRun(change: (inv: Inventory, plan: Plan) => { inventory: Inventory; plan: Plan }): void;
  /** Change settings (sound, no timer) without discarding the current run. */
  updateSettings(patch: Partial<Settings>): void;
  /** Save newly earned Badges to the persisted state, keeping the current run. Only the Badge ids are saved. */
  earnBadges(ids: readonly BadgeId[]): void;
}

export interface Screen {
  readonly element: HTMLElement;
  update(): void;
}