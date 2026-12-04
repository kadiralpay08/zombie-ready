import { describe, expect, it } from "vitest";
import { verdict } from "../../../src/sim/verdict.ts";
import { capitalizeLabel } from "../../../src/sim/label.ts";
import { capitalizeFirst } from "../../../src/ui/format.ts";

describe("verdict (Requirement 4.10)", () => {
  it("is pass or fail while the meter stays above 0", () => {
    expect(verdict({ passed: true, meterAfter: 100 })).toBe("pass");
    expect(verdict({ passed: false, meterAfter: 75 })).toBe("fail");
    expect(verdict({ passed: false, meterAfter: 0.5 })).toBe("fail");
  });

  it("is zombified exactly when the meter after the event is 0", () => {
    expect(verdict({ passed: false, meterAfter: 0 })).toBe("zombified");
    expect(verdict({ passed: true, meterAfter: 0 })).toBe("zombified");
  });
});

describe("capitalizeLabel (Requirements 5.1, 5.4, 5.5)", () => {
  it("upper-cases the first letter and keeps the numbering", () => {
    expect(capitalizeLabel("adult 1")).toBe("Adult 1");
    expect(capitalizeLabel("dog 1")).toBe("Dog 1");
    expect(capitalizeLabel("adult 2")).toBe("Adult 2");
    expect(capitalizeLabel("older adult 12")).toBe("Older adult 12");
  });

  it("leaves typed names, empty text and non-letters as they are", () => {
    expect(capitalizeLabel("Ana")).toBe("Ana");
    expect(capitalizeLabel("")).toBe("");
    expect(capitalizeLabel("1st")).toBe("1st");
  });

  it("is idempotent and never shifts the rest of the label", () => {
    for (const s of ["adult 1", "Adult 1", "ßa", "éva", "x"]) {
      const once = capitalizeLabel(s);
      expect(capitalizeLabel(once)).toBe(once);
      expect(once.slice(1)).toBe(s.slice(1));
    }
  });

  it("is the same function format.ts exports as capitalizeFirst", () => {
    expect(capitalizeFirst).toBe(capitalizeLabel);
  });
});
