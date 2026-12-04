// Lived-in rooms (art-pass Requirements 1 to 3): the Decor_Set of each Stage_Room, built as
// `decor` parts of the room's structure PartSet. Floors, wallpaper, frames and curtains come from
// surfaces.ts; this file places the Clutter of each room around the showtime Props, clear of the
// family's stage mark (footprints.ts). Coordinates follow the Prop builders of ../scene-graph.ts.
import type { StageRoomId } from "../../../data/loaders/room-map.loader.ts";
import type { RoomBox } from "../../../sim/house-layout.ts";
import { ROOM_PROPS } from "../../../sim/room-props.ts";
import { BACK_Z } from "../constants.ts";
import { roomToken } from "../palette.ts";
import type { PartSet, ShadeFn } from "../primitives.ts";
import { aoFactor } from "./ao.ts";
import { GARAGE_LIGHT } from "./art-constants.ts";
import type { Rect } from "./ao.ts";
import { Decor, dBox, dCapsule, dCylinder, dSphere } from "./decor-kit.ts";
import { PROP_FOOTPRINTS } from "./footprints.ts";
import { wreath } from "./exterior.ts";
import { cobweb } from "./halloween.ts";
import { curtains, flags, insideFloor, leftWallpaper, pictureFrame, planks, sill, tiles, wallpaper } from "./surfaces.ts";

const HALF_PI = Math.PI / 2;

/** The floor footprints of a room's Props (for the Baked_AO contact shadows). */
export function roomFootprints(room: StageRoomId): readonly Rect[] {
  return ROOM_PROPS[room].flatMap((p) => PROP_FOOTPRINTS[p]);
}

/** The Baked_AO shade function of a room (Requirement 3.1 to 3.3). */
export function roomShade(room: StageRoomId, b: RoomBox, extra: readonly Rect[] = []): ShadeFn {
  const prints = [...roomFootprints(room), ...extra];
  const walls = room !== "yard";
  return (x, y, z) => aoFactor({ x, y, z }, b, prints, { walls });
}

/** A stack of books standing on a shelf from x0 to x1 at height y, against the back wall at depth z. */
function books(d: Decor, x0: number, x1: number, y: number, z: number, seed: number): void {
  const colors = ["scene-fabric-1", "scene-fabric-2", "scene-fabric-3", "art-rug-1", "art-rug-2", "scene-linen", "art-rug-3"] as const;
  let x = x0;
  let i = seed;
  while (x < x1 - 0.06) {
    const w = 0.05 + ((i * 7) % 4) * 0.012;
    const h = 0.2 + ((i * 5) % 5) * 0.025;
    const lean = i % 9 === 4 ? 0.18 : 0;
    d.flat(dBox(w, h, 0.17, 0.008), colors[i % colors.length] ?? "scene-linen", { at: [x + w / 2, y + h / 2, z], rot: [0, 0, -lean] });
    x += w + 0.008 + (lean > 0 ? 0.03 : 0);
    i++;
  }
}

/** A potted plant: a pot and a few rounded leaf clumps. */
function plant(d: Decor, x: number, y: number, z: number, size: number): void {
  d.obj(dCylinder(0.13 * size, 0.1 * size, 0.24 * size), "art-pot", { at: [x, y + 0.12 * size, z] });
  d.obj(dSphere(0.17 * size), "scene-leaf", { at: [x, y + 0.36 * size, z] });
  d.obj(dSphere(0.13 * size), "art-leaf-light", { at: [x + 0.09 * size, y + 0.5 * size, z + 0.03 * size] });
  d.obj(dSphere(0.12 * size), "art-leaf-dark", { at: [x - 0.1 * size, y + 0.47 * size, z - 0.03 * size] });
  d.obj(dSphere(0.09 * size), "art-leaf-light", { at: [x, y + 0.62 * size, z] });
}

/** A rounded rug of two tones. */
function rug(d: Decor, cx: number, y: number, cz: number, w: number, depth: number, outer: string, inner: string): void {
  d.flat(dBox(w, 0.025, depth, 0.012), outer, { at: [cx, y + 0.03, cz] });
  d.flat(dBox(w - 0.22, 0.026, depth - 0.22, 0.01), inner, { at: [cx, y + 0.034, cz] });
}

