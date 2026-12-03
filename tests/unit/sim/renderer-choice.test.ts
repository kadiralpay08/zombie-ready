import { describe, expect, it } from "vitest";
import { activeRenderer, isRendererChoice } from "../../../src/sim/renderer-choice.ts";

describe("Active_Renderer (Requirements 48.4, 48.7, 49.1)", () => {
  it("defaults to 3D only when WebGL2 works", () => {
    expect(activeRenderer(undefined, true, false)).toBe("3d");
    expect(activeRenderer(undefined, false, false)).toBe("simple");
  });
  it("follows the saved choice when it can", () => {
    expect(activeRenderer("3d", true, false)).toBe("3d");
    expect(activeRenderer("simple", true, false)).toBe("simple");
  });
  it("falls back to Simple without WebGL2 or after a Context_Loss", () => {
    expect(activeRenderer("3d", false, false)).toBe("simple");
    expect(activeRenderer("3d", true, true)).toBe("simple");
    expect(activeRenderer(undefined, true, true)).toBe("simple");
  });
  it("recognizes only the two choices", () => {
    expect(["3d", "simple"].every(isRendererChoice)).toBe(true);
    expect(["3D", "iso", "", null, 3].some(isRendererChoice)).toBe(false);
  });
});
