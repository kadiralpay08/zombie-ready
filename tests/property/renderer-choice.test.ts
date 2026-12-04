import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { QUALITY_ORDER } from "../../src/sim/quality.ts";
import type { QualityLevel } from "../../src/sim/quality.ts";
import { activeRenderer } from "../../src/sim/renderer-choice.ts";
import type { RendererChoice } from "../../src/sim/renderer-choice.ts";

describe("Active_Renderer", () => {
  // Feature: showtime, Property 32: Active_Renderer falls back to Simple when it must
  // For all inputs, activeRenderer returns Simple whenever WebGL2 support is false, a Context_Loss
  // occurred or the Quality_Level is simple, returns Simple for the Renderer_Choice "simple", and
  // returns 3D for a missing Renderer_Choice exactly when WebGL2 support is true, no Context_Loss
  // occurred and the Quality_Level is not simple.
  // **Validates: Requirements 48.4, 49.1, 56.8, 55.1**
  it("Property 32: falls back to Simple when it must", () => {
    fc.assert(
      fc.property(
        fc.constantFrom<RendererChoice | undefined>("3d", "simple", undefined),
        fc.boolean(),
        fc.boolean(),
        fc.constantFrom<QualityLevel>(...QUALITY_ORDER),
        (choice, webgl2, lost, quality) => {
          const r = activeRenderer(choice, webgl2, lost, quality);
          if (!webgl2 || lost || quality === "simple") expect(r).toBe("simple");
          if (choice === "simple") expect(r).toBe("simple");
          if (choice === undefined) expect(r === "3d").toBe(webgl2 && !lost && quality !== "simple");
          // The default Quality_Level behaves as "high".
          expect(activeRenderer(choice, webgl2, lost)).toBe(activeRenderer(choice, webgl2, lost, "high"));
        },
      ),
      { numRuns: 100 },
    );
  });
});