/** A simple chair facing +x (side = 1) or -x (side = -1). */
function chair(d: Decor, x: number, y: number, z: number, side: number): void {
  d.obj(dBox(0.42, 0.06, 0.42, 0.02), "scene-wood", { at: [x, y + 0.46, z] });
  d.obj(dBox(0.06, 0.48, 0.42, 0.02), "scene-wood", { at: [x - side * 0.18, y + 0.72, z] });
  for (const [dx, dz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]] as const) d.flat(dBox(0.05, 0.44, 0.05), "scene-wood-dark", { at: [x + dx, y + 0.22, z + dz] });
}

/** A cardboard box with a tape stripe. */
function cardboard(d: Decor, x: number, y: number, z: number, w: number, h: number, depth: number): void {
  d.obj(dBox(w, h, depth, 0.02), "art-cardboard", { at: [x, y + h / 2, z] });
  d.flat(dBox(0.08, 0.005, depth + 0.01), "art-paper", { at: [x, y + h + 0.002, z] });
}

/** A glass jar with jam or pickles and a lid. */
function jar(d: Decor, x: number, y: number, z: number, fill: string): void {
  d.flat(dCylinder(0.055, 0.055, 0.14), "scene-glass", { at: [x, y + 0.07, z] });
  d.flat(dCylinder(0.047, 0.047, 0.1), fill, { at: [x, y + 0.055, z + 0.012] });
  d.flat(dCylinder(0.058, 0.058, 0.03), "scene-metal", { at: [x, y + 0.155, z] });
}

function livingRoom(d: Decor, b: RoomBox, left: Decor = d): void {
  const y = b.min.y;
  const floor = roomToken("livingRoom", "floor");
  const wall = roomToken("livingRoom", "wall");
  planks(d, b, floor, "x", 0.32, 1.4, 11);
  wallpaper(d, b, wall, { stripe: 0.3, shades: [1.0, 0.86], dado: { height: 0.95, token: roomToken("livingRoom", "trim"), shade: 0.62 } });
  leftWallpaper(left, b, wall, 0.3, [1.0, 0.86]);
  // A big rug with a coffee table, a mug and a book in front of the sofa.
  rug(d, 1.55, y, -3.25, 2.5, 1.5, "art-rug-1", "art-rug-3");
  d.obj(dCylinder(0.36, 0.36, 0.06), "scene-wood", { at: [1.55, y + 0.36, -3.25] });
  d.obj(dCylinder(0.06, 0.09, 0.32), "scene-wood-dark", { at: [1.55, y + 0.17, -3.25] });
  d.flat(dCylinder(0.045, 0.04, 0.09), "art-paper", { at: [1.38, y + 0.44, -3.18] });
  d.flat(dBox(0.26, 0.04, 0.18, 0.01), "scene-fabric-2", { at: [1.68, y + 0.41, -3.3], rot: [0, 0.4, 0] });
  // A bookshelf on the outside left wall, full of books.
  const sx = 0.33;
  d.obj(dBox(0.36, 1.7, 1.1, 0.03), "scene-wood-dark", { at: [sx, y + 0.85, -3.0] });
  for (const sy of [0.08, 0.5, 0.92, 1.34]) {
    d.flat(dBox(0.32, 0.04, 1.02), "scene-wood", { at: [sx + 0.02, y + sy, -3.0] });
  }
  for (const [sy, seed] of [[0.1, 1], [0.52, 4], [0.94, 9], [1.36, 13]] as const) {
    // Books stand along z on this wall, so the row is built along x and turned.
    let z = -3.48;
    let i = seed;
    while (z < -2.55) {
      const w = 0.05 + ((i * 7) % 4) * 0.012;
      const h = 0.2 + ((i * 5) % 5) * 0.03;
      const colors = ["scene-fabric-1", "scene-fabric-2", "scene-fabric-3", "art-rug-1", "art-rug-2", "scene-linen"] as const;
      d.flat(dBox(0.2, h, w, 0.008), colors[i % colors.length] ?? "scene-linen", { at: [sx + 0.04, y + sy + 0.02 + h / 2, z + w / 2] });
      z += w + 0.01;
      i++;
    }
  }
  plant(d, 0.42, y, -1.6, 1.5);
  // Toys on the rug: blocks and a ball.
  d.obj(dBox(0.16, 0.16, 0.16, 0.03), "ghost-purple", { at: [0.78, y + 0.11, -2.75], rot: [0, 0.3, 0] }, { shell: false });
  d.obj(dBox(0.14, 0.14, 0.14, 0.03), "ghost-green", { at: [0.95, y + 0.1, -2.7], rot: [0, -0.2, 0] }, { shell: false });
  d.obj(dBox(0.12, 0.12, 0.12, 0.03), "scene-fabric-3", { at: [0.86, y + 0.25, -2.73], rot: [0, 0.6, 0] }, { shell: false });
  d.obj(dSphere(0.13), "scene-fabric-2", { at: [2.65, y + 0.16, -3.75] });
  // Cushions on the sofa (the sofa Prop stays as it is).
  d.obj(dSphere(0.16), "art-rug-3", { at: [0.75, y + 0.78, -4.55], scale: [1, 1, 0.55], rot: [0.2, 0, 0.3] });
  d.obj(dSphere(0.15), "ghost-purple", { at: [2.25, y + 0.77, -4.55], scale: [1, 1, 0.55], rot: [0.2, 0, -0.3] });
  // Frames to the right of the window, above the TV.
  pictureFrame(d, 3.25, y + 2.05, 0.5, 0.42, "scene-wood-dark", "art-hill-near", "scene-leaf");
  pictureFrame(d, 3.92, y + 2.18, 0.42, 0.56, roomToken("livingRoom", "trim"), "art-rug-1", "art-leaf-dark");
}

