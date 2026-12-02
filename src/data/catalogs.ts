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

export interface Catalogs {
  readonly items: readonly ItemCatalogEntry[];
  readonly events: readonly EventDefinition[];
  readonly threats: readonly ThreatCatalogEntry[];
}

export function loadCatalogs(
  raw: { items: unknown; events: unknown; threats: unknown },
  strings: Readonly<Record<string, string>>,
): Catalogs {
  const items = loadItems(raw.items, strings);
  const events = loadEvents(raw.events, strings);
  const threats = loadThreats(raw.threats, events, strings);
  return { items, events, threats };
}

const cache = new WeakMap<object, Catalogs>();

/**
 * The bundled catalogs, validated on first use against the given strings (en.json).
 * The strings are passed in so that src/data never imports src/i18n (structure.md).
 */
export function bundledCatalogs(strings: Readonly<Record<string, string>>): Catalogs {
  let catalogs = cache.get(strings);
  if (catalogs === undefined) {
    catalogs = loadCatalogs({ items: itemsJson, events: eventsJson, threats: threatsJson }, strings);
    cache.set(strings, catalogs);
  }
  return catalogs;
}