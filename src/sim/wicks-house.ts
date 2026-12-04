// Wicks_House_Mode rules: the seeded Wicks_House_Layout and the session-only Practice_Inventory
// (Requirement 38). Nothing here reads or writes the real Inventory, Plan or Hunt_Answers.
// Pure: no DOM, no network, deterministic for the same Seed, round and Household.
import { bundledSpotIndex } from "../data/catalogs.ts";
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
import type { SpotIndex } from "../data/loaders/search-spots.loader.ts";
import type { Household } from "../model/household.ts";
import { emptyInventory } from "../model/inventory.ts";
import type { Inventory } from "../model/inventory.ts";
import { applicablePhysicalItems, applyHuntAnswer, isCountedItem, needQuantity, offeredSpots, roomsSearched } from "./hunt.ts";
import { hashString, xorshift32 } from "./seed.ts";
import type { Seed } from "./seed.ts";

/** The first round of a game (Requirement 38.3). */
export const FIRST_ROUND = 1;
/** Share of the Applicable Physical_Items missing from Wick's house: ⌊0.3 × n⌋ (Requirement 38.2). */
export const MISSING_SHARE = 0.3;
/** At most this many hidden items in one Search_Spot (Requirement 38.2). */
export const MAX_PER_SPOT = 4;
/** The Hunt_Clock length in seconds, confirmed by the owner (Requirement 38.17). */
export const HUNT_CLOCK_SECONDS = 240;

export interface HiddenItem {
  readonly itemId: string;
  /** The Search_Spot it is hidden in, which may differ from its usual spot. */
  readonly spot: string;
  readonly room: StageRoomId;
  /** A whole amount from 1 to the Need_Quantity for a counted item (water in whole gallons), else null. */
  readonly amount: number | null;
}

export interface WicksLayout {
  readonly round: number;
  /** Applicable Physical_Items that are not in Wick's house, in Search_Spot_Map order. */
  readonly missing: readonly string[];
  /** Every other Applicable Physical_Item, in Search_Spot_Map order of the item. */
  readonly hidden: readonly HiddenItem[];
}

function rng(seed: Seed, round: number, household: Household): () => number {
  // The household enters through its applicable items, so looks and names never change the layout.
  let state = hashString(`${String(seed)}|wicks|${round}|${applicablePhysicalItems(household).join(",")}`) || 1;
  return () => {
    state = xorshift32(state);
    return state;
  };
}

/**
 * Which Applicable Physical_Items are missing and where the others hide (Requirements 38.1 to
 * 38.3): exactly ⌊0.3 × n⌋ missing, every other item in one offered Search_Spot (a spot that
 * holds an Applicable_Item, so every hiding place has a button) with at most 4 per spot, and
 * every counted item a whole amount from 1 to its Need_Quantity.
 */
export function wicksHouseLayout(seed: Seed, round: number, household: Household, index: SpotIndex = bundledSpotIndex()): WicksLayout {
  const next = rng(seed, round, household);
  const items = applicablePhysicalItems(household, index);
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = next() % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  const missingCount = Math.floor(MISSING_SHARE * items.length);
  const missing = new Set(shuffled.slice(0, missingCount));

  const spots = offeredSpots(household, index);
  const load = new Map<string, number>(spots.map((s) => [s, 0]));
  const hidden: HiddenItem[] = [];
  for (const itemId of items) {
    if (missing.has(itemId)) continue;
    const open = spots.filter((s) => (load.get(s) ?? 0) < MAX_PER_SPOT);
    const spot = open[next() % open.length]!;
    load.set(spot, (load.get(spot) ?? 0) + 1);
    let amount: number | null = null;
    if (isCountedItem(itemId)) {
      const need = Math.max(1, Math.floor(needQuantity(itemId, household) ?? 1));
      amount = 1 + (next() % need);
    }
    hidden.push({ itemId, spot, room: index.roomOfSpot(spot), amount });
  }
  return { round, missing: items.filter((id) => missing.has(id)), hidden };
}

/** What a Search_Spot holds in this layout: "Nothing here" when empty (Requirement 38.4). */
export function hiddenIn(layout: WicksLayout, spotId: string): readonly HiddenItem[] {
  return layout.hidden.filter((h) => h.spot === spotId);
}

/** A fresh Practice_Inventory. It lives only in memory (Requirement 38.10). */
export function emptyPractice(): Inventory {
  return emptyInventory();
}

/**
 * Take one item into the Practice_Inventory (Requirement 38.5). Counted items take the given
 * amount (default 1, water in gallons); yes/no items become true. Returns a new Practice_Inventory
 * and never touches anything else.
 */
export function applyTake(practice: Inventory, itemId: string, count?: number): Inventory {
  return applyHuntAnswer(practice, itemId, "found", isCountedItem(itemId) ? (count ?? 1) : undefined);
}

/** True once every present item has been taken: the game then ends (Requirement 38.7). */
export function allTaken(layout: WicksLayout, taken: ReadonlySet<string>): boolean {
  return layout.hidden.every((h) => taken.has(h.itemId));
}

/** Rooms searched in Wicks_House_Mode: a spot counts once its card has been opened (Requirement 36.7). */
export function wicksRoomsSearched(household: Household, opened: ReadonlySet<string>, index: SpotIndex = bundledSpotIndex()): number {
  return roomsSearched(household, opened, index).length;
}

export interface WicksResult {
  /** N: items taken. */
  readonly found: number;
  /** M: every Applicable Physical_Item of the household. */
  readonly total: number;
  /** Not taken (hidden and missed, or absent from Wick's house), in Search_Spot_Map order. */
  readonly missing: readonly string[];
}

/** The Hunt_Result (Requirement 38.8): every item not taken counts as missing. */
export function wicksResult(household: Household, taken: ReadonlySet<string>, index: SpotIndex = bundledSpotIndex()): WicksResult {
  const items = applicablePhysicalItems(household, index);
  const found = items.filter((id) => taken.has(id));
  return { found: found.length, total: items.length, missing: items.filter((id) => !taken.has(id)) };
}
