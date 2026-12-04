// Loads and validates the three game catalogs once. Any problem throws a
// CatalogValidationError naming the catalog and entry (Requirement 8.16). Pure.
import eventsJson from "./events.json";
import itemsJson from "./items.json";
import threatsJson from "./threats.json";
import { loadEvents } from "./loaders/events.loader.ts";
import type { EventDefinition } from "./loaders/events.loader.ts";
import { loadItems } from "./loaders/items.loader.ts";
import type { ItemCatalogEntry } from "./loaders/items.loader.ts";
import { loadThreats } from "./loaders/threats.loader.ts";
import type { ThreatCatalogEntry } from "./loaders/threats.loader.ts";

import goBagJson from "./go-bag-items.json";
import roomMapJson from "./room-map.json";
import decisionsJson from "./decisions.json";
import decisionScheduleJson from "./decision-schedule.json";
import { loadDecisions } from "./loaders/decisions.loader.ts";
import type { DecisionQuestion } from "./loaders/decisions.loader.ts";
import { loadDecisionSchedule } from "./loaders/decision-schedule.loader.ts";
import type { DecisionScheduleEntry } from "./loaders/decision-schedule.loader.ts";
import { EMPTY_GO_BAG_POOL, loadGoBag } from "./loaders/go-bag.loader.ts";
import type { GoBagPool } from "./loaders/go-bag.loader.ts";
import { loadRoomMap } from "./loaders/room-map.loader.ts";
import type { RoomMap, StageRoomId } from "./loaders/room-map.loader.ts";
import searchSpotsJson from "./search-spots.json";
import { indexSearchSpots, loadSearchSpots } from "./loaders/search-spots.loader.ts";
import type { SearchSpot, SearchSpotMap, SpotIndex } from "./loaders/search-spots.loader.ts";
import type { Household } from "../model/household.ts";

export interface Catalogs {
  readonly roomMap: RoomMap;
  readonly items: readonly ItemCatalogEntry[];
  readonly events: readonly EventDefinition[];
  readonly threats: readonly ThreatCatalogEntry[];
  /** From decisions.json and decision-schedule.json; empty when a caller supplies none. */
  readonly decisions: readonly DecisionQuestion[];
  readonly decisionSchedule: readonly DecisionScheduleEntry[];
  /** From go-bag-items.json; empty when a caller supplies none. */
  readonly goBag: GoBagPool;
  /** From search-spots.json (Requirement 35); empty when a caller supplies none. */
  readonly searchSpots: SearchSpotMap;
}

export function loadCatalogs(
  raw: { items: unknown; events: unknown; threats: unknown; roomMap: unknown; decisions?: unknown; decisionSchedule?: unknown; goBag?: unknown; searchSpots?: unknown },
  strings: Readonly<Record<string, string>>,
): Catalogs {
  const items = loadItems(raw.items, strings);
  const events = loadEvents(raw.events, strings);
  const threats = loadThreats(raw.threats, events, strings);
  const roomMap = loadRoomMap(raw.roomMap, events);
  const decisions = raw.decisions === undefined ? [] : loadDecisions(raw.decisions, strings);
  const decisionSchedule = raw.decisionSchedule === undefined ? [] : loadDecisionSchedule(raw.decisionSchedule, events);
  const goBag = raw.goBag === undefined ? EMPTY_GO_BAG_POOL : loadGoBag(raw.goBag, items, strings);
  const searchSpots = raw.searchSpots === undefined ? [] : loadSearchSpots(raw.searchSpots);
  return { items, events, threats, roomMap, decisions, decisionSchedule, goBag, searchSpots };
}

const cache = new WeakMap<object, Catalogs>();

/**
 * The bundled catalogs, validated on first use against the given strings (en.json).
 * The strings are passed in so that src/data never imports src/i18n (structure.md).
 */
export function bundledCatalogs(strings: Readonly<Record<string, string>>): Catalogs {
  let catalogs = cache.get(strings);
  if (catalogs === undefined) {
    catalogs = loadCatalogs(
      {
        items: itemsJson,
        events: eventsJson,
        threats: threatsJson,
        roomMap: roomMapJson,
        decisions: decisionsJson,
        decisionSchedule: decisionScheduleJson,
        goBag: goBagJson,
        searchSpots: searchSpotsJson,
      },
      strings,
    );
    cache.set(strings, catalogs);
  }
  return catalogs;
}

let spotIndex: SpotIndex | undefined;

/**
 * The bundled Search_Spot_Map, validated on first use. It needs no strings, so the pure hunt
 * modules can use it without the I18n_Catalog. An invalid map throws a CatalogValidationError.
 */
export function bundledSpotIndex(): SpotIndex {
  spotIndex ??= indexSearchSpots(loadSearchSpots(searchSpotsJson));
  return spotIndex;
}

/** The Search_Spots in file order (Requirement 35.3). */
export function searchSpots(): readonly SearchSpot[] {
  return bundledSpotIndex().map;
}

/** The Search_Spot of a Physical_Item (Requirement 35.6). Throws for an item with no spot. */
export function spotOf(itemId: string): string {
  return bundledSpotIndex().spotOf(itemId);
}

/** Every Physical_Item of a Search_Spot, in file order. */
export function itemsOf(spotId: string): readonly string[] {
  return bundledSpotIndex().itemsOf(spotId);
}

/** The Stage_Room of a Physical_Item's Search_Spot. */
export function roomOf(itemId: string): StageRoomId {
  return bundledSpotIndex().roomOf(itemId);
}

/** The Applicable_Items of a Search_Spot for this household, through itemApplies. */
export function applicableItemsOf(spotId: string, household: Household): readonly string[] {
  return bundledSpotIndex().applicableItemsOf(spotId, household);
}