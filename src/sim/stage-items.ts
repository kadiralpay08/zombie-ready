// The stage item props (Requirements 41.1 to 41.3, 41.11): the Applicable Physical_Items, each at
// its Search_Spot and room. An item the Inventory holds is an Item_Prop (held); the others are
// Missing_Outlines. At most 23, never twice. Pure: no DOM, no network, deterministic.
import { bundledSpotIndex } from "../data/catalogs.ts";
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
import type { SpotIndex } from "../data/loaders/search-spots.loader.ts";
import { itemApplies } from "../model/applicability.ts";
import type { Household } from "../model/household.ts";
import { isBooleanItemId, isCountItemId } from "../model/inventory.ts";
import type { Inventory } from "../model/inventory.ts";

export interface StageItem {
  readonly itemId: string;
  readonly spot: string;
  readonly room: StageRoomId;
  readonly held: boolean;
}

/** True when the Inventory holds the item: a count above 0 (water in gallons), or a yes. */
export function inventoryHolds(inv: Inventory, itemId: string): boolean {
  if (isCountItemId(itemId)) return (itemId === "water" ? inv.waterGallons : inv[itemId]) > 0;
  if (isBooleanItemId(itemId)) return inv.has[itemId] === true;
  return false;
}

/** Exactly the Applicable Physical_Items, in Search_Spot_Map order: held -> Item_Prop, else Missing_Outline. */
export function stageItemProps(
  household: Household,
  inv: Inventory,
  index: SpotIndex = bundledSpotIndex(),
): readonly StageItem[] {
  const out: StageItem[] = [];
  for (const spot of index.map) {
    for (const itemId of spot.itemIds) {
      if (!itemApplies(itemId, household)) continue;
      out.push({ itemId, spot: spot.id, room: spot.room, held: inventoryHolds(inv, itemId) });
    }
  }
  return out;
}
