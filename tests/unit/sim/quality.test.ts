import { describe, expect, it } from "vitest";
import {
  EMPTY_WARM_UP,
  MIN_SAMPLES,
  QUALITY_ORDER,
  SIMPLE_P95_MS,
  STEP_P95_MS,
  addFrame,
  isQualityLevel,
  nextQualityLevel,
  p95,
  parseQualityHold,
  qualitySettings,
  windowReady,
} from "../../../src/sim/quality.ts";
import type { QualityLevel, WarmUp } from "../../../src/sim/quality.ts";

const many = (ms: number, n = 40): number[] => Array.from({ length: n }, () => ms);

describe("Quality_Levels (Requirement 56.1)", () => {
  it("are ordered from highest to lowest", () => {
    expect(QUALITY_ORDER).toEqual(["high", "medium", "low", "simple"]);
    expect(QUALITY_ORDER.every(isQualityLevel)).toBe(true);
    expect(["High", "ultra", "", null, 1].some(isQualityLevel)).toBe(false);
  });
});

describe("p95 (nearest rank)", () => {
  it("picks the nearest-rank 95th percentile", () => {
    expect(p95([])).toBe(0);
    expect(p95([7])).toBe(7);
    // 20 samples: rank ceil(19) = 19, the 19th smallest.
    const twenty = Array.from({ length: 20 }, (_, i) => i + 1);
    expect(p95(twenty)).toBe(19);
    // 100 samples 1..100: rank 95.
    expect(p95(Array.from({ length: 100 }, (_, i) => 100 - i))).toBe(95);
  });
  it("does not reorder its input", () => {
    const input = [3, 1, 2];
    p95(input);
    expect(input).toEqual([3, 1, 2]);
  });
});

describe("nextQualityLevel (Requirement 56.3)", () => {
  it("keeps the level with fewer than 20 samples", () => {
    for (const level of QUALITY_ORDER) expect(nextQualityLevel(many(100, MIN_SAMPLES - 1), level)).toBe(level);
  });
  it("keeps the level when the 95th percentile is 25 ms or less", () => {
    expect(nextQualityLevel(many(STEP_P95_MS), "high")).toBe("high");
    expect(nextQualityLevel(many(10), "medium")).toBe("medium");
    expect(nextQualityLevel(many(STEP_P95_MS), "low")).toBe("low");
  });
  it("steps high to medium and medium to low above 25 ms", () => {
    expect(nextQualityLevel(many(30), "high")).toBe("medium");
    expect(nextQualityLevel(many(25.5), "medium")).toBe("low");
    // A slow frame past 40 ms still moves only one step from high or medium.
    expect(nextQualityLevel(many(200), "high")).toBe("medium");
    expect(nextQualityLevel(many(200), "medium")).toBe("low");
  });
  it("steps low to simple only above 40 ms", () => {
    expect(nextQualityLevel(many(30), "low")).toBe("low");
    expect(nextQualityLevel(many(SIMPLE_P95_MS), "low")).toBe("low");
    expect(nextQualityLevel(many(45), "low")).toBe("simple");
  });
  it("stays at simple", () => {
    expect(nextQualityLevel(many(500), "simple")).toBe("simple");
    expect(nextQualityLevel(many(1), "simple")).toBe("simple");
  });
  it("looks at the 95th percentile, not the mean", () => {
    // 19 fast frames and 1 slow one out of 20: p95 is the 19th, still fast.
    expect(nextQualityLevel([...many(10, 19), 500], "high")).toBe("high");
    // 2 slow frames out of 20 put the 19th sample above 25 ms.
    expect(nextQualityLevel([...many(10, 18), 30, 30], "high")).toBe("medium");
  });
  it("reaches a fixed point within three steps", () => {
    for (const ms of [10, 30, 45, 1000]) {
      let level: QualityLevel = "high";
      const seen: QualityLevel[] = [level];
      for (let i = 0; i < 3; i++) {
        level = nextQualityLevel(many(ms), level);
        seen.push(level);
      }
      expect(nextQualityLevel(many(ms), level), `samples of ${ms} ms, path ${seen.join(" > ")}`).toBe(level);
    }
    const start: QualityLevel = "high";
    expect([10, 30, 45].map((ms) => [0, 1, 2].reduce((l: QualityLevel) => nextQualityLevel(many(ms), l), start))).toEqual(["high", "low", "simple"]);
  });
});