function kitchen(d: Decor, b: RoomBox): void {
  const y = b.min.y;
  const floor = roomToken("kitchen", "floor");
  tiles(d, b, floor, 0.5, 1.18, 0.78);
  wallpaper(d, b, roomToken("kitchen", "wall"), { stripe: 0.22, shades: [1.0, 0.9], dado: { height: 1.42, token: "scene-appliance", shade: 0.72, tile: 0.2 } });
  // The counter between the stove and the fridge, with jars, a fruit bowl and a cutting board.
  d.obj(dBox(1.74, 0.84, 0.62, 0.03), roomToken("kitchen", "trim"), { at: [6.6, y + 0.42, -4.68] }, { shade: 0.85 });
  d.obj(dBox(1.82, 0.07, 0.68, 0.02), "scene-appliance", { at: [6.6, y + 0.875, -4.66] });
  for (const x of [6.0, 6.6, 7.2]) d.flat(dSphere(0.03), "scene-metal", { at: [x, y + 0.7, -4.36] });
  d.flat(dBox(0.02, 0.6, 0.02), "scene-metal-dark", { at: [6.3, y + 0.44, -4.365] });
  d.flat(dBox(0.02, 0.6, 0.02), "scene-metal-dark", { at: [6.9, y + 0.44, -4.365] });
  jar(d, 5.95, y + 0.91, -4.82, "art-jam");
  jar(d, 6.08, y + 0.91, -4.78, "art-pickle");
  jar(d, 6.21, y + 0.91, -4.84, "art-jam");
  d.flat(dSphere(0.17, 0.5), "art-pot", { at: [6.75, y + 0.91, -4.66], rot: [Math.PI, 0, 0], scale: [1, 0.6, 1] });
  d.flat(dSphere(0.065), "scene-fabric-3", { at: [6.7, y + 0.96, -4.64] });
  d.flat(dSphere(0.06), "ghost-green", { at: [6.81, y + 0.96, -4.7] });
  d.flat(dSphere(0.055), "art-rug-3", { at: [6.76, y + 1.02, -4.66] });
  d.flat(dBox(0.42, 0.03, 0.28, 0.01), "scene-wood", { at: [7.2, y + 0.925, -4.6], rot: [0, 0.2, 0] });
  // A pan rail over the stove with three pans.
  d.flat(dCapsule(0.018, 0.8), "scene-metal", { at: [5.25, y + 1.72, BACK_Z + 0.05], rot: [0, 0, HALF_PI] });
  for (const [x, r, token] of [[4.95, 0.13, "scene-metal-dark"], [5.27, 0.16, "art-pot"], [5.57, 0.11, "scene-metal"]] as const) {
    d.flat(dCapsule(0.015, 0.16), "scene-metal-dark", { at: [x, y + 1.6, BACK_Z + 0.07] });
    d.flat(dCylinder(r, r, 0.04), token, { at: [x, y + 1.46 - r, BACK_Z + 0.08], rot: [HALF_PI, 0, 0] }, { shell: true });
  }
  // A café curtain and a sill with a small plant on the window.
  curtains(d, 6.75, y + 1.9, 0.9, 0.8, "scene-fabric-3", false);
  sill(d, 6.75, y + 1.47, 0.9, roomToken("kitchen", "trim"));
  plant(d, 7.0, y + 1.5, BACK_Z + 0.1, 0.55);
  // A runner rug, two chairs at the table and a fruit bowl on it.
  rug(d, 6.6, y, -3.95, 1.5, 0.52, "art-rug-2", "art-rug-1");
  chair(d, 5.42, y, -2.6, 1);
  chair(d, 7.38, y, -2.6, -1);
  d.flat(dSphere(0.12, 0.5), "art-paper", { at: [6.45, y + 0.83, -2.68], rot: [Math.PI, 0, 0], scale: [1, 0.5, 1] });
  d.flat(dSphere(0.05), "ghost-green", { at: [6.42, y + 0.88, -2.66] });
  d.flat(dSphere(0.05), "scene-fabric-3", { at: [6.5, y + 0.88, -2.7] });
}

