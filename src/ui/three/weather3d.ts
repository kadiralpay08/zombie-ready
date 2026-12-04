// House_3D weather: hurricane rain as one InstancedMesh whose drawn count stays within the
// Particle_Budget_3D (Requirements 11.11, 44.10, 47.5), and the Lightning_Flash driven by the pure lightning
// scheduler of src/sim/lightning.ts (Requirements 13.6, 13.7, 13.14, 44.11, 44.12). Nothing flashes and no
// rain is drawn under reduced motion.
import { InstancedMesh, Matrix4, PlaneGeometry, Quaternion, Vector3, Euler } from "three";
import { createLightning, lightningTick, LIGHTNING_FLASH_MS, LIGHTNING_MIN_GAP_MS } from "../../sim/lightning.ts";
import type { LightningState } from "../../sim/lightning.ts";
import { particleBudget } from "../../sim/weather.ts";
import type { BudgetQuality } from "../../sim/weather.ts";
import type { Vec3 } from "../../sim/house-layout.ts";
import { GROUND_Y, LIGHTNING_PROOF_DELAY_MS, RAIN_DROP_LENGTH, RAIN_DROP_RADIUS, RAIN_SPEED, RAIN_TILT, RAIN_VOLUME } from "./constants.ts";
import { rainDropHeight, rainDropSeed } from "./kit-math.ts";
import type { MaterialCache } from "./materials.ts";

const RAIN_SEED = 0x7a1d;

/** Share of the Particle_Budget_3D that the hurricane rain asks for (480 of 600 drops at 1280 px). */
export const RAIN_BUDGET_SHARE = 0.8;
/** Width factor of each drop against RAIN_DROP_RADIUS, for the denser 3D rain. */
export const RAIN_DROP_THIN = 0.65;

/** Drops the rain asks for at a viewport width and Quality_Level: most of the 3D budget, never more. */
export function rainDropCount(viewportWidth: number, quality: BudgetQuality = "high"): number {
  return Math.floor(particleBudget("3d", viewportWidth, quality) * RAIN_BUDGET_SHARE);
}

export interface Rain {
  readonly mesh: InstancedMesh;
  /** Drops drawn now (0 while stopped or under reduced motion). */
  readonly count: number;
  /** Show `count` drops (clamped to the Particle_Budget_3D of the width and Quality_Level), or 0 to hide. */
  setCount(count: number, viewportWidth: number, quality?: BudgetQuality): void;
  /** Place every drop for this time, in a volume in front of the focused room. */
  update(timeMs: number, center: Vec3): void;
  dispose(): void;
}

export function createRain(materials: MaterialCache): Rain {
  const maxDrops = particleBudget("3d", Number.POSITIVE_INFINITY);
  // One quad per drop (2 triangles), so 600 drops cost 1,200 triangles of the scene budget (Requirement 47.2).
  const geometry = new PlaneGeometry(RAIN_DROP_RADIUS * 2, RAIN_DROP_LENGTH + RAIN_DROP_RADIUS * 2);
  const mesh = new InstancedMesh(geometry, materials.get("rain", "scene-rain"), maxDrops);
  mesh.name = "weather:rain";
  mesh.count = 0;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const tilt = new Quaternion().setFromEuler(new Euler(0, 0, RAIN_TILT));
  // With eight times the drops of the Simple budget, each drop is drawn thinner, so the storm
  // reads as dense rain and the drops nearest the camera do not look like bars over the room.
  const scale = new Vector3(RAIN_DROP_THIN, 1, RAIN_DROP_THIN);
  const pos = new Vector3();
  const m = new Matrix4();
  let count = 0;
  const seeds = Array.from({ length: maxDrops }, (_, i) => rainDropSeed(i, RAIN_SEED));
  return {
    mesh,
    get count() {
      return count;
    },
    setCount(n, width, quality = "high") {
      count = Math.max(0, Math.min(Math.floor(n) || 0, particleBudget("3d", width, quality), maxDrops));
      mesh.count = count;
      mesh.visible = count > 0;
    },
    update(timeMs, center) {
      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        if (!s) continue;
        const y = GROUND_Y + rainDropHeight(s.phase, timeMs, RAIN_SPEED, RAIN_VOLUME.height);
        const drift = (y - GROUND_Y) * Math.tan(RAIN_TILT);
        pos.set(center.x + (s.u - 0.5) * RAIN_VOLUME.width + drift, y, RAIN_VOLUME.nearZ + s.w * (RAIN_VOLUME.farZ - RAIN_VOLUME.nearZ));
        m.compose(pos, tilt, scale);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      mesh.dispose();
    },
  };
}

/** One Lightning_Flash event for "Rain and lightning", counted for the proof's mirror. */
export interface LightningFlash {
  /** Start one event of 1 or 2 flashes; does nothing under reduced motion. */
  trigger(now: number, reduced: boolean): void;
  /** Advance to `now`; returns 1 while a flash is lit, else 0. */
  tick(now: number, reduced: boolean): 0 | 1;
  /** True from trigger until the event's last flash has ended. */
  readonly active: boolean;
  /** Flashes shown since the last trigger. */
  readonly flashes: number;
  stop(): void;
}

export function createLightningFlash(seed: number): LightningFlash {
  let state: LightningState | null = null;
  let flashes = 0;
  let lastFlashAt = -Infinity;
  let runs = 0;
  let lastEventAt = -Infinity;
  return {
    get active() {
      return state !== null;
    },
    get flashes() {
      return flashes;
    },
    trigger(now, reduced) {
      if (reduced) {
        flashes = 0;
        lastFlashAt = -Infinity;
        state = null;
        return;
      }
      // A trigger while an event is still running keeps that event.
      if (state !== null) return;
      flashes = 0;
      lastFlashAt = -Infinity;
      // Each trigger is the next event of the same seeded storm, so its flash count is
      // lightningFlashCount(seed, index) (Requirement 13.14), and it waits until 8 s after the
      // previous event started, so even quick clicks give at most one event in any 8 s (13.6).
      const firstDelayMs = Math.max(LIGHTNING_PROOF_DELAY_MS, lastEventAt + LIGHTNING_MIN_GAP_MS - now);
      state = createLightning({ seed, now, firstDelayMs, maxEvents: 1, firstEventIndex: runs });
      runs++;
    },
    tick(now, reduced) {
      if (state === null) return 0;
      const t = lightningTick(state, now, reduced);
      state = t.state;
      flashes += t.flashes.length;
      for (const f of t.flashes) lastFlashAt = Math.max(lastFlashAt, f.at);
      if (state.lastEventAt !== null) lastEventAt = state.lastEventAt;
      if (reduced || (state.events >= 1 && state.pending.length === 0 && now >= lastFlashAt + LIGHTNING_FLASH_MS && t.level === 0)) {
        state = null;
        return 0;
      }
      return t.level;
    },
    stop() {
      state = null;
    },
  };
}
