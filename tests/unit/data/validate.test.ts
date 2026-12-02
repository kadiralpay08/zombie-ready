import { describe, expect, it } from "vitest";
import { CatalogValidationError, assertCatalog, check, isRecord } from "../../../src/data/loaders/validate.ts";

interface Entry {
  readonly id: string;
  readonly n: number;
}

function validateEntry(entry: unknown, id: string): Entry {
  check(isRecord(entry), "items", id, "expected an object");
  check(typeof entry.id === "string", "items", id, "missing id");
  check(typeof entry.n === "number", "items", id, "n must be a number");
  return { id: entry.id, n: entry.n };
}

describe("assertCatalog", () => {
  it("returns typed entries when all are valid", () => {
    expect(assertCatalog("items", [{ id: "a", n: 1 }, { id: "b", n: 2 }], validateEntry)).toHaveLength(2);
  });

  it("names the catalog and the entry when an entry is invalid", () => {
    const run = () => assertCatalog("items", [{ id: "a", n: 1 }, { id: "b", n: "x" }], validateEntry);
    expect(run).toThrow(CatalogValidationError);
    try {
      run();
    } catch (e) {
      expect(e).toMatchObject({ catalogName: "items", entryId: "b" });
      expect(String((e as Error).message)).toContain('"items"');
    }
  });

  it("uses the position when an entry has no id", () => {
    expect(() => assertCatalog("items", [{ n: 1 }], validateEntry)).toThrow(/entry "#0"/);
  });

  it("rejects duplicate ids and a root that is not a list", () => {
    expect(() => assertCatalog("items", [{ id: "a", n: 1 }, { id: "a", n: 2 }], validateEntry)).toThrow(/duplicate id/);
    expect(() => assertCatalog("items", { id: "a" }, validateEntry)).toThrow(/\(root\)/);
  });
});