function frontDoor(d: Decor, b: RoomBox): void {
  const y = b.min.y;
  planks(d, b, roomToken("frontDoor", "floor"), "z", 0.3, 1.2, 23);
  wallpaper(d, b, roomToken("frontDoor", "wall"), { stripe: 0.26, shades: [1.0, 0.84] });
  rug(d, 9.8, y, -3.15, 0.95, 1.6, "art-rug-3", "art-rug-1");
  // Shoes by the door, in pairs.
  const shoe = (x: number, z: number, token: string, turn: number): void => {
    d.obj(dCapsule(0.045, 0.12), token, { at: [x, y + 0.05, z], rot: [HALF_PI, turn, 0], scale: [1, 1, 0.7] }, { shell: false });
  };
  shoe(10.55, -4.55, "scene-fabric-1", 0.1);
  shoe(10.66, -4.53, "scene-fabric-1", -0.05);
  shoe(10.58, -4.15, "art-rug-2", 0.3);
  shoe(10.7, -4.1, "art-rug-2", 0.2);
  shoe(10.6, -3.75, "scene-fabric-3", -0.2);
  shoe(10.72, -3.78, "scene-fabric-3", -0.1);
  // An umbrella stand with two umbrellas.
  d.obj(dCylinder(0.13, 0.11, 0.42), "scene-metal-dark", { at: [8.92, y + 0.21, -4.6] });
  d.obj(dCapsule(0.035, 0.6), "scene-fabric-2", { at: [8.88, y + 0.62, -4.62], rot: [0.1, 0, 0.12] }, { shell: false });
  d.obj(dCapsule(0.035, 0.55), "art-rug-1", { at: [8.97, y + 0.6, -4.57], rot: [-0.08, 0, -0.1] }, { shell: false });
  d.flat(dSphere(0.04), "scene-wood-dark", { at: [8.84, y + 0.98, -4.64] });
  d.flat(dSphere(0.04), "scene-wood-dark", { at: [9.0, y + 0.94, -4.56] });
  pictureFrame(d, 8.95, y + 1.72, 0.36, 0.46, "scene-wood-dark", "art-rug-2", "art-hill-near");
}

