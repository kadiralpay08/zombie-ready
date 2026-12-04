import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { ROOM_BOXES } from "../../../src/sim/house-layout.ts";
import { ROOM_PROPS } from "../../../src/sim/room-props.ts";
import { FLOOR_PATTERN_THICKNESS } from "../../../src/ui/three/art/art-constants.ts";
import { decorateRoom } from "../../../src/ui/three/art/rooms.ts";
import { PartSet, placementMatrix, shapeGeometry } from "../../../src/ui/three/primitives.ts";
import type { Placement, Shape, PartOptions } from "../../../src/ui/three/primitives.ts";
import type { TokenName } from "../../../src/ui/three/palette.ts";
import { makeArtScene } from "./art-scene.test.ts";

// Polish round (owner playtest, Dec 4): no Prop or Clutter item sinks into the floor or pokes
// through a wall. The Props are measured on the built scene; the Clutter on the parts the
// room decor writes (each part's exact bounds, rotation included).
const FLOOR_TOLERANCE = 0.03;
const WALL_TOLERANCE = 0.03;

class RecordingParts extends PartSet {
  readonly bounds: { readonly box: Box3; readonly token: string; readonly object: boolean }[] = [];
  override add(shape: Shape, token: TokenName, place: Placement = {}, options: PartOptions = {}): this {
    const g = shapeGeometry(shape);
    g.applyMatrix4(placementMatrix(place));
    g.computeBoundingBox();
    // Clutter objects are the outlined decor parts; flat details have no outline shell.
    this.bounds.push({ box: g.boundingBox ?? new Box3(), token, object: options.shell === true || (options.slot === undefined && options.shell === undefined) });
    return super.add(shape, token, place, options);
  }
}

describe("Props and Clutter stand on their floor", () => {
  it("puts the bottom of every floor Prop on its room's floor and keeps it inside the room's walls", () => {
    const view = makeArtScene();
    view.scene.updateMatrixWorld(true);
    for (const room of STAGE_ROOM_IDS) {
      const roomBox = ROOM_BOXES[room];
      for (const prop of ROOM_PROPS[room]) {
        const group = view.scene.getObjectByName(prop);
        expect(group, prop).toBeDefined();
        if (!group) continue;
        const b = new Box3().setFromObject(group);
        // Wall-mounted Props hang above the floor; every other Prop rests on it.
        if (b.min.y < roomBox.min.y + 0.2) {
          expect(Math.abs(b.min.y - roomBox.min.y), `${prop} bottom ${b.min.y} on floor ${roomBox.min.y}`).toBeLessThanOrEqual(FLOOR_TOLERANCE);
        }
        expect(b.min.y, `${prop} below its floor`).toBeGreaterThanOrEqual(roomBox.min.y - FLOOR_TOLERANCE);
        if (room !== "yard") {
          expect(b.min.x, `${prop} left`).toBeGreaterThanOrEqual(roomBox.min.x - WALL_TOLERANCE);
          expect(b.max.x, `${prop} right`).toBeLessThanOrEqual(roomBox.max.x + WALL_TOLERANCE);
          expect(b.min.z, `${prop} back wall`).toBeGreaterThanOrEqual(roomBox.min.z - WALL_TOLERANCE);
        }
      }
    }
    view.dispose();
  });

  it("rests every Clutter object on top of the floor pattern, never inside it, and inside the walls", () => {
    for (const room of STAGE_ROOM_IDS) {
      const roomBox = ROOM_BOXES[room];
      const parts = new RecordingParts();
      decorateRoom(room, roomBox, parts);
      expect(parts.bounds.length, room).toBeGreaterThan(0);
      for (const { box, token, object } of parts.bounds) {
        const where = `${room} ${token} y ${box.min.y.toFixed(3)}..${box.max.y.toFixed(3)}`;
        expect(box.min.y, `${where}: below the floor`).toBeGreaterThanOrEqual(roomBox.min.y - 1e-6);
        // An outlined object whose bottom is within a hand of the floor sits on the pattern, not in it.
        if (object && box.min.y < roomBox.min.y + 0.01 + FLOOR_PATTERN_THICKNESS && box.max.y - box.min.y > 0.05) {
          expect(box.min.y, `${where}: sunk into the floor pattern`).toBeGreaterThanOrEqual(roomBox.min.y + FLOOR_PATTERN_THICKNESS - 1e-6);
        }
        if (room !== "yard") {
          expect(box.min.x, `${where}: through the left wall`).toBeGreaterThanOrEqual(roomBox.min.x - WALL_TOLERANCE);
          expect(box.max.x, `${where}: through the right wall`).toBeLessThanOrEqual(roomBox.max.x + WALL_TOLERANCE);
          expect(box.min.z, `${where}: through the back wall`).toBeGreaterThanOrEqual(roomBox.min.z - WALL_TOLERANCE);
        }
      }
    }
  });
});
