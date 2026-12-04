import { describe, expect, it } from "vitest";
import type { QualityHold, QualityLevel, ThreeQualityLevel } from "../../../src/sim/quality.ts";
import { createQualityController } from "../../../src/ui/three/quality-controller.ts";
import type { QualityController } from "../../../src/ui/three/quality-controller.ts";

// The Quality_Controller's logic over frame callbacks (showtime task 3.38, Requirement 56). The
// browser path, with House_3D applying each level, is in tests/e2e/3d/adaptive-quality.spec.ts.

function setup(hold: QualityHold | null = null) {
  let current = hold;
  const applied: ThreeQualityLevel[] = [];
  const changes: [QualityLevel, QualityLevel][] = [];
  const q = createQualityController({ readHold: () => current });
  q.bind({ applyQuality: (level) => applied.push(level) });
  q.onChange((level, previous) => changes.push([level, previous]));
  return { q, applied, changes, setHold: (h: QualityHold | null) => (current = h) };
}

/** Feed `n` running, visible frames `ms` apart, starting after a gap. */
function frames(q: QualityController, n: number, ms: number, start = 0): number {
  let t = start;
  for (let i = 0; i < n; i++) {
    q.rendered(t, true, true);
    t += ms;
  }
  return t;
}

describe("Quality_Controller", () => {
  it("starts at high and measuring", () => {
    const { q } = setup();
    expect(q.level).toBe("high");
    expect(q.measuring).toBe(true);
  });

  it("steps to medium and low, applying each within the frame, then stops at the fixed point", () => {
    const { q, applied, changes } = setup();
    let t = frames(q, 102, 30);
    expect(q.level).toBe("medium");
    expect(applied).toEqual(["medium"]);
    expect(q.measuring).toBe(true);
    q.gap();
    t = frames(q, 102, 30, t + 500);
    expect(q.level).toBe("low");
    expect(applied).toEqual(["medium", "low"]);
    frames(q, 102, 30, t + 500);
    expect(q.level).toBe("low");
    expect(q.measuring).toBe(false);
    expect(changes).toEqual([
      ["medium", "high"],
      ["low", "medium"],
    ]);
  });

  it("switches to simple from low above 40 ms without applying a House_3D level", () => {
    const { q, applied, changes } = setup();
    let t = 0;
    for (let i = 0; i < 3; i++) t = frames(q, 70, 45, t + 1000);
    expect(q.level).toBe("simple");
    expect(q.measuring).toBe(false);
    expect(applied).toEqual(["medium", "low"]);
    expect(changes.at(-1)).toEqual(["simple", "low"]);
    // Nothing more is measured while Simple.
    frames(q, 200, 100, t);
    expect(changes).toHaveLength(3);
  });

  it("keeps high for fast frames and stops measuring", () => {
    const { q, changes } = setup();
    frames(q, 302, 10);
    expect(q.level).toBe("high");
    expect(q.measuring).toBe(false);
    expect(changes).toEqual([]);
  });

  it("measures nothing across gaps, hidden frames or frames that were not running", () => {
    const { q } = setup();
    for (let i = 0; i < 400; i++) {
      q.rendered(i * 100, true, true);
      q.gap();
    }
    for (let i = 0; i < 400; i++) q.rendered(50_000 + i * 100, false, true);
    for (let i = 0; i < 400; i++) q.rendered(100_000 + i * 100, true, false);
    expect(q.level).toBe("high");
    expect(q.measuring).toBe(true);
  });

  it("frameMs replaces every sample", () => {
    const { q } = setup({ frameMs: 30 });
    // Real intervals of 1 ms would keep high; the hold makes each one 30 ms.
    frames(q, 101, 1);
    expect(q.level).toBe("medium");
  });

  it("hold fixes the level and closes no window", () => {
    const { q, changes } = setup({ hold: "medium", frameMs: 500 });
    expect(q.level).toBe("medium");
    expect(q.measuring).toBe(false);
    frames(q, 500, 500);
    expect(q.level).toBe("medium");
    // The held level is in force from creation, so no change is heard afterwards.
    expect(changes).toEqual([]);
  });

  it("restart re-reads the hold, returns to high and opens a new window", () => {
    const { q, setHold } = setup({ frameMs: 45 });
    let t = 0;
    for (let i = 0; i < 3; i++) t = frames(q, 70, 45, t + 1000);
    expect(q.level).toBe("simple");
    setHold(null);
    q.restart();
    expect(q.level).toBe("high");
    expect(q.measuring).toBe(true);
    expect(q.hold).toBeNull();
    frames(q, 302, 10, t + 1000);
    expect(q.level).toBe("high");
  });

  it("a Context_Loss sets simple and measures nothing until restart", () => {
    const { q, applied } = setup();
    q.contextLost();
    expect(q.level).toBe("simple");
    expect(q.measuring).toBe(false);
    frames(q, 300, 100);
    expect(q.level).toBe("simple");
    expect(applied).toEqual([]);
    q.restart();
    expect(q.level).toBe("high");
    expect(q.measuring).toBe(true);
  });

  it("an unbound House_3D receives nothing", () => {
    const applied: ThreeQualityLevel[] = [];
    const q = createQualityController({ readHold: () => null });
    const unbind = q.bind({ applyQuality: (level) => applied.push(level) });
    unbind();
    frames(q, 102, 30);
    expect(q.level).toBe("medium");
    expect(applied).toEqual([]);
  });

  it("an unsubscribed listener hears nothing", () => {
    const q = createQualityController({ readHold: () => null });
    const heard: QualityLevel[] = [];
    const off = q.onChange((level) => heard.push(level));
    off();
    frames(q, 102, 30);
    expect(heard).toEqual([]);
  });

  it("reads the hold from sessionStorage by default and ignores a missing storage", () => {
    // Node has no sessionStorage: the default reader returns null and the controller starts at high.
    const q = createQualityController();
    expect(q.hold).toBeNull();
    expect(q.level).toBe("high");
  });
});