/** A fluorescent strip on two chains over the car, so the car, the generator and the tool wall read. */
function garageLight(d: Decor, b: RoomBox): void {
  const { x, z, y } = GARAGE_LIGHT;
  d.flat(dCapsule(0.012, b.max.y - y), "scene-metal-dark", { at: [x - 0.7, (b.max.y + y) / 2, z] });
  d.flat(dCapsule(0.012, b.max.y - y), "scene-metal-dark", { at: [x + 0.7, (b.max.y + y) / 2, z] });
  d.flat(dBox(1.7, 0.08, 0.26, 0.03), "scene-metal-dark", { at: [x, y + 0.02, z] }, { shell: true });
  d.parts.add(dBox(1.55, 0.05, 0.18, 0.02), "candle-amber", { at: [x, y - 0.03, z] }, { slot: "warm", shell: false });
}

function garage(d: Decor, b: RoomBox): void {
  const y = b.min.y;
  garageLight(d, b);
  tiles(d, b, roomToken("garage", "floor"), 1.25, 1.08, 1.0, 0.035);
  wallpaper(d, b, roomToken("garage", "wall"), { stripe: 0.5, shades: [1.0, 0.94] });
  // A bike leaning near the front right corner.
  const bx = 15.5;
  const bz = -1.25;
  for (const dz of [-0.48, 0.48]) {
    d.obj(dCylinder(0.3, 0.3, 0.05, 14), "scene-tire", { at: [bx, y + 0.31, bz + dz], rot: [0, 0, HALF_PI] });
    d.flat(dCylinder(0.22, 0.22, 0.06, 14), "scene-metal", { at: [bx, y + 0.31, bz + dz], rot: [0, 0, HALF_PI] });
    d.flat(dCylinder(0.05, 0.05, 0.08), "scene-metal-dark", { at: [bx, y + 0.31, bz + dz], rot: [0, 0, HALF_PI] });
  }
  d.obj(dCapsule(0.03, 0.62), "scene-fabric-1", { at: [bx, y + 0.5, bz - 0.05], rot: [HALF_PI - 0.5, 0, 0] });
  d.obj(dCapsule(0.03, 0.55), "scene-fabric-1", { at: [bx, y + 0.52, bz + 0.2], rot: [-0.55, 0, 0] });
  d.obj(dCapsule(0.03, 0.42), "scene-fabric-1", { at: [bx, y + 0.62, bz - 0.27], rot: [0.35, 0, 0] });
  d.obj(dCapsule(0.035, 0.22), "scene-tire", { at: [bx, y + 0.82, bz - 0.33], rot: [0, 0, HALF_PI] });
  d.obj(dBox(0.12, 0.05, 0.22, 0.02), "scene-tire", { at: [bx, y + 0.78, bz + 0.3] });
  // Stacked boxes on the left, a shelf with paint cans at the back right.
  cardboard(d, 11.55, y, -3.4, 0.5, 0.4, 0.45);
  cardboard(d, 11.6, y + 0.4, -3.38, 0.4, 0.32, 0.38);
  cardboard(d, 11.5, y, -2.85, 0.42, 0.3, 0.4);
  d.obj(dBox(0.36, 1.5, 0.9, 0.02), "scene-metal-dark", { at: [15.65, y + 0.75, -4.3] }, { shade: 0.9 });
  for (const sy of [0.3, 0.75, 1.2]) d.flat(dBox(0.34, 0.04, 0.88), "scene-metal", { at: [15.63, y + sy, -4.3] });
  for (const [sy, z, token] of [[0.32, -4.55, "scene-fabric-2"], [0.32, -4.25, "art-rug-1"], [0.77, -4.45, "scene-fabric-3"], [1.22, -4.2, "ghost-green"]] as const) {
    d.flat(dCylinder(0.09, 0.09, 0.18), token, { at: [15.6, y + sy + 0.09, z] });
    d.flat(dCylinder(0.092, 0.092, 0.02), "scene-metal", { at: [15.6, y + sy + 0.18, z] });
  }
  cardboard(d, 15.62, y + 0.77, -4.05, 0.3, 0.26, 0.3);
}

