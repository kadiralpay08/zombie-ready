// The Follow_Camera of Walk_Mode (third-person Requirement 9): it looks at a point above the Player
// from the front and above at a fixed friendly dollhouse angle, and moves there with exponential
// damping. A Level change snaps it. Under reduced motion it uses the Showtime per-room target and
// cuts at once when the room changes (Showtime Requirement 45.4).
import { Vector3 } from "three";
import type { PerspectiveCamera } from "three";
import type { StageRoomId } from "../../../data/loaders/room-map.loader.ts";
import { damp } from "../../../sim/animation.ts";
import { cameraTargetFor, viewDirection } from "../../../sim/camera.ts";
import type { Vec3 } from "../../../sim/house-layout.ts";
import { ZONE_EASE_MS } from "../../../sim/walk-camera.ts";
import type { CameraTarget } from "../../../sim/camera.ts";
import { FOLLOW_DAMPING, FOLLOW_DISTANCE, FOLLOW_LOOK_HEIGHT, FOLLOW_NARROW_MAX, FOLLOW_PITCH_DEG, FOLLOW_WIDE_ASPECT, FOLLOW_YAW_DEG, SETTLE_EPSILON } from "./constants.ts";

/** Pull the camera back on narrow panels (pure). */
/** Damping rate of a zone change: 99.8 % of the way in 600 ms. */
const ZONE_DAMPING = 10;

export function followDistance(aspect: number): number {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  return FOLLOW_DISTANCE * Math.min(FOLLOW_NARROW_MAX, Math.max(1, FOLLOW_WIDE_ASPECT / a));
}

/** Where the camera wants to be for a Player at `p` (pure). */
export function followGoal(p: Vec3, aspect: number): { readonly target: Vec3; readonly position: Vec3 } {
  const target = { x: p.x, y: p.y + FOLLOW_LOOK_HEIGHT, z: p.z };
  const dir = viewDirection(FOLLOW_YAW_DEG, FOLLOW_PITCH_DEG);
  const d = followDistance(aspect);
  return { target, position: { x: target.x + dir.x * d, y: target.y + dir.y * d, z: target.z + dir.z * d } };
}

export class FollowCamera {
  private readonly camera: PerspectiveCamera;
  private readonly target = new Vector3();
  private readonly position = new Vector3();
  private room: StageRoomId | null = null;
  private settled = false;

  constructor(camera: PerspectiveCamera) {
    this.camera = camera;
  }

  /** True while the camera still glides toward its goal. */
  get moving(): boolean {
    return !this.settled;
  }

  /** Jump to the goal at once (start, Level change). */
  snap(p: Vec3): void {
    const g = followGoal(p, this.camera.aspect);
    this.target.set(g.target.x, g.target.y, g.target.z);
    this.position.set(g.position.x, g.position.y, g.position.z);
    this.settled = true;
    this.apply();
  }

  /** Reduced motion: the Showtime room framing, cut at once when the room changes. */
  cutToRoom(room: StageRoomId, force = false): void {
    if (!force && room === this.room) return;
    this.room = room;
    const t = cameraTargetFor(room, this.camera.aspect);
    this.target.set(t.target.x, t.target.y, t.target.z);
    this.position.set(t.position.x, t.position.y, t.position.z);
    this.settled = true;
    this.apply();
  }

  /** Full motion: move toward the goal for a Player at `p`. */
  follow(p: Vec3, dtMs: number): void {
    this.room = null;
    const g = followGoal(p, this.camera.aspect);
    const step = (v: Vector3, goal: Vec3): number => {
      v.set(damp(v.x, goal.x, FOLLOW_DAMPING, dtMs), damp(v.y, goal.y, FOLLOW_DAMPING, dtMs), damp(v.z, goal.z, FOLLOW_DAMPING, dtMs));
      return Math.hypot(v.x - goal.x, v.y - goal.y, v.z - goal.z);
    };
    const gap = Math.max(step(this.target, g.target), step(this.position, g.position));
    if (gap < SETTLE_EPSILON) {
      this.target.set(g.target.x, g.target.y, g.target.z);
      this.position.set(g.position.x, g.position.y, g.position.z);
      this.settled = true;
    } else this.settled = false;
    this.apply();
  }

  private goalKey = "";
  private easeStart = 0;

  /**
   * Camera_Zone framing (round 3 Requirement 24.2): ease to raming, arriving within ZONE_EASE_MS of
   * the moment the framing changed; instant cuts at once (reduced motion, a Level change).
   */
  toFraming(framing: CameraTarget, dtMs: number, nowMs: number, instant: boolean): void {
    this.room = null;
    const key = [framing.target.x, framing.target.y, framing.target.z, framing.position.x, framing.position.y, framing.position.z].map((n) => n.toFixed(3)).join(",");
    if (key !== this.goalKey) {
      this.goalKey = key;
      this.easeStart = nowMs;
      this.settled = false;
    }
    if (instant || this.settled) {
      this.target.set(framing.target.x, framing.target.y, framing.target.z);
      this.position.set(framing.position.x, framing.position.y, framing.position.z);
      this.settled = true;
      this.apply();
      return;
    }
    const rate = ZONE_DAMPING;
    const gap = Math.max(
      this.step(this.target, framing.target, rate, dtMs),
      this.step(this.position, framing.position, rate, dtMs),
    );
    if (gap < SETTLE_EPSILON || nowMs - this.easeStart >= ZONE_EASE_MS) {
      this.target.set(framing.target.x, framing.target.y, framing.target.z);
      this.position.set(framing.position.x, framing.position.y, framing.position.z);
      this.settled = true;
    }
    this.apply();
  }

  private step(v: Vector3, goal: Vec3, rate: number, dtMs: number): number {
    v.set(damp(v.x, goal.x, rate, dtMs), damp(v.y, goal.y, rate, dtMs), damp(v.z, goal.z, rate, dtMs));
    return Math.hypot(v.x - goal.x, v.y - goal.y, v.z - goal.z);
  }

  private apply(): void {
    this.camera.position.copy(this.position);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }
}
