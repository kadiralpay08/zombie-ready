// Item_Catalog loader: supplies and plan items for the Supplies & Plan screen. Pure.
import { BOOLEAN_ITEM_IDS, COUNT_ITEM_IDS } from "../../model/inventory.ts";
import { PLAN_ITEM_IDS } from "../../model/plan.ts";
import { isGuidanceUrl, sectionByTitle } from "../guidance.ts";
import type { GuidanceSectionTitle } from "../guidance.ts";
import { assertCatalog, check, isRecord } from "./validate.ts";

export type ItemGroup = "supply" | "plan";
export type ItemKind = "count" | "boolean";

export interface ItemCatalogEntry {
  readonly id: string;
  readonly group: ItemGroup;
  readonly kind: ItemKind;
  readonly labelKey: string;
  readonly sourceUrl: string;
  readonly guidanceSection: GuidanceSectionTitle;
}

const COUNT_IDS: readonly string[] = COUNT_ITEM_IDS;
const SUPPLY_BOOLEAN_IDS: readonly string[] = BOOLEAN_ITEM_IDS;
const PLAN_IDS: readonly string[] = PLAN_ITEM_IDS;

/**
 * Validate the raw items.json content against the model's item ids, the strings in
 * en.json and the guidance index. Throws CatalogValidationError on the first problem.
 */
export function loadItems(raw: unknown, strings: Readonly<Record<string, string>>): ItemCatalogEntry[] {
  const items = assertCatalog("items", raw, (entry, id): ItemCatalogEntry => {
    check(isRecord(entry), "items", id, "expected an object");
    const { group, kind, labelKey, sourceUrl, guidanceSection } = entry;
    check(typeof entry.id === "string" && entry.id !== "", "items", id, "missing id");
    check(group === "supply" || group === "plan", "items", id, 'group must be "supply" or "plan"');
    check(kind === "count" || kind === "boolean", "items", id, 'kind must be "count" or "boolean"');
    if (group === "plan") {
      check(PLAN_IDS.includes(id), "items", id, "unknown plan item id");
      check(kind === "boolean", "items", id, "plan items are yes/no");
    } else if (kind === "count") {
      check(COUNT_IDS.includes(id), "items", id, "unknown count item id");
    } else {
      check(SUPPLY_BOOLEAN_IDS.includes(id), "items", id, "unknown yes/no item id");
    }
    check(typeof labelKey === "string" && labelKey in strings, "items", id, "labelKey is missing from en.json");
    check(typeof sourceUrl === "string" && isGuidanceUrl(sourceUrl), "items", id, "sourceUrl is not a guidance URL");
    const section = typeof guidanceSection === "string" ? sectionByTitle(guidanceSection) : undefined;
    check(section !== undefined, "items", id, "unknown guidanceSection");
    check(section.url === sourceUrl, "items", id, "sourceUrl does not belong to guidanceSection");
    return { id, group, kind, labelKey, sourceUrl, guidanceSection: section.title };
  });
  const ids = new Set(items.map((i) => i.id));
  for (const required of [...COUNT_IDS, ...SUPPLY_BOOLEAN_IDS, ...PLAN_IDS]) {
    check(ids.has(required), "items", required, "item is missing from the catalog");
  }
  return items;
}