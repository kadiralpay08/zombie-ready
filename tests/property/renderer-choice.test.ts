import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { activeRenderer } from "../../src/sim/renderer-choice.ts";
import type { RendererChoice } from "../../src/sim/renderer-choice.ts";

describe("Active_Renderer", () => {
  // Feature: showtime, Property 32: Active_Renderer falls back to Simple when it must
  // For all inputs, activeRenderer returns Simple whenever WebGL2 support is false or a Context_Loss
  // occurred, returns Simple for the Renderer_Choice "simple", and returns 3D for a missing
  // Renderer_Choice exactly when WebGL2 support is true.
  // **Validates: Requirements 48.4, 49.1, 55.1**
  it("Property 32: falls back to Simple when it must", () => {
    fc.assert(
      fc.property(fc.constantFrom<RendererChoice | undefined>("3d", "simple", undefined), fc.boolean(), fc.boolean(), (choice, webgl2, lost) => {
        const r = activeRenderer(choice, webgl2, lost);
        if (!webgl2 || lost) expect(r).toBe("simple");
        if (choice === "simple") expect(r).toBe("simple");
        if (choice === undefined && !lost) expect(r === "3d").toBe(webgl2);
      }),
      { numRuns: 100 },
    );
  });
});
