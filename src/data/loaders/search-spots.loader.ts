// Search_Spot_Map loader: gives every Physical_Item exactly one Search_Spot in one of the
// eight Stage_Rooms (Requirement 35). The whole map is rejected on the first problem, and
// the error names the Search_Spot_Map and the item or spot. The map holds no quantity, no
// label and no safety text. Pure: no DOM, no network.
import { itemApplies } from "../../model/applicability.ts";
import { EMPTY_HOUSEHOLD } from "../../model/household.ts";
import type { Household } from "../../model/household.ts";
import { BOOLEAN_ITEM_IDS, COUNT_ITEM_IDS } from "../../model/inventory.ts";
import { PLAN_ITEM_IDS } from "../../model/plan.ts";
import { STAGE_ROOM_IDS, isStageRoomId } from "./room-map.loader.ts";
import type { StageRoomId } from "./room-map.loader.ts";
import { assertCatalog, check, isRecord } from "./validate.ts";

/** The ten plan and skill items: the seven plan items and the three confirmations (Requirement 35.2). */
export const MEETING_ITEM_IDS: readonly string[] = [
  ...PLAN_ITEM_IDS,
  "medicationPlanConfirmed",
  "refrigeratedMedicinePlanConfirmed",
  "devicePowerPlanConfirmed",
];

/** The 23 things to own: every Item_Catalog id that is not a Meeting_Item, in catalog id order. */
export const PHYSICAL_ITEM_IDS: readonly string[] = [...COUNT_ITEM_IDS, ...BOOLEAN_ITEM_IDS].filter(
  (id) => !MEETING_ITEM_IDS.includes(id),
);

export function isMeetingItem(itemId: string): boolean {
  return MEETING_ITEM_IDS.includes(itemId);
}

export function isPhysicalItem(itemId: string): boolean {
  return PHYSICAL_ITEM_IDS.includes(itemId);
}

/**
 * An item that applies to every household. The applicability rules only ever add items when
 * the household has something (a pet, an infant, a flag), so an item that applies to the
 * empty household applies to all of them. The rules stay in itemApplies (Requirement 27.8).
 */
export function isAlwaysApplicable(itemId: string): boolean {
  return itemApplies(itemId, EMPTY_HOUSEHOLD);
}

export interface SearchSpot {
  readonly id: string;
  readonly room: StageRoomId;
  readonly itemIds: readonly string[];
}

/** The 16 Search_Spots in file order (Requirement 35.3). */
export type SearchSpotMap = readonly SearchSpot[];

const CATALOG = "searchSpotMap";

export function loadSearchSpots(raw: unknown): SearchSpotMap {
  const spots = assertCatalog(CATALOG, raw, (entry, id): SearchSpot => {
    check(isRecord(entry), CATALOG, id, "expected an object");
    check(typeof entry.id === "string" && entry.id !== "", CATALOG, id, "missing id");
    check(isStageRoomId(entry.room), CATALOG, id, `unknown room ${JSON.stringify(entry.room)}`);
    const itemIds = entry.itemIds;
    check(Array.isArray(itemIds), CATALOG, id, "itemIds must be a list");
    check(itemIds.length > 0, CATALOG, id, "spot is empty");
    const out: string[] = [];
    for (const item of itemIds) {
      check(typeof item === "string", CATALOG, id, "itemIds must hold item ids");
      check(!isMeetingItem(item), CATALOG, item, `is a Meeting_Item and must not have a spot (found in ${id})`);
      check(isPhysicalItem(item), CATALOG, item, `is not an item of the Item_Catalog (found in ${id})`);
      out.push(item);
    }
    const extra = Object.keys(entry).filter((k) => k !== "id" && k !== "room" && k !== "itemIds");
    check(extra.length === 0, CATALOG, id, `unexpected field ${extra[0] ?? ""}`);
    return { id: entry.id, room: entry.room, itemIds: out };
  });

  const spotOfItem = new Map<string, string>();
  for (const spot of spots) {
    for (const item of spot.itemIds) {
      const earlier = spotOfItem.get(item);
      check(earlier === undefined, CATALOG, item, `item has several spots (${earlier ?? ""} and ${spot.id})`);
      spotOfItem.set(item, spot.id);
    }
  }
  for (const item of PHYSICAL_ITEM_IDS) {
    check(spotOfItem.has(item), CATALOG, item, "item has no spot");
  }
  for (const room of STAGE_ROOM_IDS) {
    const always = spots.some((s) => s.room === room && s.itemIds.some(isAlwaysApplicable));
    check(always, CATALOG, room, "room has no always-applicable item");
  }
  return spots;
}

/** Fast lookups over one validated map. */
export interface SpotIndex {
  readonly map: SearchSpotMap;
  spotOf(itemId: string): string;
  itemsOf(spotId: string): readonly string[];
  roomOf(itemId: string): StageRoomId;
  roomOfSpot(spotId: string): StageRoomId;
  spotsIn(room: StageRoomId): readonly SearchSpot[];
  applicableItemsOf(spotId: string, household: Household): readonly string[];
}

export function indexSearchSpots(map: SearchSpotMap): SpotIndex {
  const byId = new Map(map.map((s) => [s.id, s]));
  const byItem = new Map<string, SearchSpot>();
  for (const spot of map) for (const item of spot.itemIds) byItem.set(item, spot);

  const spotById = (spotId: string): SearchSpot => {
    const spot = byId.get(spotId);
    if (spot === undefined) throw new Error(`Search_Spot_Map: unknown spot "${spotId}"`);
    return spot;
  };
  const spotByItem = (itemId: string): SearchSpot => {
    const spot = byItem.get(itemId);
    if (spot === undefined) throw new Error(`Search_Spot_Map: item "${itemId}" has no spot`);
    return spot;
  };

  return {
    map,
    spotOf: (itemId) => spotByItem(itemId).id,
    itemsOf: (spotId) => spotById(spotId).itemIds,
    roomOf: (itemId) => spotByItem(itemId).room,
    roomOfSpot: (spotId) => spotById(spotId).room,
    spotsIn: (room) => map.filter((s) => s.room === room),
    applicableItemsOf: (spotId, household) => spotById(spotId).itemIds.filter((id) => itemApplies(id, household)),
  };
}
