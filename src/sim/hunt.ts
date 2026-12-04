// Supplies_Hunt rules: the Hunt_Answer reducer, hunt progress, the Need_Quantity and the
// Shopping_List (Requirements 36 and 37). Applicability comes only from itemApplies
// (Requirement 27.8). Pure: no DOM, no network, deterministic.
import { bundledSpotIndex } from "../data/catalogs.ts";
import { STAGE_ROOM_IDS } from "../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
import { PHYSICAL_ITEM_IDS, isPhysicalItem } from "../data/loaders/search-spots.loader.ts";
import type { SpotIndex } from "../data/loaders/search-spots.loader.ts";
import { itemApplies } from "../model/applicability.ts";
import { survivorCount } from "../model/household.ts";
import type { Household } from "../model/household.ts";
import { isBooleanItemId, isCountItemId, setCount, setHas, setWaterGallons } from "../model/inventory.ts";
import type { CountItemId, Inventory } from "../model/inventory.ts";
import { SCENARIO_DAYS, waterNeedGallons } from "../model/units.ts";

/**
 * The answer for one Physical_Item in Real_House_Mode. Lane B's task 4.4 stores these in the
 * AppState `hunt` field; `app-state.ts` imports the type from here.
 */
export type HuntAnswer = "found" | "missing" | "unsure";
export const HUNT_ANSWERS: readonly HuntAnswer[] = ["found", "missing", "unsure"];

/** Hunt_Answers: at most one answer per Physical_Item id. */
export type HuntAnswers = Readonly<Record<string, HuntAnswer>>;

export function isHuntAnswer(value: unknown): value is HuntAnswer {
  return value === "found" || value === "missing" || value === "unsure";
}

/** The four counted items, which take a count or amount when found. */
export function isCountedItem(itemId: string): itemId is CountItemId {
  return isCountItemId(itemId);
}

/** The Physical_Items that apply to this household, in Search_Spot_Map order. */
export function applicablePhysicalItems(household: Household, index: SpotIndex = bundledSpotIndex()): readonly string[] {
  const out: string[] = [];
  for (const spot of index.map) for (const id of spot.itemIds) if (itemApplies(id, household)) out.push(id);
  return out;
}

/**
 * Write one answer into the Inventory with the same writes as the Quick_List (Requirements
 * 37.3 to 37.6): `found` writes the count (water in gallons, as `unitToGallons` gives it) or
 * true, `missing` writes 0 or false, `unsure` writes nothing. A `found` count that is missing,
 * not finite or negative writes nothing, as the Quick_List writes nothing while a value is
 * invalid. Items that are not Physical_Items are never written.
 */
export function applyHuntAnswer(inv: Inventory, itemId: string, answer: HuntAnswer, count?: number): Inventory {
  if (!isPhysicalItem(itemId) || answer === "unsure") return inv;
  if (isCountItemId(itemId)) {
    let value: number;
    if (answer === "missing") value = 0;
    else if (count !== undefined && Number.isFinite(count) && count >= 0) value = count;
    else return inv;
    return itemId === "water" ? setWaterGallons(inv, value) : setCount(inv, itemId, value);
  }
  if (isBooleanItemId(itemId)) return setHas(inv, itemId, answer === "found");
  return inv;
}

/** A new answer replaces the earlier one (Requirement 37.7). */
export function setHuntAnswer(answers: HuntAnswers, itemId: string, answer: HuntAnswer): HuntAnswers {
  return { ...answers, [itemId]: answer };
}

/** A Quick_List change removes that item's answer (Requirement 37.8). Unchanged when absent. */
export function clearHuntAnswer(answers: HuntAnswers, itemId: string): HuntAnswers {
  if (!(itemId in answers)) return answers;
  const next: Record<string, HuntAnswer> = { ...answers };
  delete next[itemId];
  return next;
}

/**
 * Finish: every Applicable Physical_Item without an answer becomes `unsure` (Requirement 37.11).
 * Returns the new answers and the ids that were filled in, so the screen can say so.
 */
export function finishHunt(
  household: Household,
  answers: HuntAnswers,
  index: SpotIndex = bundledSpotIndex(),
): { readonly answers: HuntAnswers; readonly markedUnsure: readonly string[] } {
  const markedUnsure = applicablePhysicalItems(household, index).filter((id) => !isHuntAnswer(answers[id]));
  if (markedUnsure.length === 0) return { answers, markedUnsure };
  const next: Record<string, HuntAnswer> = { ...answers };
  for (const id of markedUnsure) next[id] = "unsure";
  return { answers: next, markedUnsure };
}

/**
 * The Need_Quantity of a counted item (Glossary, Requirement 37.14): water is 1 gallon per
 * Survivor per day for 3 days (`waterNeedGallons`), flashlights and blankets are 1 per
 * Survivor, food is 3 days. Null for a yes/no item. No other multiplier.
 */
export function needQuantity(itemId: string, household: Household): number | null {
  const survivors = survivorCount(household);
  switch (itemId) {
    case "water":
      return waterNeedGallons(survivors);
    case "flashlights":
    case "blankets":
      return survivors;
    case "daysOfFood":
      return SCENARIO_DAYS;
    default:
      return null;
  }
}

/** The amount the Inventory holds of a counted item (water in gallons). */
export function heldAmount(inv: Inventory, itemId: CountItemId): number {
  return itemId === "water" ? inv.waterGallons : inv[itemId];
}

/**
 * For a counted item found below its Need_Quantity, the "You have N of M the scenario needs"
 * numbers (Requirement 37.15), else null. Water is in gallons; the screen converts for display.
 */
export function shortfall(itemId: string, inv: Inventory, household: Household): { have: number; need: number } | null {
  if (!isCountItemId(itemId)) return null;
  const need = needQuantity(itemId, household);
  const have = heldAmount(inv, itemId);
  return need !== null && have < need ? { have, need } : null;
}

