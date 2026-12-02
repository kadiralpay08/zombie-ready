import { describe, it } from "vitest";
import fc from "fast-check";

describe("property test runner", () => {
  it("runs fast-check", () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer(), (a, b) => a + b === b + a),
      { numRuns: 100 },
    );
  });
});