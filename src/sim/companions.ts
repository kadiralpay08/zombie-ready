// Companions (last round, walking feel): the other Family_Avatars and pets of the household live in
// the house on their own while the Player walks. Each one idles for 4 to 8 s, picks a walkable point
// in its own room or a neighbouring room, walks there calmly through the nav graph (never through a
// wall), and idles again. When the Player comes close it turns to the Player and does a short happy
// hop, at most once every 10 s. Pure and deterministic: a seed picks every choice; no DOM, no clock.
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
import { ROOM_BOXES } from "./house-layout.ts";
import { NAV_GRID, findPath, nearestWalkable, roomAt } from "./navigation.ts";
import type { FloorPoint, Level, NavGrid, NavPoint } from "./navigation.ts";
import { xorshift32 } from "./seed.ts";

/** Calm pace of a Companion, units per second (the Player walks at 2.6). */
export const COMPANION_SPEED = 1.1;
/** A Companion idles this long (ms) between walks: 4 s to 8 s. */
export const WANDER_MIN_MS = 4000;
export const WANDER_MAX_MS = 8000;
/** The Player this close starts the happy hop. */
export const GREET_RADIUS = 1.2;
/** The hop lasts about a second; a Companion greets again only after this long since the last start. */
export const GREET_MS = 1000;
export const GREET_COOLDOWN_MS = 10000;
/** How far from itself a Companion looks for its next point, world units. */
export const WANDER_RANGE = 6;
/** The first greeting waits a moment so the household does not hop the instant the walk starts. */
export const GREET_FIRST_DELAY_MS = 2000;
/** A frame longer than this counts as this long. */
export const COMPANION_MAX_STEP_MS = 50;
/** How fast the walk blend rises (seconds to full), and how fast the heading turns (radians per second). */
const SPEED_RISE_MS = 250;
const TURN_RATE = 7;

export type CompanionPhase = "idle" | "walk" | "greet";

export interface Companion {
  readonly level: Level;
  readonly x: number;
  readonly z: number;
  /** Radians around y; 0 faces the viewer (+z), PI/2 faces +x (the same as the Walker). */
  readonly heading: number;
  /** 0 standing to 1 walking, for the walk blend. */
  readonly speed: number;
  /** Total distance walked, for the walk phase. Never decreases. */
  readonly distance: number;
  readonly phase: CompanionPhase;
  readonly path: readonly FloorPoint[];
  /** The clock time (ms) at which an idle Companion picks its next point. */
  readonly nextWanderMs: number;
  readonly greetStartMs: number;
  /** A greeting may start at or after this clock time. */
  readonly nextGreetMs: number;
  readonly rng: number;
}

/** The next random number in [0, 1) and the next generator state. */
export function nextRandom(state: number): { readonly value: number; readonly state: number } {
  const s = xorshift32(state);
  return { value: s / 4294967296, state: s };
}

/** An idle time of 4 to 8 s from a unit random number. */
export function wanderDelayMs(unit: number): number {
  return WANDER_MIN_MS + Math.min(1, Math.max(0, unit)) * (WANDER_MAX_MS - WANDER_MIN_MS);
}

export function createCompanion(at: NavPoint, seed: number, nowMs: number): Companion {
  const a = nextRandom(seed >>> 0 || 1);
  return {
    level: at.level,
    x: at.x,
    z: at.z,
    heading: 0,
    speed: 0,
    distance: 0,
    phase: "idle",
    path: [],
    nextWanderMs: nowMs + wanderDelayMs(a.value),
    greetStartMs: -Infinity,
    nextGreetMs: nowMs + GREET_FIRST_DELAY_MS,
    rng: a.state,
  };
}

/** True when two rooms are the same or touch side by side on one floor (a doorway can join them). */
export function sameOrNeighbour(a: StageRoomId, b: StageRoomId): boolean {
  if (a === b) return true;
  const p = ROOM_BOXES[a];
  const q = ROOM_BOXES[b];
  if (p.min.y !== q.min.y) return false;
  return Math.abs(p.max.x - q.min.x) < 1e-6 || Math.abs(q.max.x - p.min.x) < 1e-6;
}

/**
 * The next point a Companion walks to: a reachable walkable point at least 1 unit away, in its own room
 * or a neighbouring room on the same floor. Null when six tries found none. Returns the new generator state.
 */
