// Camera_Rig for House_3D, first part: the perspective camera at the base three-quarter angle and
// the Camera_Pan tween between room targets (Requirements 45.1 to 45.4). The targets come from the
// pure cameraTargetFor; the pan lasts CAMERA_PAN_MS (600 ms or less) on an ease-in-out curve and
// cuts at once under reduced motion. View_Drag and picking come with the HouseView in Group 2.
import { PerspectiveCamera, Vector3 } from "three";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { cameraTargetFor } from "../../sim/camera.ts";
import type { CameraTarget } from "../../sim/camera.ts";
import { CAMERA_FAR, CAMERA_FOV_DEG, CAMERA_NEAR, CAMERA_PAN_MS } from "./constants.ts";
import { easeInOut, lerpVec, tweenProgress } from "./kit-math.ts";

export interface CameraRig {
  readonly camera: PerspectiveCamera;
  readonly room: StageRoomId;
  /** The room the camera is leaving while a pan runs, else the current room. */
  readonly fromRoom: StageRoomId;
  readonly moving: boolean;
  /** Eased pan progress, 1 when still. */
  readonly progress: number;
  /** Start a pan to the room (or cut to it when `animate` is false). */
  focus(room: StageRoomId, animate: boolean, now: number): void;
  /** Advance the pan; returns true while it is still moving. */
  update(now: number): boolean;
  setAspect(aspect: number): void;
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

  const apply = (t: CameraTarget): void => {
    camera.position.set(t.position.x, t.position.y, t.position.z);
    look.set(t.target.x, t.target.y, t.target.z);
    camera.lookAt(look);
    camera.updateMatrixWorld();
  };
  const blend = (e: number): CameraTarget => ({ position: lerpVec(fromTarget.position, toTarget.position, e), target: lerpVec(fromTarget.target, toTarget.target, e) });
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
    focus(next, animate, now) {
      const target = cameraTargetFor(next, camera.aspect);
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
      if (!moving) return false;
      progress = easeInOut(tweenProgress(start, now, CAMERA_PAN_MS));
      apply(blend(progress));
      if (progress >= 1) {
        moving = false;
        from = current;
        fromTarget = toTarget;
      }
      return moving;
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
  };
  return rig;
}
