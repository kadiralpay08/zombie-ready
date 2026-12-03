import { describe, expect, it } from "vitest";
import goBagJson from "../../src/data/go-bag-items.json";
import { goBagLayout, goBagRecord, isFullGoBag, missedIds } from "../../src/sim/go-bag";

const pool = goBagJson as { items: { id: string; labelKey: string }[]; decoys: { id: string; labelKey: string }[] };

describe("go-bag rules", () => {
  it("places 8 kit items and 4 decoys, the same for the same seed", () => {
    const a = goBagLayout(7, pool);
    expect(a.filter((p) => p.kind === "item")).toHaveLength(8);
    expect(a.filter((p) => p.kind === "decoy")).toHaveLength(4);
    expect(goBagLayout(7, pool)).toEqual(a);
  });

  it("counts a full go-bag only with every item and no decoy", () => {
    expect(isFullGoBag({ packed: 8, total: 8, decoyGrabs: 0 })).toBe(true);
    expect(isFullGoBag({ packed: 8, total: 8, decoyGrabs: 1 })).toBe(false);
    expect(isFullGoBag({ packed: 7, total: 8, decoyGrabs: 0 })).toBe(false);
  });

  it("lists missed items and builds the record", () => {
    const outcome = { itemIds: ["a", "b", "c"], packedIds: ["b"], decoyGrabs: 2 };
    expect(missedIds(outcome)).toEqual(["a", "c"]);
    expect(goBagRecord(outcome)).toEqual({ packed: 1, total: 3, decoyGrabs: 2 });
  });
});