function bedroom(d: Decor, b: RoomBox, left: Decor = d): void {
  const y = b.min.y;
  planks(d, b, roomToken("bedroom", "floor"), "x", 0.3, 1.3, 31);
  wallpaper(d, b, roomToken("bedroom", "wall"), { stripe: 0.28, shades: [1.0, 0.85] });
  leftWallpaper(left, b, roomToken("bedroom", "wall"), 0.28, [1.0, 0.85]);
  rug(d, 2.85, y, -3.3, 1.3, 1.3, "art-rug-2", "art-rug-3");
  // A teddy bear on the bed (round and friendly).
  const tx = 1.5;
  const ty = y + 0.72;
  const tz = -4.45;
  d.obj(dSphere(0.13), "art-cardboard", { at: [tx, ty + 0.12, tz] });
  d.obj(dSphere(0.1), "art-cardboard", { at: [tx, ty + 0.3, tz + 0.02] });
  d.flat(dSphere(0.04), "art-cardboard", { at: [tx - 0.08, ty + 0.38, tz] });
  d.flat(dSphere(0.04), "art-cardboard", { at: [tx + 0.08, ty + 0.38, tz] });
  d.flat(dSphere(0.035), "art-paper", { at: [tx, ty + 0.28, tz + 0.1] });
  // A dresser with books and a little ghost toy, a laundry basket, frames over the bed.
  d.obj(dBox(0.62, 0.86, 0.42, 0.04), "scene-wood", { at: [4.5, y + 0.43, -4.74] });
  for (const dy of [0.25, 0.6]) {
    d.flat(dBox(0.54, 0.02, 0.02), "scene-wood-dark", { at: [4.5, y + dy + 0.12, -4.52] });
    d.flat(dSphere(0.03), "scene-metal", { at: [4.5, y + dy, -4.52] });
  }
  books(d, 4.24, 4.55, y + 0.86, -4.78, 3);
  d.obj(dSphere(0.08), "ghost-green", { at: [4.66, y + 0.95, -4.72], scale: [1, 1.15, 1] });
  d.obj(dCylinder(0.24, 0.2, 0.38), "art-paper", { at: [4.35, y + 0.19, -3.55] }, { shade: 0.82 });
  d.flat(dSphere(0.13), "scene-fabric-2", { at: [4.3, y + 0.38, -3.55], scale: [1, 0.5, 1] });
  d.flat(dSphere(0.1), "scene-fabric-3", { at: [4.43, y + 0.42, -3.5], scale: [1, 0.5, 1] });
  d.flat(dCapsule(0.04, 0.2), "art-rug-1", { at: [4.42, y + 0.45, -3.62], rot: [0.4, 0, 1.1] });
  pictureFrame(d, 0.85, y + 1.55, 0.4, 0.48, roomToken("bedroom", "trim"), "art-hill-near", "art-leaf-light");
  pictureFrame(d, 1.45, y + 1.48, 0.46, 0.36, "scene-wood-dark", "art-rug-3", "scene-leaf");
  curtains(d, 3.6, y + 1.6, 1.0, 0.9, "scene-fabric-1", true);
  // Toys on the rug.
  d.obj(dSphere(0.11), "art-bulb-purple", { at: [3.15, y + 0.14, -3.0] });
  d.obj(dBox(0.13, 0.13, 0.13, 0.03), "ghost-green", { at: [2.5, y + 0.1, -3.6], rot: [0, 0.4, 0] }, { shell: false });
}

