// Camera_Rig for House_3D (Requirement 45): the perspective camera at the base three-quarter angle,
// the Camera_Pan tween between room targets (45.1 to 45.4), the optional View_Drag with its spring
// back (45.5 to 45.9, 45.11) and the Screen_Shake offset (45.12). The targets come from the pure
// cameraTargetFor and the drag limits from the pure clampDrag; the pan lasts CAMERA_PAN_MS (600 ms or
// less) on an ease-in-out curve and cuts at once under reduced motion.
import { PerspectiveCamera, Vector3 } from "three";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { cameraTargetFor, clampDrag } from "../../sim/camera.ts";
import type { CameraTarget, Drag } from "../../sim/camera.ts";
import { CAMERA_FAR, CAMERA_FOV_DEG, CAMERA_NEAR, CAMERA_PAN_MS, VIEW_DRAG_SPRING_MS } from "./constants.ts";
import { easeInOut, lerpVec, tweenProgress } from "./kit-math.ts";

export interface CameraRig {
  readonly camera: PerspectiveCamera;
  readonly room: StageRoomId;
  /** The room the camera is leaving while a pan runs, else the current room. */
  readonly fromRoom: StageRoomId;
  readonly moving: boolean;
  /** Eased pan progress, 1 when still. */
  readonly progress: number;
  /** The View_Drag offset now, in degrees from the base angle (zero when still). */
  readonly drag: Drag;
  /** True while a View_Drag is held or springing back. */
  readonly dragging: boolean;
  /** Start a pan to the room (or cut to it when `animate` is false). A focus change ends a View_Drag. */
  focus(room: StageRoomId, animate: boolean, now: number): void;
  /** Advance the pan and the spring back; returns true while either is still moving. */
  update(now: number): boolean;
  setAspect(aspect: number): void;
  /** Turn the view to an offset from the base angle, clamped to the Drag_Limits; touch changes only the yaw. Ignored under reduced motion. */
  setDrag(offset: Drag, touch?: boolean): void;
  /** The drag ends: spring back to the base angle in VIEW_DRAG_SPRING_MS. */
  releaseDrag(now: number): void;
  /** Reduced motion: no drag, an instant return to the base angle. */
  setReduced(on: boolean): void;
  /** A Screen_Shake offset added to the camera position, never to the target. */
  setShake(x: number, y: number): void;
}

export function createCameraRig(room: StageRoomId, aspect: number): CameraRig {
  const camera = new PerspectiveCamera(CAMERA_FOV_DEG, aspect, CAMERA_NEAR, CAMERA_FAR);
  camera.name = "camera";
  let current = room;
  let from = room;
  let start = 0;
  let moving = false;
  let progress = 1;
  let fromTarget: CameraTarget = cameraTargetFor(room, aspect);
  let toTarget: CameraTarget = fromTarget;
  const look = new Vector3();
  const still: Drag = { yaw: 0, pitch: 0 };
  let dragNow: Drag = still;
  let springFrom: Drag = still;
  let springStart = 0;
  let springing = false;
  let held = false;
  let reducedMotion = false;
  let shakeX = 0;
  let shakeY = 0;
  let lastTarget: CameraTarget = toTarget;

  /** Place the camera at the target turned by the View_Drag offset around the target, plus the shake offset. */
  const apply = (t: CameraTarget): void => {
    lastTarget = t;
    let px = t.position.x;
    let py = t.position.y;
    let pz = t.position.z;
    if (dragNow.yaw !== 0 || dragNow.pitch !== 0) {
      const vx = px - t.target.x;
      const vy = py - t.target.y;
      const vz = pz - t.target.z;
      const horizontal = Math.hypot(vx, vz);
      const radius = Math.hypot(horizontal, vy);
      const azimuth = Math.atan2(vx, vz) + (dragNow.yaw * Math.PI) / 180;
      const elevation = Math.atan2(vy, horizontal) + (dragNow.pitch * Math.PI) / 180;
      px = t.target.x + radius * Math.cos(elevation) * Math.sin(azimuth);
      py = t.target.y + radius * Math.sin(elevation);
      pz = t.target.z + radius * Math.cos(elevation) * Math.cos(azimuth);
    }
    camera.position.set(px + shakeX, py + shakeY, pz);
    look.set(t.target.x, t.target.y, t.target.z);
    camera.lookAt(look);
    camera.updateMatrixWorld();
  };
  const blend = (e: number): CameraTarget => ({ position: lerpVec(fromTarget.position, toTarget.position, e), target: lerpVec(fromTarget.target, toTarget.target, e) });
  const reapply = (): void => apply(moving ? blend(progress) : toTarget);
  apply(toTarget);

  const rig: CameraRig = {
    camera,
    get room() {
      return current;
    },
    get fromRoom() {
      return moving ? from : current;
    },
    get moving() {
      return moving;
    },
    get progress() {
      return progress;
    },
    get drag() {
      return dragNow;
    },
    get dragging() {
      return held || springing;
    },
    focus(next, animate, now) {
      const target = cameraTargetFor(next, camera.aspect);
      // A focus change ends a View_Drag at once (Requirement 45.11).
      held = false;
      springing = false;
      dragNow = still;
      // A new pan starts from wherever the camera is now.
      fromTarget = moving ? blend(progress) : toTarget;
      from = moving ? from : current;
      current = next;
      toTarget = target;
      if (!animate) {
        moving = false;
        progress = 1;
        from = next;
        fromTarget = target;
        apply(target);
        return;
      }
      start = now;
      moving = true;
      progress = 0;
    },
    update(now) {
      if (springing) {
        const e = easeInOut(tweenProgress(springStart, now, VIEW_DRAG_SPRING_MS));
        dragNow = e >= 1 ? still : { yaw: springFrom.yaw * (1 - e), pitch: springFrom.pitch * (1 - e) };
        if (e >= 1) springing = false;
        if (!moving) {
          apply(toTarget);
          return springing;
        }
      }
      if (!moving) return false;
      progress = easeInOut(tweenProgress(start, now, CAMERA_PAN_MS));
      apply(blend(progress));
      if (progress >= 1) {
        moving = false;
        from = current;
        fromTarget = toTarget;
      }
      return moving || springing;
    },
    setAspect(aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      toTarget = cameraTargetFor(current, aspect);
      if (!moving) {
        fromTarget = toTarget;
        apply(toTarget);
      }
    },
    setDrag(offset, touch = false) {
      if (reducedMotion) return;
      held = true;
      springing = false;
      dragNow = clampDrag(touch ? { yaw: offset.yaw, pitch: 0 } : offset);
      reapply();
    },
    releaseDrag(now) {
      if (!held) return;
      held = false;
      if (dragNow.yaw === 0 && dragNow.pitch === 0) return;
      springFrom = dragNow;
      springStart = now;
      springing = true;
    },
    setReduced(on) {
      reducedMotion = on;
      if (!on) return;
      held = false;
      springing = false;
      dragNow = still;
      reapply();
    },
    setShake(x, y) {
      shakeX = x;
      shakeY = y;
      apply(lastTarget);
    },
  };
  return rig;
}
