import { describe, expect, it } from "vitest";
import { huntStamp } from "../../src/ui/components/hunt.ts";

describe("huntStamp", () => {
  it("maps the share of items found to a stamp", () => {
    expect(huntStamp(0, 10)).toBe("shopping");
    expect(huntStamp(3, 10)).toBe("shopping");
    expect(huntStamp(4, 10)).toBe("almost");
    expect(huntStamp(7, 10)).toBe("almost");
    expect(huntStamp(8, 10)).toBe("ready");
    expect(huntStamp(0, 0)).toBe("ready");
  });
});