function bathroom(d: Decor, b: RoomBox): void {
  const y = b.min.y;
  tiles(d, b, roomToken("bathroom", "floor"), 0.3, 1.15, 0.85);
  wallpaper(d, b, roomToken("bathroom", "wall"), { stripe: 0.24, shades: [1.0, 0.9], dado: { height: 1.2, token: roomToken("bathroom", "trim"), shade: 0.7, tile: 0.24 } });
  // A pedestal sink, a towel bar with a towel, a bath mat, a plant and a rubber duck.
  d.obj(dCylinder(0.09, 0.13, 0.72), "scene-appliance", { at: [7.92, y + 0.36, -4.72] });
  d.obj(dBox(0.56, 0.16, 0.42, 0.07), "scene-appliance", { at: [7.92, y + 0.8, -4.68] });
  d.flat(dBox(0.4, 0.04, 0.26, 0.04), "scene-water", { at: [7.92, y + 0.87, -4.66] });
  d.flat(dCapsule(0.02, 0.12), "scene-metal", { at: [7.92, y + 0.98, -4.86] });
  d.flat(dCapsule(0.018, 0.1), "scene-metal", { at: [7.92, y + 1.04, -4.8], rot: [HALF_PI, 0, 0] });
  d.flat(dCapsule(0.02, 0.8), "scene-metal", { at: [6.4, y + 1.45, BACK_Z + 0.08], rot: [0, 0, HALF_PI] });
  d.flat(dBox(0.5, 0.62, 0.05, 0.02), "scene-fabric-2", { at: [6.4, y + 1.17, BACK_Z + 0.1] }, { shell: true });
  d.flat(dBox(0.5, 0.06, 0.055), "art-paper", { at: [6.4, y + 0.92, BACK_Z + 0.1] });
  rug(d, 6.4, y, -3.6, 1.2, 0.5, "art-rug-2", "scene-linen");
  plant(d, 5.38, y, -3.4, 1.1);
  d.obj(dSphere(0.06), "ghost-green", { at: [6.95, y + 0.74, -4.08] }, { shell: false });
  d.flat(dSphere(0.04), "ghost-green", { at: [7.0, y + 0.82, -4.08] });
}

function basement(d: Decor, b: RoomBox, left: Decor = d): void {
  const y = b.min.y;
  flags(d, b, roomToken("basement", "floor"), 41);
  // Brick back wall: rows of bricks of seeded shade, offset every other row.
  const f = insideFloor(b);
  let row = 0;
  for (let by = y; by < b.max.y - 1e-6; by += 0.25, row++) {
    const h = Math.min(0.25, b.max.y - by) - 0.02;
    for (let bx = f.x0 - (row % 2) * 0.25; bx < f.x1 - 1e-6; bx += 0.5) {
      const s0 = Math.max(bx, f.x0);
      const s1 = Math.min(bx + 0.5, f.x1);
      if (s1 - s0 < 0.05) continue;
      const shade = 0.82 + (((row * 7 + Math.round(bx * 4) * 3) % 5) / 5) * 0.22;
      d.flat(dBox(s1 - s0 - 0.025, h, 0.012), roomToken("basement", "wall"), { at: [(s0 + s1) / 2, by + h / 2 + 0.01, BACK_Z + 0.008] }, { shade });
    }
  }
  leftWallpaper(left, b, roomToken("basement", "wall"), 0.5, [1.0, 0.9]);
  // Jars on the shelves.
  for (const [x, fill] of [[2.75, "art-jam"], [2.9, "art-pickle"], [3.05, "art-jam"], [3.2, "art-pickle"]] as const) jar(d, x, y + 0.825, -4.74, fill);
  for (const [x, fill] of [[3.45, "art-pickle"], [3.6, "art-jam"], [3.75, "art-jam"], [3.9, "art-pickle"]] as const) jar(d, x, y + 1.375, -4.74, fill);
  // Crates and boxes beside the water heater, a garden hose coil.
  d.obj(dBox(0.62, 0.46, 0.5, 0.03), "scene-wood", { at: [5.9, y + 0.23, -4.6] });
  for (const dy of [0.12, 0.34]) d.flat(dBox(0.64, 0.05, 0.52), "scene-wood-dark", { at: [5.9, y + dy, -4.6] });
  d.obj(dBox(0.5, 0.38, 0.44, 0.03), "scene-wood", { at: [5.95, y + 0.65, -4.62], rot: [0, 0.12, 0] });
  cardboard(d, 5.2, y, -4.62, 0.48, 0.42, 0.44);
  cardboard(d, 5.22, y + 0.42, -4.6, 0.36, 0.28, 0.34);
  d.obj(dCylinder(0.26, 0.26, 0.1, 12), "scene-fabric-2", { at: [6.7, y + 0.05, -3.6] });
  d.flat(dCylinder(0.14, 0.14, 0.11, 10), "scene-metal-dark", { at: [6.7, y + 0.055, -3.6] });
}