/** Spots that hold at least one Applicable_Item: the spots the hunt offers (Requirement 36.8). */
export function offeredSpots(household: Household, index: SpotIndex = bundledSpotIndex()): readonly string[] {
  return index.map.filter((s) => s.itemIds.some((id) => itemApplies(id, household))).map((s) => s.id);
}

/**
 * Rooms searched, given the set of searched spots (Requirement 36.7): a room counts when every
 * offered spot in it is searched. Every room has an always-applicable item, so every room has
 * an offered spot. Works for both modes: Real_House_Mode passes the answered spots and
 * Wicks_House_Mode the opened ones.
 */
export function roomsSearched(
  household: Household,
  searched: ReadonlySet<string>,
  index: SpotIndex = bundledSpotIndex(),
): readonly StageRoomId[] {
  const offered = new Set(offeredSpots(household, index));
  return STAGE_ROOM_IDS.filter((room) => {
    const spots = index.spotsIn(room).filter((s) => offered.has(s.id));
    return spots.length > 0 && spots.every((s) => searched.has(s.id));
  });
}

/** Real_House_Mode: a spot is searched when every Applicable_Item in it has an answer. */
export function answeredSpots(
  household: Household,
  answers: HuntAnswers,
  index: SpotIndex = bundledSpotIndex(),
): ReadonlySet<string> {
  const out = new Set<string>();
  for (const spot of index.map) {
    const items = spot.itemIds.filter((id) => itemApplies(id, household));
    if (items.length > 0 && items.every((id) => isHuntAnswer(answers[id]))) out.add(spot.id);
  }
  return out;
}

export interface HuntProgress {
  /** 0 to 8 (Requirement 36.6). */
  readonly roomsSearched: number;
  /** Applicable Physical_Items answered Found. */
  readonly itemsFound: number;
  /** K: the number of Applicable Physical_Items. */
  readonly applicable: number;
}

/** "N of 8 rooms searched" and "M of K items found" for Real_House_Mode (Requirements 36.6, 36.7). */
export function huntProgress(household: Household, answers: HuntAnswers, index: SpotIndex = bundledSpotIndex()): HuntProgress {
  const applicable = applicablePhysicalItems(household, index);
  return {
    roomsSearched: roomsSearched(household, answeredSpots(household, answers, index), index).length,
    itemsFound: applicable.filter((id) => answers[id] === "found").length,
    applicable: applicable.length,
  };
}

/** How many Applicable_Items of a spot there are and how many have an answer (for the spot button). */
export function spotCounts(
  spotId: string,
  household: Household,
  answers: HuntAnswers,
  index: SpotIndex = bundledSpotIndex(),
): { readonly applicable: number; readonly answered: number } {
  const items = index.applicableItemsOf(spotId, household);
  return { applicable: items.length, answered: items.filter((id) => isHuntAnswer(answers[id])).length };
}

export interface ShoppingEntry {
  readonly itemId: string;
  readonly room: StageRoomId;
  /** The Need_Quantity of a counted item (water in gallons), null for a yes/no item. */
  readonly needQuantity: number | null;
  /** True when the answer is Not sure. */
  readonly unsure: boolean;
}

/**
 * The Shopping_List (Requirements 37.12 to 37.14): exactly the Applicable Physical_Items whose
 * answer is `missing` or `unsure`, each once, grouped by room in the Stage_Room order of the
 * Room_Map (`STAGE_ROOM_IDS`), and within a room in Search_Spot_Map order. A counted item found
 * below its need is not listed (Requirement 37.15). Looks never matter: only survivor count,
 * pets, types and flags reach itemApplies and needQuantity.
 */
export function shoppingList(household: Household, answers: HuntAnswers, index: SpotIndex = bundledSpotIndex()): readonly ShoppingEntry[] {
  const out: ShoppingEntry[] = [];
  for (const room of STAGE_ROOM_IDS) {
    for (const spot of index.spotsIn(room)) {
      for (const itemId of spot.itemIds) {
        const answer = answers[itemId];
        if (!itemApplies(itemId, household) || (answer !== "missing" && answer !== "unsure")) continue;
        out.push({ itemId, room, needQuantity: needQuantity(itemId, household), unsure: answer === "unsure" });
      }
    }
  }
  return out;
}

/** The Shopping_List as room groups with at least one item, in room order (for the h3 headings). */
export function shoppingGroups(entries: readonly ShoppingEntry[]): readonly { room: StageRoomId; entries: readonly ShoppingEntry[] }[] {
  return STAGE_ROOM_IDS.map((room) => ({ room, entries: entries.filter((e) => e.room === room) })).filter((g) => g.entries.length > 0);
}

/** Every Physical_Item id, re-exported for the screens. */
export { PHYSICAL_ITEM_IDS };

/**
 * One answer in Real_House_Mode (Requirements 37.3 to 37.7): the new answer replaces the earlier one
 * and its Inventory effect. `found` and `missing` write as `applyHuntAnswer` does; `unsure` writes
 * nothing, but takes back the effect of an earlier `found` (the item goes back to 0 or no).
 */
export function recordAnswer(
  inv: Inventory,
  answers: HuntAnswers,
  itemId: string,
  answer: HuntAnswer,
  count?: number,
): { readonly inventory: Inventory; readonly hunt: HuntAnswers } {
  const before = answers[itemId];
  const inventory =
    answer === "unsure" ? (before === "found" ? applyHuntAnswer(inv, itemId, "missing") : inv) : applyHuntAnswer(inv, itemId, answer, count);
  return { inventory, hunt: setHuntAnswer(answers, itemId, answer) };
}
