import { describe, expect, it } from "vitest";
import { emptyInventory } from "../../../src/model/inventory.ts";
import { recordAnswer } from "../../../src/sim/hunt.ts";

describe("recordAnswer", () => {
  it("a new answer replaces the earlier one and its Inventory effect", () => {
    const a = recordAnswer(emptyInventory(), {}, "radio", "found");
    expect(a.inventory.has.radio).toBe(true);
    const b = recordAnswer(a.inventory, a.hunt, "radio", "unsure");
    expect(b.inventory.has.radio).toBe(false);
    expect(b.hunt.radio).toBe("unsure");
    const c = recordAnswer(emptyInventory(), {}, "flashlights", "found", 3);
    expect(c.inventory.flashlights).toBe(3);
    expect(recordAnswer(c.inventory, c.hunt, "flashlights", "missing").inventory.flashlights).toBe(0);
  });
});
