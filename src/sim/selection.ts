// Seeded selection without replacement. Built on the seed.ts primitives. Pure.
import type { ThreatId } from "../model/threat";
import { hashString, xorshift32, type Seed } from "./seed";

// Minimal structural types. The real loaders (tasks 8.2 decision catalog/schedule, 12.1 go-bag pool)
// must produce values assignable to these; they may carry more fields.
export interface DecisionQuestionLike {
  readonly id: string;
  readonly threat: ThreatId | "general";
}
export interface DecisionScheduleEntryLike {
  readonly threat: ThreatId;
  readonly hours: readonly number[];
}
export interface GoBagPoolLike<I extends { id: string }, D extends { id: string }> {
  readonly items: readonly I[];
  readonly decoys: readonly D[];
}

export const GO_BAG_ITEM_COUNT = 8;
export const DECOY_COUNT = 4;

/**
 * Fisher-Yates shuffle driven by xorshift32, seeded from (seed, purpose); returns the first `count`
 * items. Same seed and purpose give the same ids in the same order, with no duplicates.
 * Without a seed the pool order is kept (like variantIndex, which then picks the first variant).
 */
export function seededSample<T extends { id: string }>(
  seed: Seed | undefined,
  purpose: string,
  pool: readonly T[],
  count: number,
): T[] {
  const n = Math.max(0, Math.min(Math.floor(count), pool.length));
  if (seed === undefined) return pool.slice(0, n);
  const items = pool.slice();
  let state = hashString(`${String(seed)}:${purpose}`);
  for (let i = items.length - 1; i > 0; i--) {
    state = xorshift32(state);
    const j = state % (i + 1);
    const a = items[i] as T;
    items[i] = items[j] as T;
    items[j] = a;
  }
  return items.slice(0, n);
}

/** Ascending Decision_Slot hours for one Threat. */
export function decisionSlotsFor(threat: ThreatId, schedule: readonly DecisionScheduleEntryLike[]): number[] {
  const entry = schedule.find((e) => e.threat === threat);
  return entry ? [...entry.hours].sort((a, b) => a - b) : [];
}

/** One question per Decision_Slot of the Threat, from its own and "general" questions, no repeats. */
export function chooseDecisionQuestions<Q extends DecisionQuestionLike>(
  seed: Seed | undefined,
  threat: ThreatId,
  catalog: readonly Q[],
  schedule: readonly DecisionScheduleEntryLike[],
): Q[] {
  const pool = catalog.filter((q) => q.threat === threat || q.threat === "general");
  return seededSample(seed, `decisions:${threat}`, pool, decisionSlotsFor(threat, schedule).length);
}

/**
 * The order in which a question's options are shown (Requirement 7.2: same order every time for
 * the same seed). Returns a permutation of the options. Without a seed the catalog order is kept.
 */
export function seededOptionOrder<O extends { id: string }>(
  seed: Seed | undefined,
  questionId: string,
  options: readonly O[],
): O[] {
  return seededSample(seed, `options:${questionId}`, options, options.length);
}

/** 8 Go_Bag_Items and 4 Decoy_Items for one night. */
export function chooseGoBagItems<I extends { id: string }, D extends { id: string }>(
  seed: Seed | undefined,
  pool: GoBagPoolLike<I, D>,
): { items: I[]; decoys: D[] } {
  return {
    items: seededSample(seed, "go-bag", pool.items, GO_BAG_ITEM_COUNT),
    decoys: seededSample(seed, "decoys", pool.decoys, DECOY_COUNT),
  };
}