function yard(d: Decor, b: RoomBox): void {
  const y = b.min.y;
  // Flower clumps along the back fence and a small bench by the trees.
  const colors = ["ghost-purple", "scene-fabric-3", "art-bulb-purple", "art-star-green"] as const;
  for (let i = 0; i < 9; i++) {
    const x = 16.85 + i * 0.52;
    if (x > 21.4) break;
    const z = -4.45 + (i % 2) * 0.12;
    d.flat(dSphere(0.14), "scene-leaf", { at: [x, y + 0.1, z], scale: [1.2, 0.7, 1] });
    d.flat(dSphere(0.055), colors[i % colors.length] ?? "ghost-purple", { at: [x - 0.05, y + 0.2, z + 0.06] });
    d.flat(dSphere(0.05), colors[(i + 1) % colors.length] ?? "ghost-purple", { at: [x + 0.07, y + 0.22, z - 0.02] });
  }
  d.obj(dBox(0.9, 0.06, 0.34, 0.02), "scene-wood", { at: [21.1, y + 0.42, -2.9] });
  d.obj(dBox(0.9, 0.36, 0.05, 0.02), "scene-wood", { at: [21.1, y + 0.66, -3.05] });
  for (const dx of [-0.38, 0.38]) d.flat(dBox(0.06, 0.4, 0.3), "scene-wood-dark", { at: [21.1 + dx, y + 0.2, -2.9] });
  // The yard moon globe (a Prop) stands on a garden post: the post and its base are Clutter.
  d.obj(dCapsule(0.045, 1.25), "scene-metal-dark", { at: [21.0, y + 0.78, -4.35] });
  d.flat(dCylinder(0.16, 0.22, 0.08), "scene-metal-dark", { at: [21.0, y + 0.04, -4.35] });
  d.flat(dCylinder(0.12, 0.16, 0.1), "scene-metal-dark", { at: [21.0, y + 1.51, -4.35] });
  // A watering can by the trees.
  d.obj(dCylinder(0.1, 0.11, 0.2), "scene-fabric-2", { at: [17.0, y + 0.1, -2.6] });
  d.flat(dCapsule(0.02, 0.2), "scene-fabric-2", { at: [17.14, y + 0.18, -2.6], rot: [0, 0, -0.9] });
  void b;
}

/** Upper-corner cobwebs per room: side (-1 left, 1 right), size and whether a button-sized spider hangs in it. */
const COBWEBS: Readonly<Partial<Record<StageRoomId, readonly (readonly [-1 | 1, number, boolean])[]>>> = {
  livingRoom: [[-1, 0.8, false]],
  kitchen: [[1, 0.6, false]],
  frontDoor: [[1, 0.55, false]],
  garage: [[1, 0.8, false]],
  bedroom: [[1, 0.75, true]],
  basement: [[-1, 0.9, true], [1, 0.65, false]],
};

const ROOM_DECOR: Readonly<Record<StageRoomId, (d: Decor, b: RoomBox, left?: Decor) => void>> = {
  livingRoom,
  kitchen,
  frontDoor,
  garage,
  bedroom,
  bathroom,
  basement,
  yard,
};

/**
 * Add the Decor_Set of a room to its structure PartSet (Requirements 1, 2) and return the floor
 * footprints of its Clutter items (for tests of the family's clear zone, Requirement 1.5).
 */
export function decorateRoom(room: StageRoomId, b: RoomBox, parts: PartSet, leftDecor?: Decor): readonly Rect[] {
  const d = new Decor(parts, b.min.y);
  ROOM_DECOR[room](d, b, leftDecor ?? d);
  // Soft cobwebs in upper corners (Requirement 4.2) and the wreath on the inside of the front door (4.4).
  for (const [side, size, spider] of COBWEBS[room] ?? []) cobweb(d, b, side, size, spider);
  if (room === "frontDoor") wreath(d, 9.8, 1.6, -4.83, 1);
  return d.items;
}
