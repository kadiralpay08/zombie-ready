import { describe, expect, it } from "vitest";
import { QUALITY_LEVELS, defaultQuality, isQualityLevel, isSoftwareGpu, postSettings } from "../../../src/ui/three/art/quality.ts";

// Art-pass task 1.4: the Post_Pipeline settings per Quality_Level (the level itself comes from
// Lane A's Quality_Controller, lanes.md rule 10).
describe("art-pass quality settings", () => {
  it("recognizes software renderers", () => {
    expect(isSoftwareGpu("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)")).toBe(true);
    expect(isSoftwareGpu("llvmpipe (LLVM 15.0.7, 256 bits)")).toBe(true);
    expect(isSoftwareGpu("ANGLE (AMD, AMD Radeon 780M Graphics (0x000015BF) Direct3D11 vs_5_0 ps_5_0, D3D11)")).toBe(false);
    expect(isSoftwareGpu("ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)")).toBe(false);
  });

  it("assumes high on a real GPU and low on a software rasterizer until a controller decides", () => {
    expect(defaultQuality("AMD Radeon 780M")).toBe("high");
    expect(defaultQuality("SwiftShader")).toBe("low");
  });

  it("runs the full pipeline at high, a cheaper one at medium and none at low or simple", () => {
    for (const width of [1280, 390]) {
      const high = postSettings("high", width);
      const medium = postSettings("medium", width);
      expect(high.post && high.fxaa && medium.post && medium.fxaa).toBe(true);
      expect(medium.bloomScale).toBeLessThan(high.bloomScale);
      expect(medium.bloomStrength).toBeLessThan(high.bloomStrength);
      expect(postSettings("low", width).post).toBe(false);
      expect(postSettings("simple", width).post).toBe(false);
    }
    expect(postSettings("high", 390).bloomScale).toBeLessThan(postSettings("high", 1280).bloomScale);
  });

  it("knows the four showtime levels", () => {
    expect(QUALITY_LEVELS).toEqual(["high", "medium", "low", "simple"]);
    expect(isQualityLevel("simple")).toBe(true);
    expect(isQualityLevel("ultra")).toBe(false);
  });
});
