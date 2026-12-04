import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../src/data/loaders/room-map.loader.ts";
import { DRAPE_SWAY, DRAPE_WALK_SWING, WING_FLAP, drapeSwayAt, wingFlapAt } from "../../src/sim/animation.ts";
import { FORMATIONS, MAX_MOVE_MS, MIN_SLOT_GAP, assignSlots, formationSlots, planMove, sampleMove } from "../../src/sim/night-choreography.ts";
import { LEVELS, NAV_GRID, levelOfRoom, roomAt, stageMarkOf, walkablePoint } from "../../src/sim/navigation.ts";
import type { NavPoint } from "../../src/sim/navigation.ts";

const room = fc.constantFrom(...STAGE_ROOM_IDS);
const formation = fc.constantFrom(...FORMATIONS);
const family = fc.integer({ min: 1, max: 8 });
const RUNS = { numRuns: 150 };

describe("Night_Choreography properties", () => {
  it("Property: slots are walkable, inside the room and apart, for every room, formation and size", () => {
    fc.assert(
      fc.property(room, formation, family, (r, f, n) => {
        const slots = formationSlots(NAV_GRID, r, f, n);
        expect(slots).toHaveLength(n);
        for (const s of slots) {
          expect(s.level).toBe(levelOfRoom(r));
          expect(walkablePoint(s.level, s.x, s.z)).toBe(true);
          expect(roomAt(s.level, s.x, s.z)).toBe(r);
          expect(Number.isFinite(s.heading)).toBe(true);
        }
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            const a = slots[i];
            const b = slots[j];
            expect(Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.z ?? 0) - (b?.z ?? 0))).toBeGreaterThanOrEqual(MIN_SLOT_GAP);
          }
        }
      }),
      RUNS,
    );
  });

  it("Property: every planned move lasts at most 2 seconds and samples only walkable points", () => {
    const start = fc.record({ room, dx: fc.double({ min: -0.4, max: 0.4, noNaN: true }), dz: fc.double({ min: -0.4, max: 0.4, noNaN: true }) });
    fc.assert(
      fc.property(start, room, formation, family, fc.integer({ min: 0, max: 700 }), (s, target, f, n, stagger) => {
        const mark = stageMarkOf(s.room);
        const from: NavPoint = walkablePoint(mark.level, mark.x + s.dx, mark.z + s.dz) ? { level: mark.level, x: mark.x + s.dx, z: mark.z + s.dz } : mark;
        const slots = formationSlots(NAV_GRID, target, f, n);
        const slot = slots[n - 1];
        if (!slot) throw new Error("no slot");
        const plan = planMove(NAV_GRID, from, slot, false, stagger);
        expect(plan.durationMs).toBeLessThanOrEqual(MAX_MOVE_MS + 1e-6);
        expect(plan.durationMs).toBeGreaterThanOrEqual(0);
        const end = sampleMove(plan, plan.durationMs);
        expect(end).toMatchObject({ level: slot.level, x: slot.x, z: slot.z, walking: false });
        for (let ms = 0; ms <= plan.durationMs + 100; ms += 50) {
          const p = sampleMove(plan, ms);
          if (ms < plan.delayMs) continue;
          expect(LEVELS).toContain(p.level);
          expect(walkablePoint(p.level, p.x, p.z), `${s.room}->${target} at ${ms} ms`).toBe(true);
        }
      }),
      RUNS,
    );
  });

  it("Property: reduced-motion plans have zero duration and put the member in its slot at once", () => {
    fc.assert(
      fc.property(room, room, formation, family, fc.integer({ min: 0, max: 5000 }), (a, b, f, n, ms) => {
        const slot = formationSlots(NAV_GRID, b, f, n)[0];
        if (!slot) throw new Error("no slot");
        const plan = planMove(NAV_GRID, stageMarkOf(a), slot, true, 400);
        expect(plan.durationMs).toBe(0);
        expect(sampleMove(plan, ms)).toMatchObject({ x: slot.x, z: slot.z, level: slot.level, walking: false });
      }),
      RUNS,
    );
  });

  it("Property: assigning slots uses every slot once when members and slots match", () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 20, noNaN: true }), { minLength: 1, maxLength: 8 }), (xs) => {
        const members = xs.map((x) => ({ x, z: 0 }));
        const slots = xs.map((x, i) => ({ x: x * 0.5 + i, z: 0 }));
        const result = assignSlots(members, slots);
        expect([...result].sort((p, q) => p - q)).toEqual(slots.map((_, i) => i));
      }),
      RUNS,
    );
  });

  it("Property: drape sway and wing flap are 0 under reduced motion and bounded otherwise", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1e6, noNaN: true }), fc.integer({ min: 0, max: 1e6 }), fc.double({ min: 0, max: 1, noNaN: true }), (t, seed, walk) => {
        expect(drapeSwayAt(t, seed, walk, true)).toEqual({ x: 0, z: 0 });
        expect(wingFlapAt(t, seed, true)).toBe(0);
        const d = drapeSwayAt(t, seed, walk, false);
        expect(Math.abs(d.x)).toBeLessThanOrEqual(DRAPE_SWAY + DRAPE_WALK_SWING + 1e-9);
        expect(Math.abs(d.z)).toBeLessThanOrEqual(DRAPE_SWAY + 1e-9);
        const w = wingFlapAt(t, seed, false);
        expect(w).toBeGreaterThanOrEqual(0);
        expect(w).toBeLessThanOrEqual(WING_FLAP + 1e-9);
      }),
      RUNS,
    );
  });
});
