import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../src/data/loaders/room-map.loader.ts";
import {
  LEVELS,
  NAV_GRID,
  cellCenter,
  cellOf,
  cellWalkable,
  createWalker,
  findPath,
  levelOfRoom,
  nearestWalkable,
  portalArrival,
  portalAt,
  segmentWalkable,
  stageMarkOf,
  stepOnce,
  stepWalker,
  walkablePoint,
} from "../../src/sim/navigation.ts";
import type { Level, NavPoint } from "../../src/sim/navigation.ts";

/** Every walkable cell center, per Level. */
const CELLS: Record<Level, NavPoint[]> = { basement: [], main: [], upper: [] };
for (const level of LEVELS) {
  const g = NAV_GRID.levels[level];
  for (let row = 0; row < g.rows; row++) for (let col = 0; col < g.cols; col++) if (cellWalkable(g, { col, row })) CELLS[level].push({ level, ...cellCenter(g, { col, row }) });
}
const key = (p: NavPoint): string => {
  const c = cellOf(NAV_GRID.levels[p.level], p.x, p.z);
  return `${p.level}:${c?.col}:${c?.row}`;
};

/** Cells reachable from `start`: 4-neighbour steps with a walkable segment, plus Portal jumps when `portals`. */
function reachable(start: NavPoint, portals: boolean): Set<string> {
  const seen = new Set<string>([key(start)]);
  const queue: NavPoint[] = [start];
  while (queue.length > 0) {
    const p = queue.shift() as NavPoint;
    const g = NAV_GRID.levels[p.level];
    const c = cellOf(g, p.x, p.z);
    if (c === null) continue;
    const next: NavPoint[] = [];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const n = { col: c.col + dc, row: c.row + dr };
      if (!cellWalkable(g, n)) continue;
      const q = { level: p.level, ...cellCenter(g, n) };
      if (segmentWalkable(p.level, p, q)) next.push(q);
    }
    const portal = portals ? portalAt(p) : null;
    if (portal) {
      const arrive = portalArrival(portal.portal, portal.end);
      const snapped = nearestWalkable(NAV_GRID, { ...arrive, ...cellCenter(NAV_GRID.levels[arrive.level], cellOf(NAV_GRID.levels[arrive.level], arrive.x, arrive.z) ?? { col: 0, row: 0 }) }, 0.5);
      if (snapped) next.push(snapped);
    }
    for (const q of next) {
      const k = key(q);
      if (!seen.has(k)) {
        seen.add(k);
        queue.push(q);
      }
    }
  }
  return seen;
}

const markCell = (room: (typeof STAGE_ROOM_IDS)[number]): NavPoint => {
  const mark = stageMarkOf(room);
  const g = NAV_GRID.levels[mark.level];
  const p = nearestWalkable(NAV_GRID, { ...mark, ...cellCenter(g, cellOf(g, mark.x, mark.z) ?? { col: 0, row: 0 }) }, 1);
  if (p === null) throw new Error(`no walkable cell near the stage mark of ${room}`);
  return p;
};

describe("navigation properties (third-person)", () => {
  // Feature: third-person, Property 1: The Nav_Grid joins every room
  // **Validates: Requirements 7.4**
  it("Property 1: every Stage_Room can be reached from every other one", () => {
    const fromEach = new Map(STAGE_ROOM_IDS.map((r) => [r, reachable(markCell(r), true)]));
    fc.assert(
      fc.property(fc.constantFrom(...STAGE_ROOM_IDS), fc.constantFrom(...STAGE_ROOM_IDS), (a, b) => {
        expect(fromEach.get(a)?.has(key(markCell(b))), `${a} -> ${b}`).toBe(true);
      }),
      { numRuns: 100 },
    );
    expect(levelOfRoom("yard")).toBe("main");
  });

  // Feature: third-person, Property 2: Paths are walkable and continuous
  // **Validates: Requirements 7.5**
  it("Property 2: paths start and end at the points, cross only walkable ground, and exist when the cells are joined", () => {
    const components = new Map<string, Set<string>>();
    const component = (p: NavPoint): Set<string> => {
      for (const set of components.values()) if (set.has(key(p))) return set;
      const set = reachable(p, false);
      components.set(key(p), set);
      return set;
    };
    const level = fc.constantFrom(...LEVELS);
    const pair = level.chain((l) => fc.tuple(fc.constantFrom(...CELLS[l]), fc.constantFrom(...CELLS[l])));
    fc.assert(
      fc.property(pair, ([a, b]) => {
        const path = findPath(NAV_GRID, a, b);
        if (component(a).has(key(b))) expect(path, `${key(a)} -> ${key(b)}`).not.toBeNull();
        if (path === null) return;
        expect(path[0]).toEqual(a);
        expect(path[path.length - 1]).toEqual(b);
        for (let i = 1; i < path.length; i++) expect(segmentWalkable(a.level, path[i - 1] as NavPoint, path[i] as NavPoint)).toBe(true);
      }),
      { numRuns: 150 },
    );
  });

  // Feature: third-person, Property 3: The Walker never leaves the walkable area
  // **Validates: Requirements 7.6**
  it("Property 3: no input sequence moves the Walker off the walkable area, and the distance never shrinks", () => {
    const axis = fc.constantFrom(-1 as const, 0 as const, 1 as const);
    const input = fc.record({ dx: axis, dz: axis, dt: fc.double({ min: 0, max: 200, noNaN: true }), reduced: fc.boolean() });
    const start = fc.constantFrom(...LEVELS).chain((l) => fc.constantFrom(...CELLS[l]));
    fc.assert(
      fc.property(start, fc.array(input, { maxLength: 200 }), (p, inputs) => {
        let w = createWalker(p);
        for (const i of inputs) {
          const next = i.reduced ? stepOnce(w, i) : stepWalker(w, i, i.dt);
          expect(walkablePoint(next.level, next.x, next.z)).toBe(true);
          expect(next.distance).toBeGreaterThanOrEqual(w.distance);
          w = next;
        }
      }),
      { numRuns: 100 },
    );
  });
});
