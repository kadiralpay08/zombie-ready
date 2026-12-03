// Go_Bag pool loader: the real kit items (Guidance_Doc "Kit" section) and the silly decoys. Pure.
import { sectionByTitle } from "../guidance.ts";
import type { ItemCatalogEntry } from "./items.loader.ts";
import { assertCatalog, check, isRecord } from "./validate.ts";

export interface GoBagItem {
  readonly id: string;
  readonly labelKey: string;
  /** The Kit section URL. */
  readonly sourceUrl: string;
  /** Item_Catalog id when the item has a Supplies entry, so the report can link to it. */
  readonly itemId?: string;
}

export interface DecoyItem {
  readonly id: string;
  readonly labelKey: string;
}

/** `items` is the kit pool; the name matches GoBagPoolLike in src/sim/selection.ts. */
export interface GoBagPool {
  readonly items: readonly GoBagItem[];
  readonly decoys: readonly DecoyItem[];
}

export const MIN_KIT_ITEMS = 10;
export const MIN_DECOYS = 4;
export const REQUIRED_DECOY_IDS: readonly string[] = ["rubber-chicken", "disco-ball", "lava-lamp"];

export const EMPTY_GO_BAG_POOL: GoBagPool = { items: [], decoys: [] };

export function loadGoBag(
  raw: unknown,
  itemCatalog: readonly ItemCatalogEntry[],
  strings: Readonly<Record<string, string>>,
): GoBagPool {
  check(isRecord(raw), "goBag", "(root)", "expected an object with items and decoys");
  const kitUrl = sectionByTitle("Kit")?.url;
  check(kitUrl !== undefined, "goBag", "(root)", "the guidance index has no Kit section");
  const itemIds = new Set(itemCatalog.map((i) => i.id));
  const hasLabel = (key: unknown): key is string => typeof key === "string" && key in strings;

  const items = assertCatalog("goBag", raw.items, (entry, id): GoBagItem => {
    check(isRecord(entry), "goBag", id, "expected an object");
    check(typeof entry.id === "string" && entry.id !== "", "goBag", id, "missing id");
    check(hasLabel(entry.labelKey), "goBag", id, "labelKey is missing from en.json");
    check(entry.sourceUrl === kitUrl, "goBag", id, `sourceUrl must be the Kit guidance URL (${kitUrl})`);
    if (entry.itemId === undefined) return { id: entry.id, labelKey: entry.labelKey, sourceUrl: kitUrl };
    check(typeof entry.itemId === "string" && itemIds.has(entry.itemId), "goBag", id, "itemId is not in the Item_Catalog");
    return { id: entry.id, labelKey: entry.labelKey, sourceUrl: kitUrl, itemId: entry.itemId };
  });
  check(items.length >= MIN_KIT_ITEMS, "goBag", "items", `needs at least ${MIN_KIT_ITEMS} kit items`);

  const decoys = assertCatalog("goBag", raw.decoys, (entry, id): DecoyItem => {
    check(isRecord(entry), "goBag", id, "expected an object");
    check(typeof entry.id === "string" && entry.id !== "", "goBag", id, "missing id");
    check(hasLabel(entry.labelKey), "goBag", id, "labelKey is missing from en.json");
    return { id: entry.id, labelKey: entry.labelKey };
  });
  check(decoys.length >= MIN_DECOYS, "goBag", "decoys", `needs at least ${MIN_DECOYS} decoys`);
  for (const required of REQUIRED_DECOY_IDS) {
    check(decoys.some((d) => d.id === required), "goBag", required, "required decoy is missing");
  }
  const kitIds = new Set(items.map((i) => i.id));
  for (const d of decoys) check(!kitIds.has(d.id), "goBag", d.id, "decoy id is also a kit item id");
  return { items, decoys };
}