describe("qualitySettings (Requirement 56.4, 47.3, 46.7)", () => {
  it("high uses the DPR_Cap, the 47.3 shadow map and the full budget", () => {
    expect(qualitySettings("high", 1280, 3)).toEqual({ dpr: 2, shadowMap: 2048, shadows: true, particleBudget: 600, pointLightShadows: false });
    expect(qualitySettings("high", 390, 3)).toEqual({ dpr: 1.5, shadowMap: 1024, shadows: true, particleBudget: 250, pointLightShadows: false });
    expect(qualitySettings("high", 1280, 1.25).dpr).toBe(1.25);
  });
  it("medium caps the pixel ratio at 1, the shadow map at 1024 and halves the budget", () => {
    expect(qualitySettings("medium", 1280, 2)).toEqual({ dpr: 1, shadowMap: 1024, shadows: true, particleBudget: 300, pointLightShadows: false });
    expect(qualitySettings("medium", 390, 3)).toEqual({ dpr: 1, shadowMap: 1024, shadows: true, particleBudget: 125, pointLightShadows: false });
    expect(qualitySettings("medium", 1280, 0.75).dpr).toBe(0.75);
  });
  it("low is medium with no shadow-casting light", () => {
    expect(qualitySettings("low", 1280, 2)).toEqual({ dpr: 1, shadowMap: 0, shadows: false, particleBudget: 300, pointLightShadows: false });
    expect(qualitySettings("low", 480, 2)).toEqual({ dpr: 1, shadowMap: 0, shadows: false, particleBudget: 125, pointLightShadows: false });
  });
});

describe("warm-up sampler (Requirements 56.6, 56.7, 56.16)", () => {
  const rendered = (t: number, running = true, visible = true) => ({ kind: "rendered", t, running, visible }) as const;
  const run = (events: Parameters<typeof addFrame>[1][]): WarmUp => events.reduce(addFrame, EMPTY_WARM_UP);

  it("records the intervals of consecutive running, visible frames", () => {
    const w = run([rendered(0), rendered(16), rendered(40)]);
    expect(w.samples).toEqual([16, 24]);
    expect(w.totalMs).toBe(40);
  });
  it("adds no interval across a gap, a hidden frame or a frame that was not running", () => {
    expect(run([rendered(0), { kind: "gap" }, rendered(500)]).samples).toEqual([]);
    expect(run([rendered(0), rendered(10, true, false), rendered(20)]).samples).toEqual([]);
    expect(run([rendered(0), rendered(10, false), rendered(20)]).samples).toEqual([]);
    expect(run([rendered(0), rendered(10), { kind: "gap" }, rendered(900), rendered(920)]).samples).toEqual([10, 20]);
  });
  it("is ready at 3 s of samples and at least 20 of them", () => {
    const frames = (n: number, ms: number) => run(Array.from({ length: n + 1 }, (_, i) => rendered(i * ms)));
    expect(windowReady(frames(20, 150))).toBe(true); // 20 samples, 3000 ms
    expect(windowReady(frames(19, 200))).toBe(false); // 19 samples, 3800 ms
    expect(windowReady(frames(100, 29))).toBe(false); // 2900 ms
    expect(windowReady(frames(100, 30))).toBe(true);
    expect(windowReady(EMPTY_WARM_UP)).toBe(false);
  });
  it("never records a non-positive interval", () => {
    expect(run([rendered(10), rendered(10), rendered(5)]).samples).toEqual([]);
  });
});

describe("parseQualityHold (Requirement 56.13)", () => {
  it("accepts a valid hold and frameMs", () => {
    expect(parseQualityHold('{"hold":"high"}')).toEqual({ hold: "high" });
    expect(parseQualityHold('{"hold":"medium"}')).toEqual({ hold: "medium" });
    expect(parseQualityHold('{"hold":"low"}')).toEqual({ hold: "low" });
    expect(parseQualityHold('{"frameMs":30}')).toEqual({ frameMs: 30 });
    expect(parseQualityHold('{"frameMs":1}')).toEqual({ frameMs: 1 });
    expect(parseQualityHold('{"frameMs":1000}')).toEqual({ frameMs: 1000 });
    expect(parseQualityHold('{"hold":"low","frameMs":12.5}')).toEqual({ hold: "low", frameMs: 12.5 });
    expect(parseQualityHold('{"hold":"high","note":"ignored"}')).toEqual({ hold: "high" });
  });
  it("rejects anything else", () => {
    for (const raw of [
      null,
      "",
      "high",
      "not json",
      "null",
      "42",
      '"high"',
      "[]",
      '["high"]',
      "{}",
      '{"hold":"simple"}',
      '{"hold":"HIGH"}',
      '{"hold":1}',
      '{"frameMs":0}',
      '{"frameMs":0.5}',
      '{"frameMs":1001}',
      '{"frameMs":-30}',
      '{"frameMs":"30"}',
      '{"frameMs":null}',
      '{"hold":"high","frameMs":5000}',
      '{"hold":"ultra","frameMs":30}',
    ]) {
      expect(parseQualityHold(raw), String(raw)).toBeNull();
    }
  });
});