export function pickWanderTarget(grid: NavGrid, from: NavPoint, state: number): { readonly target: NavPoint | null; readonly path: readonly FloorPoint[]; readonly state: number } {
  const here = roomAt(from.level, from.x, from.z);
  let s = state;
  for (let i = 0; i < 6; i++) {
    const a = nextRandom(s);
    const b = nextRandom(a.state);
    const c = nextRandom(b.state);
    s = c.state;
    const angle = a.value * Math.PI * 2;
    const dist = 1 + b.value * (WANDER_RANGE - 1);
    const spot = nearestWalkable(grid, { level: from.level, x: from.x + Math.cos(angle) * dist, z: from.z + Math.sin(angle) * dist }, 1);
    if (spot === null || Math.hypot(spot.x - from.x, spot.z - from.z) < 1) continue;
    const there = roomAt(spot.level, spot.x, spot.z);
    if (here !== null && there !== null && !sameOrNeighbour(here, there)) continue;
    const path = findPath(grid, from, spot);
    if (path === null || path.length < 2) continue;
    return { target: spot, path: path.slice(1).map((p) => ({ x: p.x, z: p.z })), state: s };
  }
  return { target: null, path: [], state: s };
}

/** Whether the Player is near enough, on the same floor, for a greeting now. */
export function shouldGreet(c: Companion, player: NavPoint | null, nowMs: number): boolean {
  if (player === null || c.phase === "greet" || nowMs < c.nextGreetMs || player.level !== c.level) return false;
  return Math.hypot(player.x - c.x, player.z - c.z) <= GREET_RADIUS;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const headingTo = (dx: number, dz: number): number => Math.atan2(dx, dz);
function turn(from: number, to: number, dtMs: number): number {
  const d = wrap(to - from);
  const k = 1 - Math.exp((-TURN_RATE * dtMs) / 1000);
  return wrap(from + d * k);
}

/** One frame of a Companion. `player` is the Player's place, or null when there is none. */
export function stepCompanion(c: Companion, dtMs: number, nowMs: number, player: NavPoint | null, grid: NavGrid = NAV_GRID): Companion {
  const dt = Math.min(Math.max(dtMs, 0), COMPANION_MAX_STEP_MS);
  let s = c;
  if (shouldGreet(s, player, nowMs) && player !== null) {
    s = { ...s, phase: "greet", path: [], greetStartMs: nowMs, nextGreetMs: nowMs + GREET_COOLDOWN_MS, heading: s.heading };
  }
  const calm = Math.max(0, s.speed - dt / SPEED_RISE_MS);
  if (s.phase === "greet") {
    if (nowMs - s.greetStartMs >= GREET_MS) {
      const a = nextRandom(s.rng);
      return { ...s, phase: "idle", speed: 0, nextWanderMs: nowMs + wanderDelayMs(a.value), rng: a.state };
    }
    const face = player ? turn(s.heading, headingTo(player.x - s.x, player.z - s.z), dt) : s.heading;
    return { ...s, speed: calm, heading: face };
  }
  if (s.phase === "idle") {
    if (nowMs < s.nextWanderMs) return s.speed === calm ? s : { ...s, speed: calm };
    const pick = pickWanderTarget(grid, s, s.rng);
    const a = nextRandom(pick.state);
    if (pick.target === null) return { ...s, speed: calm, nextWanderMs: nowMs + wanderDelayMs(a.value), rng: a.state };
    return { ...s, phase: "walk", path: pick.path, rng: a.state };
  }
  // Walking along the path.
  const next = s.path[0];
  if (next === undefined) {
    const a = nextRandom(s.rng);
    return { ...s, phase: "idle", speed: calm, nextWanderMs: nowMs + wanderDelayMs(a.value), rng: a.state };
  }
  const speed = Math.min(1, s.speed + dt / SPEED_RISE_MS);
  const dx = next.x - s.x;
  const dz = next.z - s.z;
  const gap = Math.hypot(dx, dz);
  const step = COMPANION_SPEED * speed * (dt / 1000);
  const heading = gap > 1e-6 ? turn(s.heading, headingTo(dx, dz), dt) : s.heading;
  if (gap <= step) return { ...s, x: next.x, z: next.z, heading, speed, distance: s.distance + gap, path: s.path.slice(1) };
  return { ...s, x: s.x + (dx / gap) * step, z: s.z + (dz / gap) * step, heading, speed, distance: s.distance + step };
}

/** The happy hop of a greeting at `elapsedMs` since it began: a lift in world units and a wiggle in radians, or null once it is over. */
export function greetPose(elapsedMs: number): { readonly lift: number; readonly wiggle: number } | null {
  if (elapsedMs < 0 || elapsedMs >= GREET_MS) return null;
  const t = elapsedMs / GREET_MS;
  const fade = 1 - t * 0.5;
  return { lift: 0.16 * Math.abs(Math.sin(t * Math.PI * 3)) * fade, wiggle: 0.3 * Math.sin(t * Math.PI * 6) * (1 - t) };
}
