import { describe, expect, it } from "vitest";
import { DRAG_MAX_PITCH_DEG, DRAG_MAX_YAW_DEG } from "../../../src/sim/camera.ts";
import { SPOT_ANCHORS } from "../../../src/sim/navigation.ts";
import { VIEW_DRAG_SPRING_MS } from "../../../src/ui/three/constants.ts";
import { createCameraRig } from "../../../src/ui/three/camera-rig.ts";
import { dragOffset, isDrag, pickAt } from "../../../src/ui/three/picking.ts";

describe("Camera_Rig View_Drag (Requirement 45)", () => {
  it("clamps a drag to the Drag_Limits and moves the camera, not the target", () => {
    const rig = createCameraRig("kitchen", 1.6);
    const base = rig.camera.position.clone();
    rig.setDrag({ yaw: 90, pitch: -90 });
    expect(rig.drag).toEqual({ yaw: DRAG_MAX_YAW_DEG, pitch: -DRAG_MAX_PITCH_DEG });
    expect(rig.camera.position.distanceTo(base)).toBeGreaterThan(0.1);
    rig.setDrag({ yaw: 0, pitch: 0 });
    expect(rig.camera.position.distanceTo(base)).toBeLessThan(1e-9);
  });

  it("turns only the yaw for touch", () => {
    const rig = createCameraRig("kitchen", 1.6);
    rig.setDrag({ yaw: 10, pitch: 5 }, true);
    expect(rig.drag).toEqual({ yaw: 10, pitch: 0 });
  });

  it("springs back to the base angle within the spring time and ends on a focus change", () => {
    const rig = createCameraRig("kitchen", 1.6);
    const base = rig.camera.position.clone();
    rig.setDrag({ yaw: 12, pitch: 6 });
    rig.releaseDrag(1000);
    expect(rig.update(1000 + VIEW_DRAG_SPRING_MS / 2)).toBe(true);
    expect(rig.update(1000 + VIEW_DRAG_SPRING_MS)).toBe(false);
    expect(rig.drag).toEqual({ yaw: 0, pitch: 0 });
    expect(rig.camera.position.distanceTo(base)).toBeLessThan(1e-9);
    expect(VIEW_DRAG_SPRING_MS).toBeLessThanOrEqual(600);
    rig.setDrag({ yaw: 5, pitch: 0 });
    rig.focus("bedroom", false, 0);
    expect(rig.dragging).toBe(false);
    expect(rig.drag).toEqual({ yaw: 0, pitch: 0 });
  });

  it("ignores drags under reduced motion", () => {
    const rig = createCameraRig("kitchen", 1.6);
    rig.setReduced(true);
    rig.setDrag({ yaw: 10, pitch: 5 });
    expect(rig.drag).toEqual({ yaw: 0, pitch: 0 });
    expect(rig.dragging).toBe(false);
  });

  it("adds a shake offset to the position and leaves the view target alone", () => {
    const rig = createCameraRig("kitchen", 1.6);
    const base = rig.camera.position.clone();
    rig.setShake(0.05, 0.02);
    expect(rig.camera.position.x - base.x).toBeCloseTo(0.05, 6);
    expect(rig.camera.position.y - base.y).toBeCloseTo(0.02, 6);
    rig.setShake(0, 0);
    expect(rig.camera.position.distanceTo(base)).toBeLessThan(1e-9);
  });
});

describe("picking (Requirements 45.5, 45.10)", () => {
  it("separates a tap (8 px or less) from a drag", () => {
    expect(isDrag(8)).toBe(false);
    expect(isDrag(8.5)).toBe(true);
    expect(dragOffset(0, 0)).toEqual({ yaw: -0, pitch: 0 });
  });

  it("picks the Search_Spot whose projected anchor is under the point, else the room", () => {
    const rig = createCameraRig("kitchen", 1.6);
    const anchor = SPOT_ANCHORS["pantry"];
    expect(anchor).toBeDefined();
    const rooms = ["kitchen", "livingRoom"] as const;
    const point = { x: anchor?.x ?? 0, y: 0.5, z: anchor?.z ?? 0 };
    const ndc = rig.camera.position.clone().set(point.x, point.y, point.z).project(rig.camera);
    const spot = pickAt(rig.camera, ndc.x, ndc.y, 1280, 800, rooms, [{ id: "pantry", room: "kitchen" }]);
    expect(spot).toEqual({ kind: "spot", id: "pantry", room: "kitchen" });
    const room = pickAt(rig.camera, ndc.x, ndc.y, 1280, 800, rooms, []);
    expect(room?.kind).toBe("room");
    expect(pickAt(rig.camera, 0.99, 0.99, 1280, 800, [], [])).toBeNull();
  });
});
