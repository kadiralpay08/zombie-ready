import { describe, expect, it } from "vitest";
import goBagJson from "../../../src/data/go-bag-items.json";
import { loadGoBag, REQUIRED_DECOY_IDS } from "../../../src/data/loaders/go-bag.loader.ts";
import { CatalogValidationError } from "../../../src/data/loaders/validate.ts";
import { chooseGoBagItems } from "../../../src/sim/selection.ts";
import { catalogs, strings } from "../../helpers/sim-fixtures.ts";

const KIT_URL = "https://www.ready.gov/kit";
const pool = catalogs.goBag;
const clone = (): { items: Record<string, unknown>[]; decoys: Record<string, unknown>[] } => JSON.parse(JSON.stringify(goBagJson));
const load = (raw: unknown) => loadGoBag(raw, catalogs.items, strings);

describe("go-bag pool", () => {
  it("has at least 10 kit items and 4 decoys", () => {
    expect(pool.items.length).toBeGreaterThanOrEqual(10);
    expect(pool.decoys.length).toBeGreaterThanOrEqual(4);
  });

  it("gives every kit item the Kit guidance URL", () => {
    expect(pool.items.every((i) => i.sourceUrl === KIT_URL)).toBe(true);
  });

  it("includes the rubber chicken, disco ball and lava lamp decoys", () => {
    for (const id of REQUIRED_DECOY_IDS) expect(pool.decoys.some((d) => d.id === id)).toBe(true);
  });

  it("links itemId only to real Item_Catalog entries", () => {
    const ids = new Set(catalogs.items.map((i) => i.id));
    expect(pool.items.some((i) => i.itemId !== undefined)).toBe(true);
    expect(pool.items.every((i) => i.itemId === undefined || ids.has(i.itemId))).toBe(true);
  });

  it("chooses 8 items and 4 decoys, the same for the same seed", () => {
    const a = chooseGoBagItems(12345, pool);
    expect(a.items).toHaveLength(8);
    expect(a.decoys).toHaveLength(4);
    expect(chooseGoBagItems(12345, pool)).toEqual(a);
  });
});

describe("loadGoBag rejects bad data", () => {
  const fails = (raw: unknown, reason: RegExp, entry?: string): void => {
    try {
      load(raw);
    } catch (e) {
      expect(e).toBeInstanceOf(CatalogValidationError);
      const err = e as CatalogValidationError;
      expect(err.catalogName).toBe("goBag");
      expect(err.reason).toMatch(reason);
      if (entry !== undefined) expect(err.entryId).toBe(entry);
      return;
    }
    throw new Error("expected a CatalogValidationError");
  };

  it("accepts the bundled file", () => {
    expect(() => load(goBagJson)).not.toThrow();
  });

  it("rejects a non-Kit sourceUrl", () => {
    const raw = clone();
    raw.items[0]!.sourceUrl = "https://www.ready.gov/plan";
    fails(raw, /Kit guidance URL/, String(raw.items[0]!.id));
  });

  it("rejects an unknown itemId", () => {
    const raw = clone();
    raw.items[0]!.itemId = "nope";
    fails(raw, /Item_Catalog/);
  });

  it("rejects a missing label key", () => {
    const raw = clone();
    raw.decoys[0]!.labelKey = "goBag.missing";
    fails(raw, /en\.json/);
  });

  it("rejects a duplicate id", () => {
    const raw = clone();
    raw.items[1]!.id = raw.items[0]!.id;
    fails(raw, /duplicate/);
  });

  it("rejects small pools", () => {
    const few = clone();
    few.items = few.items.slice(0, 9);
    fails(few, /at least 10/);
    const noDecoys = clone();
    noDecoys.decoys = noDecoys.decoys.slice(0, 3);
    fails(noDecoys, /at least 4/);
  });

  it("rejects a pool without a required decoy", () => {
    const raw = clone();
    raw.decoys = raw.decoys.filter((d) => d.id !== "lava-lamp");
    fails(raw, /required decoy/, "lava-lamp");
  });
});
