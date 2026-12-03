// House_3D weather: hurricane rain as one InstancedMesh whose drawn count stays within the
// Particle_Budget (Requirements 44.10, 47.5), and the Lightning_Flash driven by the pure lightning
// scheduler of src/sim/weather.ts (Requirements 13.6, 13.7, 44.11, 44.12). Nothing flashes and no
// rain is drawn under reduced motion.
import { CapsuleGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, Euler } from "three";
import { createLightning, lightningTick, LIGHTNING_FLASH_MS, PARTICLE_BUDGET } from "../../sim/weather.ts";
import type { LightningState } from "../../sim/weather.ts";
import type { Vec3 } from "../../sim/house-layout.ts";
import { GROUND_Y, LIGHTNING_PROOF_DELAY_MS, RAIN_DROP_LENGTH, RAIN_DROP_RADIUS, RAIN_SPEED, RAIN_TILT, RAIN_VOLUME } from "./constants.ts";
import { rainDropHeight, rainDropSeed } from "./kit-math.ts";
import type { MaterialCache } from "./materials.ts";

const RAIN_SEED = 0x7a1d;

export interface Rain {
  readonly mesh: InstancedMesh;
  /** Drops drawn now (0 while stopped or under reduced motion). */
  readonly count: number;
  /** Show `count` drops (clamped to the Particle_Budget of the viewport width), or 0 to hide. */
  setCount(count: number, viewportWidth: number): void;
  /** Place every drop for this time, in a volume in front of the focused room. */
  update(timeMs: number, center: Vec3): void;
  dispose(): void;
}

export function createRain(materials: MaterialCache): Rain {
  const maxDrops = PARTICLE_BUDGET(Number.POSITIVE_INFINITY);
  const geometry = new CapsuleGeometry(RAIN_DROP_RADIUS, RAIN_DROP_LENGTH, 1, 4);
  const mesh = new InstancedMesh(geometry, materials.get("rain", "scene-rain"), maxDrops);
  mesh.name = "weather:rain";
  mesh.count = 0;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const tilt = new Quaternion().setFromEuler(new Euler(0, 0, RAIN_TILT));
  const scale = new Vector3(1, 1, 1);
  const pos = new Vector3();
  const m = new Matrix4();
  let count = 0;
  const seeds = Array.from({ length: maxDrops }, (_, i) => rainDropSeed(i, RAIN_SEED));
  return {
    mesh,
    get count() {
      return count;
    },
    setCount(n, width) {
      count = Math.max(0, Math.min(Math.floor(n), PARTICLE_BUDGET(width), maxDrops));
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
  return {
    get active() {
      return state !== null;
    },
    get flashes() {
      return flashes;
    },
    trigger(now, reduced) {
      flashes = 0;
      lastFlashAt = -Infinity;
      if (reduced) {
        state = null;
        return;
      }
      runs++;
      state = createLightning({ seed: (seed + runs * 7919) >>> 0, now, firstDelayMs: LIGHTNING_PROOF_DELAY_MS, maxEvents: 1 });
    },
    tick(now, reduced) {
      if (state === null) return 0;
      const t = lightningTick(state, now, reduced);
      state = t.state;
      flashes += t.flashes.length;
      for (const f of t.flashes) lastFlashAt = Math.max(lastFlashAt, f.at);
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
