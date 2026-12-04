import { describe, expect, it } from "vitest";
import {
  COMPANION_SPEED,
  GREET_COOLDOWN_MS,
  GREET_MS,
  GREET_RADIUS,
  WANDER_MAX_MS,
  WANDER_MIN_MS,
  createCompanion,
  greetPose,
  pickWanderTarget,
  sameOrNeighbour,
  shouldGreet,
  stepCompanion,
  wanderDelayMs,
} from "../../../src/sim/companions.ts";
import type { Companion } from "../../../src/sim/companions.ts";
import { NAV_GRID, nearestWalkable, segmentWalkable, stageMarkOf } from "../../../src/sim/navigation.ts";
import type { NavPoint } from "../../../src/sim/navigation.ts";

const start: NavPoint = nearestWalkable(NAV_GRID, stageMarkOf("livingRoom"), 2) as NavPoint;

/** Run a Companion for `ms` of 16 ms frames, with the Player far away. */
function run(c: Companion, fromMs: number, ms: number, player: NavPoint | null = null): { c: Companion; trail: Companion[] } {
  const trail: Companion[] = [];
  let s = c;
  for (let t = fromMs; t < fromMs + ms; t += 16) {
    s = stepCompanion(s, 16, t, player);
    trail.push(s);
  }
  return { c: s, trail };
}

describe("companions", () => {
  it("waits 4 to 8 s between walks", () => {
    expect(wanderDelayMs(0)).toBe(WANDER_MIN_MS);
    expect(wanderDelayMs(1)).toBe(WANDER_MAX_MS);
    for (let seed = 1; seed < 40; seed++) {
      const c = createCompanion(start, seed, 1000);
      expect(c.nextWanderMs - 1000).toBeGreaterThanOrEqual(WANDER_MIN_MS);
      expect(c.nextWanderMs - 1000).toBeLessThanOrEqual(WANDER_MAX_MS);
    }
  });

  it("is deterministic for a seed", () => {
    const a = run(createCompanion(start, 7, 0), 0, 20000).c;
    const b = run(createCompanion(start, 7, 0), 0, 20000).c;
    expect(a).toEqual(b);
  });

  it("picks targets in its room or a neighbouring room, reachable without crossing a wall", () => {
    for (let seed = 1; seed < 30; seed++) {
      const pick = pickWanderTarget(NAV_GRID, start, seed);
      if (pick.target === null) continue;
      let p: NavPoint = start;
      for (const q of pick.path) {
        expect(segmentWalkable(start.level, p, q)).toBe(true);
        p = { ...q, level: start.level };
      }
      expect(Math.hypot(pick.target.x - start.x, pick.target.z - start.z)).toBeGreaterThanOrEqual(1);
    }
    expect(sameOrNeighbour("kitchen", "kitchen")).toBe(true);
    expect(sameOrNeighbour("kitchen", "bedroom")).toBe(false);
  });

  it("walks at a calm pace and stays on walkable floor", () => {
    let c = createCompanion(start, 3, 0);
    let moved = false;
    for (let t = 0; t < 60000; t += 16) {
      const n = stepCompanion(c, 16, t, null);
      expect(Math.hypot(n.x - c.x, n.z - c.z)).toBeLessThanOrEqual(COMPANION_SPEED * 0.016 + 1e-9);
      if (n.x !== c.x || n.z !== c.z) {
        moved = true;
        expect(segmentWalkable(n.level, c, n)).toBe(true);
      }
      c = n;
    }
    expect(moved).toBe(true);
  });

  it("greets a close Player once, then waits 10 s", () => {
    const player: NavPoint = { ...start, x: start.x + GREET_RADIUS - 0.1 };
    const idle = createCompanion(start, 5, 0);
    expect(shouldGreet(idle, player, 1000)).toBe(false); // the first greeting waits a moment
    expect(shouldGreet(idle, player, 2500)).toBe(true);
    expect(shouldGreet(idle, { ...player, x: start.x + GREET_RADIUS + 0.5 }, 2500)).toBe(false);
    expect(shouldGreet(idle, { ...player, level: "upper" }, 2500)).toBe(false);
    let c = stepCompanion(idle, 16, 2500, player);
    expect(c.phase).toBe("greet");
    expect(Math.abs(c.x - start.x)).toBeLessThan(1e-9);
    c = stepCompanion(c, 16, 2500 + GREET_MS + 1, player);
    expect(c.phase).toBe("idle");
    expect(shouldGreet(c, player, 2500 + GREET_COOLDOWN_MS - 1)).toBe(false);
    expect(shouldGreet(c, player, 2500 + GREET_COOLDOWN_MS)).toBe(true);
  });

  it("turns to face the Player while greeting", () => {
    const player: NavPoint = { ...start, x: start.x + 1 };
    let c = createCompanion(start, 5, 0);
    for (let t = 2500; t < 2500 + 600; t += 16) c = stepCompanion(c, 16, t, player);
    expect(c.heading).toBeCloseTo(Math.PI / 2, 1);
  });

  it("hops for about a second", () => {
    expect(greetPose(-1)).toBeNull();
    expect(greetPose(GREET_MS)).toBeNull();
    for (let t = 0; t < GREET_MS; t += 20) {
      const p = greetPose(t);
      expect(p?.lift).toBeGreaterThanOrEqual(0);
      expect(p?.lift).toBeLessThan(0.3);
    }
  });
});
