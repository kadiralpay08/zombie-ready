import { describe, expect, it } from "vitest";
import {
  DOOR_X,
  FACADE_Z,
  GATE_Z,
  LAWN_Y,
  PORCH_EDGE_Z,
  ROW_MAX_WIDTH,
  SELECT_MAX_DISTANCE,
  SELECT_PAN_MS,
  WALK_MAX_MS,
  easeInOut,
  facingYaw,
  hudInsetFor,
  panAt,
  pathAt,
  pathLength,
  rowSlots,
  selectCamera,
  walkDuration,
  walkOffPath,
  walkOutPath,
} from "../../../src/sim/creator-stage.ts";
import { FACADE_Z as ART_FACADE_Z, LAWN_Y as ART_LAWN_Y, PORCH } from "../../../src/ui/three/art/exterior.ts";
import { STREET_SIDE_Z, WALK_X } from "../../../src/ui/three/art/street.ts";

describe("creator stage constants", () => {
  it("match the house exterior art", () => {
    expect(FACADE_Z).toBeCloseTo(ART_FACADE_Z, 6);
    expect(LAWN_Y).toBe(ART_LAWN_Y);
    expect(PORCH_EDGE_Z).toBe(PORCH.z1);
    expect(DOOR_X).toBe(WALK_X);
    expect(GATE_Z).toBe(STREET_SIDE_Z);
  });
});

describe("rowSlots", () => {
  it("is empty for no members and centered on the door for one", () => {
    expect(rowSlots([])).toEqual([]);
    expect(rowSlots(["survivor"])[0]?.x).toBe(DOOR_X);
  });
  it("puts slot 0 at screen left (largest x) and keeps the row inside its width", () => {
    const slots = rowSlots(Array.from({ length: 12 }, () => "survivor" as const));
    for (let i = 1; i < slots.length; i++) expect((slots[i - 1] as { x: number }).x).toBeGreaterThan((slots[i] as { x: number }).x);
    const width = (slots[0] as { x: number }).x - (slots[11] as { x: number }).x;
    expect(width).toBeLessThanOrEqual(ROW_MAX_WIDTH + 1e-9);
  });
  it("stands pets a little closer to the camera", () => {
    const [a, b] = rowSlots(["survivor", "pet"]);
    expect((b as { z: number }).z).toBeLessThan((a as { z: number }).z);
  });
});

describe("walk paths", () => {
  const slot = { x: 8.2, y: LAWN_Y, z: -7.55 };
  it("walk out starts at the door and ends at the slot", () => {
    const path = walkOutPath(slot);
    expect(path[0]).toMatchObject({ x: DOOR_X });
    expect(path[0]?.z).toBeLessThan(0);
    expect(path.at(-1)).toEqual(slot);
    const start = pathAt(path, 0, 1000);
    expect(start.done).toBe(false);
    expect(start.at).toEqual(path[0]);
    const end = pathAt(path, 1000, 1000);
    expect(end.done).toBe(true);
    expect(end.at).toEqual(slot);
  });
  it("never lasts longer than the cap and stays on the path", () => {
    const long = walkOutPath({ x: 20, y: LAWN_Y, z: -7.55 });
    expect(walkDuration(long)).toBeLessThanOrEqual(WALK_MAX_MS);
    const d = walkDuration(long);
    const mid = pathAt(long, d / 2, d);
    expect(mid.done).toBe(false);
    expect(pathLength(long)).toBeGreaterThan(0);
  });
  it("walk off ends beyond the gate", () => {
    const path = walkOffPath({ x: 7, y: LAWN_Y, z: -7.55 });
    expect(path.at(-1)?.z).toBeLessThan(GATE_Z);
  });
  it("handles a one-point path", () => {
    const p = pathAt([slot], 10, 100);
    expect(p.at).toEqual(slot);
  });
});

describe("facing", () => {
  it("faces the camera, with a small turn toward the door", () => {
    const yaw = facingYaw(DOOR_X, -7.55, DOOR_X, -13);
    expect(Math.abs(Math.abs(yaw) - Math.PI)).toBeLessThan(0.4);
    const off = facingYaw(7, -7.55, 9, -13);
    expect(Math.abs(off - Math.atan2(2, -5.45))).toBeLessThanOrEqual(0.35 + 1e-9);
  });
});

describe("select camera", () => {
  const focus = { x: DOOR_X, y: LAWN_Y, z: -7.55 };
  it("looks at the member from the street side, low", () => {
    const cam = selectCamera(focus, 1.6, { side: 0, bottom: 0 });
    expect(cam.position.z).toBeLessThan(focus.z);
    expect(cam.position.y).toBeGreaterThan(cam.target.y);
    expect(cam.position.y - focus.y).toBeLessThan(3);
  });
  it("keeps three members in a narrow view by backing off", () => {
    const wide = selectCamera(focus, 1.6, { side: 0, bottom: 0 });
    const narrow = selectCamera(focus, 0.46, { side: 0, bottom: 0 });
    const d = (c: typeof wide) => Math.hypot(c.position.x - c.target.x, c.position.y - c.target.y, c.position.z - c.target.z);
    expect(d(narrow)).toBeGreaterThan(d(wide));
  });
  it("shifts the look-at point for the HUD", () => {
    const plain = selectCamera(focus, 1.6, { side: 0, bottom: 0 });
    const desk = selectCamera(focus, 1.6, hudInsetFor(1280));
    expect(Math.abs(desk.target.x - plain.target.x)).toBeGreaterThan(0.1);
    const phone = selectCamera(focus, 0.46, hudInsetFor(390));
    const phonePlain = selectCamera(focus, 0.46, { side: 0, bottom: 0 });
    expect(phone.target.y).toBeLessThan(phonePlain.target.y);
  });
  it("backs off for a tall top bar and bottom sheet, but never past the limit", () => {
    const dist = (c: { position: { x: number; y: number; z: number }; target: { x: number; y: number; z: number } }) => Math.hypot(c.position.x - c.target.x, c.position.y - c.target.y, c.position.z - c.target.z);
    const roomy = selectCamera(focus, 0.46, { side: 0, bottom: 0.3, top: 0 });
    const tight = selectCamera(focus, 0.46, { side: 0, bottom: 0.55, top: 0.28 });
    expect(dist(tight)).toBeGreaterThan(dist(roomy));
    expect(dist(tight)).toBeLessThanOrEqual(SELECT_MAX_DISTANCE + 1e-9);
  });
  it("uses a side panel on desktop and a bottom sheet on phones", () => {
    expect(hudInsetFor(1280).side).toBeGreaterThan(0);
    expect(hudInsetFor(390).side).toBe(0);
    expect(hudInsetFor(390).bottom).toBeGreaterThan(hudInsetFor(1280).bottom);
  });
});

describe("pan", () => {
  const a = { position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 1, z: 0 } };
  const b = { position: { x: 10, y: 2, z: 4 }, target: { x: 2, y: 1, z: 0 } };
  it("starts at the start, ends at the goal and is ease-in-out", () => {
    expect(panAt(a, b, 0, SELECT_PAN_MS)).toEqual(a);
    expect(panAt(a, b, SELECT_PAN_MS, SELECT_PAN_MS)).toEqual(b);
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 6);
    expect(easeInOut(0.1)).toBeLessThan(0.1);
    expect(easeInOut(0.9)).toBeGreaterThan(0.9);
  });
  it("is an instant cut with no duration, and within the 600 ms pan limit", () => {
    expect(panAt(a, b, 0, 0)).toEqual(b);
    expect(SELECT_PAN_MS).toBeLessThanOrEqual(600);
  });
});
