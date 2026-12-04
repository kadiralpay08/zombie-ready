// Picking and View_Drag input for the 3D_Canvas (showtime task 3.13, Requirements 45.5, 45.6, 45.10,
// 53.2, 53.6). A press and release that moves 8 CSS px or less on a room or a Search_Spot that the
// screen offers runs the same action as the matching DOM button (the callback clicks that button).
// A longer move is a View_Drag: mouse and pen turn yaw and pitch, touch turns yaw only. Nothing here
// is needed to play: every room and spot has a DOM button (src/ui/components/room-list.ts).
import { Box3, Ray, Vector3 } from "three";
import type { PerspectiveCamera } from "three";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { ROOM_BOXES } from "../../sim/house-layout.ts";
import { SPOT_ANCHORS } from "../../sim/navigation.ts";
import { DRAG_DEG_PER_PX, DRAG_THRESHOLD_PX, PICK_SPOT_RADIUS_PX } from "./constants.ts";
import type { CameraRig } from "./camera-rig.ts";

export type Pick = { readonly kind: "room"; readonly room: StageRoomId } | { readonly kind: "spot"; readonly id: string; readonly room: StageRoomId };
export interface PickSpot {
  readonly id: string;
  readonly room: StageRoomId;
}

/** Height above the floor where a Search_Spot is picked (the Prop's top is about here). */
const SPOT_PICK_HEIGHT = 0.5;

/** Whether a pointer that moved `distance` CSS px since it went down is a drag (Requirement 45.5). */
export function isDrag(distance: number): boolean {
  return distance > DRAG_THRESHOLD_PX;
}

/** The View_Drag offset in degrees for a pointer move in CSS px; dragging right turns the house to the right. */
export function dragOffset(dx: number, dy: number): { yaw: number; pitch: number } {
  return { yaw: -dx * DRAG_DEG_PER_PX, pitch: dy * DRAG_DEG_PER_PX };
}

/**
 * The Search_Spot or room under a point, in normalized device coordinates (-1 to 1). A Search_Spot
 * wins when its projected anchor is within PICK_SPOT_RADIUS_PX; otherwise the nearest room box the
 * ray enters. Only the rooms and spots the screen offers can be picked.
 */
export function pickAt(camera: PerspectiveCamera, ndcX: number, ndcY: number, widthPx: number, heightPx: number, rooms: readonly StageRoomId[], spots: readonly PickSpot[]): Pick | null {
  camera.updateMatrixWorld();
  const point = new Vector3();
  let best: { spot: PickSpot; d: number } | null = null;
  for (const spot of spots) {
    const anchor = SPOT_ANCHORS[spot.id];
    const box = ROOM_BOXES[spot.room];
    if (anchor === undefined) continue;
    point.set(anchor.x, box.min.y + SPOT_PICK_HEIGHT, anchor.z).project(camera);
    if (point.z > 1) continue;
    const d = Math.hypot(((point.x - ndcX) * widthPx) / 2, ((point.y - ndcY) * heightPx) / 2);
    if (d <= PICK_SPOT_RADIUS_PX && (best === null || d < best.d)) best = { spot, d };
  }
  if (best !== null) return { kind: "spot", id: best.spot.id, room: best.spot.room };
  const origin = new Vector3().setFromMatrixPosition(camera.matrixWorld);
  const direction = new Vector3(ndcX, ndcY, 0.5).unproject(camera).sub(origin).normalize();
  const ray = new Ray(origin, direction);
  const hit = new Vector3();
  let nearest: { room: StageRoomId; d: number } | null = null;
  for (const room of rooms) {
    const b = ROOM_BOXES[room];
    if (ray.intersectBox(new Box3(new Vector3(b.min.x, b.min.y, b.min.z), new Vector3(b.max.x, b.max.y, b.max.z)), hit) === null) continue;
    const d = hit.distanceTo(origin);
    if (nearest === null || d < nearest.d) nearest = { room, d };
  }
  return nearest === null ? null : { kind: "room", room: nearest.room };
}

export interface PointerHooks {
  readonly canvas: HTMLCanvasElement;
  readonly rig: CameraRig;
  readonly offered: () => { readonly rooms: readonly StageRoomId[]; readonly spots: readonly PickSpot[] };
  /** The drag or the spring changed the camera: draw again. */
  readonly onCamera: () => void;
  readonly onPick: (pick: Pick) => void;
  /** True while Walk_Mode owns the camera: no drag, no pick. */
  readonly claimed: () => boolean;
  readonly now: () => number;
}

/** Wire the pointer events of the canvas; returns the function that removes them. */
export function attachPointer(hooks: PointerHooks): () => void {
  const { canvas, rig } = hooks;
  let down: { id: number; x: number; y: number; touch: boolean; dragging: boolean } | null = null;
  const onDown = (e: PointerEvent): void => {
    if (e.button !== 0 || hooks.claimed()) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === "touch", dragging: false };
  };
  const onMove = (e: PointerEvent): void => {
    if (down === null || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    if (!down.dragging) {
      if (!isDrag(Math.hypot(dx, dy))) return;
      // A touch that goes mostly up or down is a page scroll, not a View_Drag (the canvas has touch-action: pan-y).
      if (down.touch && Math.abs(dy) > Math.abs(dx)) {
        down = null;
        return;
      }
      down.dragging = true;
      canvas.setPointerCapture?.(e.pointerId);
    }
    rig.setDrag(dragOffset(dx, dy), down.touch);
    hooks.onCamera();
  };
  const onUp = (e: PointerEvent): void => {
    if (down === null || e.pointerId !== down.id) return;
    const was = down;
    down = null;
    if (was.dragging) {
      rig.releaseDrag(hooks.now());
      hooks.onCamera();
      return;
    }
    if (isDrag(Math.hypot(e.clientX - was.x, e.clientY - was.y))) return;
    const r = canvas.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const offered = hooks.offered();
    const pick = pickAt(rig.camera, ((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1), r.width, r.height, offered.rooms, offered.spots);
    if (pick !== null) hooks.onPick(pick);
  };
  const onCancel = (e: PointerEvent): void => {
    if (down === null || e.pointerId !== down.id) return;
    if (down.dragging) {
      rig.releaseDrag(hooks.now());
      hooks.onCamera();
    }
    down = null;
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  return () => {
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerup", onUp);
    canvas.removeEventListener("pointercancel", onCancel);
  };
}
