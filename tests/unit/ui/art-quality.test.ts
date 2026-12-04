import { describe, expect, it } from "vitest";
import { QUALITY_SETTINGS, QUALITY_SLOW_LIMIT, QUALITY_WINDOW, initialQuality, isQualityLevel, isSoftwareGpu, lowerLevel, observeFrame, startQuality } from "../../../src/ui/three/art/quality.ts";

// Art-pass task 1.4: the Adaptive_Quality controller.
describe("Adaptive_Quality", () => {
  it("recognizes software renderers", () => {
    expect(isSoftwareGpu("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)")).toBe(true);
    expect(isSoftwareGpu("llvmpipe (LLVM 15.0.7, 256 bits)")).toBe(true);
    expect(isSoftwareGpu("ANGLE (AMD, AMD Radeon 780M Graphics (0x000015BF) Direct3D11 vs_5_0 ps_5_0, D3D11)")).toBe(false);
    expect(isSoftwareGpu("ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)")).toBe(false);
  });

  it("starts at low on a software GPU, medium on narrow screens, else high", () => {
    expect(initialQuality("SwiftShader", 1280)).toBe("low");
    expect(initialQuality("AMD Radeon 780M", 390)).toBe("medium");
    expect(initialQuality("AMD Radeon 780M", 480)).toBe("medium");
    expect(initialQuality("AMD Radeon 780M", 481)).toBe("high");
  });

  it("steps down by one when more than a quarter of a full window is slow", () => {
    let s = startQuality("high");
    for (let i = 0; i < QUALITY_WINDOW - QUALITY_SLOW_LIMIT - 1; i++) s = observeFrame(s, 16.7);
    for (let i = 0; i < QUALITY_SLOW_LIMIT; i++) s = observeFrame(s, 33);
    expect(s.level).toBe("high");
    s = observeFrame(s, 33);
    expect(s.level).toBe("medium");
    expect(s.window).toEqual([]);
  });

  it("ignores hitches and nonsense intervals", () => {
    let s = startQuality("high");
    for (let i = 0; i < 200; i++) s = observeFrame(s, 400);
    for (const ms of [Number.NaN, -5, 0, Number.POSITIVE_INFINITY]) s = observeFrame(s, ms);
    expect(s).toEqual(startQuality("high"));
  });

  it("orders the levels and their settings", () => {
    expect(lowerLevel("high")).toBe("medium");
    expect(lowerLevel("medium")).toBe("low");
    expect(lowerLevel("low")).toBe("low");
    expect(QUALITY_SETTINGS.high.post && QUALITY_SETTINGS.medium.post).toBe(true);
    expect(QUALITY_SETTINGS.low.post).toBe(false);
    expect(QUALITY_SETTINGS.medium.bloomScale).toBeLessThan(QUALITY_SETTINGS.high.bloomScale);
    expect(isQualityLevel("medium")).toBe(true);
    expect(isQualityLevel("ultra")).toBe(false);
  });
});
