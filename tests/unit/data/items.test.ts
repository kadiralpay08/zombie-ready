import { describe, expect, it } from "vitest";
import itemsJson from "../../../src/data/items.json";
import en from "../../../src/i18n/en.json";
import { loadItems } from "../../../src/data/loaders/items.loader.ts";
import { CatalogValidationError } from "../../../src/data/loaders/validate.ts";

const strings: Record<string, string> = en;
const clone = (): Array<Record<string, unknown>> => structuredClone(itemsJson) as Array<Record<string, unknown>>;

function rejection(raw: unknown): CatalogValidationError {
  try {
    loadItems(raw, strings);
  } catch (e) {
    if (e instanceof CatalogValidationError) return e;
    throw e;
  }
  throw new Error("expected the catalog to be rejected");
}

describe("items catalog", () => {
  it("loads the bundled catalog", () => {
    const items = loadItems(itemsJson, strings);
    expect(items.filter((i) => i.kind === "count").map((i) => i.id).sort()).toEqual(
      ["blankets", "daysOfFood", "flashlights", "water"],
    );
    expect(items.filter((i) => i.group === "plan")).toHaveLength(7);
    expect(items.find((i) => i.id === "petFoodAndWater")).toMatchObject({ kind: "boolean", group: "supply" });
  });

  it("every label is non-empty", () => {
    for (const item of loadItems(itemsJson, strings)) expect(strings[item.labelKey]?.trim(), item.id).toBeTruthy();
  });

  it.each([
    ["a non-guidance source URL", (c: Array<Record<string, unknown>>) => { c[0]!.sourceUrl = "https://example.com"; }, "sourceUrl"],
    ["a missing label key", (c: Array<Record<string, unknown>>) => { c[0]!.labelKey = "item.nope"; }, "labelKey"],
    ["a wrong kind", (c: Array<Record<string, unknown>>) => { c[0]!.kind = "number"; }, "kind"],
    ["a URL from another section", (c: Array<Record<string, unknown>>) => { c[0]!.guidanceSection = "Kit"; }, "does not belong"],
    ["an unknown id", (c: Array<Record<string, unknown>>) => { c[4]!.id = "laserSword"; }, "unknown"],
  ])("rejects %s and names the entry", (_name, mutate, reason) => {
    const c = clone();
    mutate(c);
    const e = rejection(c);
    expect(e.catalogName).toBe("items");
    expect(e.reason).toContain(reason);
  });

  it("rejects a catalog with a missing item", () => {
    const e = rejection(clone().filter((i) => i.id !== "whistle"));
    expect(e.entryId).toBe("whistle");
  });

  it("rejects a duplicate id", () => {
    const c = clone();
    c.push({ ...c[1]! });
    expect(rejection(c).reason).toBe("duplicate id");
  });
});