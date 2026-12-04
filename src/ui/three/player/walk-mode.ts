// Walk_Mode (third-person spec, Requirements 8 to 13): the player walks one Family_Avatar through
// House_3D in third person. Optional fun on top of the DOM game: every room and Search_Spot keeps its
// DOM button, the 3D_Canvas stays aria-hidden, the Walk_Surface takes the keys, and room changes and
// Near_Spots are announced once each. The walk runs inside the host's single frame loop and asks for
// frames only while something moves; under reduced motion every change happens at once.
//
//   const walk = createWalkMode(house.walkHost(), { spots, startRoom: "kitchen", onSearch, onRoomChange });
//   walk.dispose();
import { Group, Vector2, Vector3 } from "three";
import type { Mesh, Object3D } from "three";
import type { StageRoomId } from "../../../data/loaders/room-map.loader.ts";
import { hasString, t } from "../../../i18n/index.ts";
import { IDLE_PAUSE_MS, damp } from "../../../sim/animation.ts";
import type { ReactionId } from "../../../sim/animation.ts";
import {
  NAV_GRID,
  createWalker,
  findPath,
  FLOOR_SURFACE,
  floorY,
  footfallsAt,
  nearSpot,
  nearestWalkable,
  placeWalker,
  portalArrival,
  portalAt,
  roomAt,
  spotPosition,
  stageMarkOf,
  stepOnce,
  stepWalker,
} from "../../../sim/navigation.ts";
import type { FloorPoint, NavPoint, PlacedSpot, Portal, Walker, WalkInput } from "../../../sim/navigation.ts";
import { WallLifter, YAW_NUDGE_DEG, nearbyExitWalls, zoneAt } from "../../../sim/walk-camera.ts";
import { createCompanion, greetPose, stepCompanion } from "../../../sim/companions.ts";
import type { Companion } from "../../../sim/companions.ts";
import { softMesh } from "../art/soft.ts";
import type { CameraZone } from "../../../sim/walk-camera.ts";
import { ROOM_BOXES } from "../../../sim/house-layout.ts";
import { TALK_MS, clampToBounds, spinAt, wickOffset, wickYaw } from "../../../sim/wick-flight.ts";
import { playFootstep } from "../../audio/index.ts";
import { announce } from "../../live-region.ts";
import type { SurvivorFigure } from "../avatar3d.ts";
import { FigureAnimator } from "../characters/animator.ts";
import type { AnimatedFigure } from "../characters/animator.ts";
import type { GhostFigure } from "../characters/ghost.ts";
import type { CharacterFigure } from "../characters/survivor.ts";
import type { WickFigure } from "../wick3d.ts";
import { FOLLOW_YAW_DEG, SETTLE_EPSILON } from "./constants.ts";
import { FollowCamera } from "./follow-camera.ts";
import { WalkMarkers } from "./markers.ts";
import type { WalkHost } from "./walk-host.ts";
import { createGamepadInput } from "./gamepad-input.ts";
import { WalkSurface, pauseOpen } from "./walk-surface.ts";

export type { WalkHost } from "./walk-host.ts";

export interface WalkSpot {
  /** Search_Spot id, e.g. "pantry". */
  readonly id: string;
  readonly room: StageRoomId;
  /** Optional floor position; by default the spot's anchor of src/sim/navigation.ts. */
  readonly at?: FloorPoint;
}

export interface WalkModeOptions {
  readonly spots: readonly WalkSpot[];
  readonly startRoom: StageRoomId;
  /** The same action as the spot's DOM button. Called once per search. */
  readonly onSearch: (spotId: string) => void;
  readonly onRoomChange?: (roomId: StageRoomId) => void;
  /** The spot's name for the visible line and the announcements (default: `walk.spot.<id>`, else the id). */
  readonly spotName?: (spotId: string) => string;
  /** The Scene_Mirror (default: #scene-mirror). */
  readonly mirror?: HTMLElement | null;
  /** The figure to walk (default: the host's avatar). */
  readonly player?: SurvivorFigure;
}

export interface WalkMode {
  readonly room: StageRoomId;
  readonly nearSpot: string | null;
  readonly position: NavPoint;
  /** Move the Player to a room's stage mark: a Floor_Fade, or a cut under reduced motion. */
  goToRoom(room: StageRoomId): void;
  /** Play an Avatar_Reaction on the Player (and a matching one on Wick). */
  react(reaction: ReactionId): void;
  dispose(): void;
}

const hasRig = (f: SurvivorFigure | WickFigure): f is CharacterFigure | GhostFigure => "rig" in f;
const WICK_REACTION: Readonly<Record<ReactionId, ReactionId>> = { idle: "idle", cheer: "cheer", celebrate: "cheer", wince: "wince", shrug: "wince", zombified: "idle" };
const MIRROR_KEYS = ["playerRoom", "playerLevel", "playerX", "playerZ", "nearSpot", "cameraZone", "cameraNudge", "cameraYaw"] as const;
/** A tap within this many CSS pixels of a spot marker's ring or orb taps the spot. */
const SPOT_TAP_PX = 36;
/** How tightly Wick follows his flight goal, per second (maneuvers need more than the old plain follow). */
const WICK_FLY_DAMPING = 7;
/** How far inside the walls of a room the watched floor and upper corners sit, world units. */
const INTERIOR_INSET = 0.35;
/** Floor shadow discs: at most this many companions get one (every disc is a draw call). */
const MAX_COMPANION_BLOBS = 5;
const BLOB_Y = 0.035;

/** One household member or pet that lives in the house on its own while the Player walks. */
interface Companion3D {
  readonly animator: FigureAnimator;
  readonly group: Group;
  readonly parent: Object3D | null;
  readonly position: Vector3;
  readonly rotationY: number;
  state: Companion;
}

export function createWalkMode(host: WalkHost, options: WalkModeOptions): WalkMode {
  if (host.cameraClaimed) throw new Error("Walk_Mode: the host camera is already claimed");
  const view = host.view;
  const mirror = options.mirror === undefined ? document.getElementById("scene-mirror") : options.mirror;
  const spotName = options.spotName ?? ((id: string) => (hasString(`walk.spot.${id}`) ? t(`walk.spot.${id}`) : id));
  const roomName = (room: StageRoomId): string => t(`stage.room.${room}`);

  const spots: PlacedSpot[] = [];
  for (const s of options.spots) {
    const placed = spotPosition(NAV_GRID, s);
    if (placed) spots.push(placed);
    else console.warn(`Walk_Mode: no walkable place for the spot ${s.id} in the ${s.room}`);
  }

  // ---- Take over the family, Wick and the camera; remember how to give them back ----
  const player = options.player ?? view.avatar;
  const family = view.family;
  const saved = { familyYaw: family.rotation.y, avatar: player.group.position.clone(), wickParent: view.wick.group.parent, wick: view.wick.group.position.clone() };
  host.claimCamera(true);
  player.group.position.set(0, 0, 0);
  const wickCarrier = new Group();
  wickCarrier.name = "walk:wick-carrier";
  view.scene.add(wickCarrier);
  wickCarrier.add(view.wick.group);
  view.wick.group.position.set(0, 0, 0);
  const playerAnim = hasRig(player) && "seated" in player ? new FigureAnimator({ kind: "survivor", figure: player }, 0x51) : null;
  // The Player's own figure stands in the scene, not in the family group, so it turns around its own
  // center. The other members and pets leave the group too and live in the house on their own.
  const cast = new Group();
  cast.name = "walk:cast";
  view.scene.add(cast);
  const playerParent: Object3D | null = player.group.parent;
  const playerSavedYaw = player.group.rotation.y;
  const blobs: Mesh[] = [];
  const addBlob = (group: Group, r: number): void => {
    const blob = softMesh(view.kit, "walk:blob", "soft", "scene-outline", [{ r, at: [0, BLOB_Y, 0], alpha: 0.55, stretch: [1, 0.85] }]);
    blobs.push(blob);
    group.add(blob);
  };
  const hiddenBlobs: Object3D[] = [];
  for (const child of family.children) {
    if (child.name.startsWith("family:blob-shadow") && child.visible) {
      child.visible = false;
      hiddenBlobs.push(child);
    }
  }
  const companions: Companion3D[] = [];
  const wickFig = view.wick;
  const wickAnim = hasRig(wickFig) && "hem" in wickFig ? new FigureAnimator({ kind: "ghost", figure: wickFig }, 0x77) : null;

  const start = nearestWalkable(NAV_GRID, stageMarkOf(options.startRoom), 2) ?? stageMarkOf(options.startRoom);
  let walker: Walker = createWalker(start, 0);
  let room: StageRoomId = roomAt(walker.level, walker.x, walker.z) ?? options.startRoom;
  let near: string | null = null;
  let onPad = portalAt(walker) !== null;
  let pendingSearch: string | null = null;
  let transitioning = false;
  let zone: CameraZone | null = null;
  let nudge: -1 | 0 | 1 = 0;
  let mirrorYaw = 0;
  let footfalls = 0;
  let talkUntil = -Infinity;
  let spinStart = -Infinity;
  let disposed = false;
  let lastInput = performance.now();
  let ambientTime = 0;
  let lastNow = performance.now();
  let alive = true;

  cast.add(player.group);
  addBlob(player.group, 0.46);
  const crew = host.creatorCrew?.();
  family.updateWorldMatrix(true, false);
  (crew?.figures ?? []).forEach((fig, i) => {
    if (fig.figure.group === player.group) return;
    const group = fig.figure.group;
    const world = group.getWorldPosition(new Vector3());
    const at = nearestWalkable(NAV_GRID, { level: start.level, x: world.x, z: world.z }, 2) ?? start;
    const target: AnimatedFigure = fig.kind === "pet" ? { kind: "pet", figure: fig.figure } : { kind: "survivor", figure: fig.figure };
    const item: Companion3D = {
      animator: new FigureAnimator(target, 0xc0de + i * 977),
      group,
      parent: group.parent,
      position: group.position.clone(),
      rotationY: group.rotation.y,
      state: createCompanion(at, 0xc0de + i * 977, performance.now()),
    };
    cast.add(group);
    group.position.set(at.x, floorY(at.level), at.z);
    group.rotation.y = 0;
    if (companions.length < MAX_COMPANION_BLOBS) addBlob(group, fig.kind === "pet" ? 0.3 : 0.42);
    companions.push(item);
  });

  const markers = new WalkMarkers(view.kit, spots, NAV_GRID.portals);
  view.scene.add(markers.group);
  const follow = new FollowCamera(host.camera);
  const lifter = new WallLifter();
  const surface = new WalkSurface(host.panel, {
    onKeys: () => wake(),
    onStep: (input) => stepReduced(input),
    onSearch: () => search(),
    onNudge: (dir) => nudgeBy(dir),
    onTap: (x, y) => tap(x, y),
  });

  /** One reduced-motion step in the key direction (no walk blend). */
  function stepReduced(input: { dx: -1 | 0 | 1; dz: -1 | 0 | 1 }): void {
    if (host.reducedMotion() && !transitioning && !pauseOpen()) {
      lastInput = performance.now();
      walker = stepOnce(walker, input);
      afterMove();
      stepSounds();
      host.invalidate();
    }
  }
  /** Turn the view one notch (Q and E, the shoulder buttons, the right stick). */
  function nudgeBy(dir: -1 | 1): void {
    if (pauseOpen()) return;
    nudge = Math.max(-1, Math.min(1, nudge + dir)) as -1 | 0 | 1;
    lastInput = performance.now();
    writeMirror();
    wake();
  }

  // Controller: A searches, B closes the open popup (Escape), the left stick or d-pad walks, the right stick or shoulders turn the view.
  let padDx = 0;
  let padDz = 0;
  const pad = createGamepadInput({
    onPoll: (o) => {
      const dialog = document.querySelector("[role=\"dialog\"],[aria-modal=\"true\"]") !== null;
      // A popup has the controller: the Player stands still until it closes.
      surface.setPad(dialog ? 0 : o.dx, dialog ? 0 : o.dz, o.run);
      const changed = o.dx !== padDx || o.dz !== padDz;
      padDx = o.dx;
      padDz = o.dz;
      if (changed && (o.dx !== 0 || o.dz !== 0) && !dialog) {
        if (reduced()) stepReduced({ dx: o.dx, dz: o.dz });
        else wake();
      }
      if (o.close && dialog) (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
      else if (o.search && !dialog) search();
      if (o.nudge !== 0 && !dialog) nudgeBy(o.nudge);
    },
    onLost: () => {
      padDx = 0;
      padDz = 0;
      surface.setPad(0, 0, false);
    },
  });

  const reduced = (): boolean => host.reducedMotion();
  const pos3 = (): Vector3 => new Vector3(walker.x, floorY(walker.level), walker.z);
  const yaw = (FOLLOW_YAW_DEG * Math.PI) / 180;

  /**
   * Where Wick floats: beside the Player on the right of the picture and a little further from the
   * camera, so Wick never hides the Player whichever way the Player faces.
   */
  function wickGoal(now: number): Vector3 {
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    // Wick floats at his slot, or flies a maneuver, kept inside the room (round 3 Requirement 26).
    const o = wickOffset(ambientTime, 0x77, reduced());
    const b = ROOM_BOXES[room];
    const at = clampToBounds(walker.x + rx * o.r + fx * o.f, walker.z + rz * o.r + fz * o.f, { x0: b.min.x + 0.3, x1: b.max.x - 0.3, z0: b.min.z + 0.3, z1: Math.min(b.max.z, 0) - 0.3 });
    const spin = reduced() ? null : spinAt(now - spinStart);
    return new Vector3(at.x, floorY(walker.level) + o.u + (spin?.rise ?? 0), at.z);
  }

  function writeMirror(): void {
    if (!mirror || disposed) return;
    mirror.dataset["walk"] = "on";
    mirror.dataset["playerRoom"] = room;
    mirror.dataset["playerLevel"] = walker.level;
    mirror.dataset["playerX"] = walker.x.toFixed(2);
    mirror.dataset["playerZ"] = walker.z.toFixed(2);
    mirror.dataset["nearSpot"] = near ?? "";
    mirror.dataset["cameraZone"] = zone?.id ?? "";
    mirror.dataset["cameraNudge"] = String(nudge);
    mirrorYaw = Math.round(follow.yawDeg);
    mirror.dataset["cameraYaw"] = String(mirrorYaw);
  }

  /** One footstep sound per footfall, on the floor of the room the Player is in (Lane F request). */
  function stepSounds(): void {
    const n = footfallsAt(walker.distance);
    if (n > footfalls) playFootstep(FLOOR_SURFACE[room]);
    footfalls = n;
  }

  /** Everything that follows a change of the Player's position: Portals, room, Near_Spot, mirror. */
  function afterMove(): void {
    const pad = portalAt(walker);
    if (pad && !onPad && !transitioning) void takePortal(pad.portal, pad.end);
    onPad = pad !== null;
    const r = roomAt(walker.level, walker.x, walker.z);
    if (r !== null && r !== room) {
      room = r;
      announce(t("walk.announce.room", { room: roomName(r) }));
      options.onRoomChange?.(r);
    }
    const n = nearSpot(spots, walker);
    if (n !== near) {
      near = n;
      surface.setResult(null);
      const prompt = n === null ? null : spotName(n).toLowerCase();
      surface.setNear(prompt === null ? null : t("walk.near", { spot: prompt }));
      if (prompt !== null) announce(t("walk.announce.near", { spot: prompt }));
    }
    if (pendingSearch !== null && walker.path.length === 0) {
      const wanted = pendingSearch;
      pendingSearch = null;
      if (near === wanted) searched(wanted);
    }
    writeMirror();
  }

  /** Place the figures, the camera, the cutaway, the flashlight and the markers for this frame. */
  function place(now: number, dt: number, snap: boolean): boolean {
    const r = reduced();
    const ambient = !r && now - lastInput < IDLE_PAUSE_MS;
    if (ambient) ambientTime += dt;
    playerAnim?.update(now, { distance: walker.distance, walkAmount: r ? 0 : walker.speed, reduced: r, ambientTime });
    wickAnim?.update(now, { reduced: r, ambientTime });
    // The rest of the family group (rain's anchor, the flashlight) follows the Player's place; only the Player's figure turns.
    family.position.set(walker.x, floorY(walker.level), walker.z);
    player.group.position.set(walker.x, floorY(walker.level), walker.z);
    player.group.rotation.y = walker.heading;
    for (const c of companions) {
      const hop = r ? null : greetPose(now - c.state.greetStartMs);
      c.group.position.set(c.state.x, floorY(c.state.level) + (hop?.lift ?? 0), c.state.z);
      c.group.rotation.y = c.state.heading + (hop?.wiggle ?? 0);
      c.animator.update(now, { distance: c.state.distance, walkAmount: r ? 0 : c.state.speed, reduced: r, ambientTime });
    }
    const goal = wickGoal(now);
    const before = wickCarrier.position.clone();
    let wickGap = 0;
    if (snap || r) wickCarrier.position.copy(goal);
    else {
      wickCarrier.position.set(damp(wickCarrier.position.x, goal.x, WICK_FLY_DAMPING, dt), damp(wickCarrier.position.y, goal.y, WICK_FLY_DAMPING, dt), damp(wickCarrier.position.z, goal.z, WICK_FLY_DAMPING, dt));
      wickGap = wickCarrier.position.distanceTo(goal);
    }
    if (r) wickCarrier.rotation.y = yaw;
    else {
      const seconds = Math.max(dt, 1) / 1000;
      const face = wickYaw((wickCarrier.position.x - before.x) / seconds, (wickCarrier.position.z - before.z) / seconds, walker.x - wickCarrier.position.x, walker.z - wickCarrier.position.z, now < talkUntil, yaw);
      const spin = spinAt(now - spinStart);
      const want = face + (spin?.yaw ?? 0);
      const diff = Math.atan2(Math.sin(want - wickCarrier.rotation.y), Math.cos(want - wickCarrier.rotation.y));
      wickCarrier.rotation.y += snap ? diff : diff * (1 - Math.exp((-10 * dt) / 1000));
    }
    const aspect = host.camera.aspect;
    // The Camera_Zone is now only the nearest side of the room (for the mirror and the nudge reset); the camera follows continuously.
    const here = zoneAt(room, walker.x, zone);
    if (zone !== null && here.room !== zone.room) nudge = 0;
    const changed = zone === null || here.id !== zone.id;
    zone = here;
    if (r) follow.cutToRoom(room, snap);
    else follow.followRoom(room, walker.x, nudge * YAW_NUDGE_DEG, dt, snap);
    if (changed || (!r && Math.round(follow.yawDeg) !== mirrorYaw)) writeMirror();    sightline(aspect);
    if (view.lights.flashlight.intensity > 0) view.aimFlashlight(room);
    markers.update(walker.level, near, now, r, room);
    const busy = walker.speed > 0 || walker.path.length > 0 || surface.held().dx !== 0 || surface.held().dz !== 0;
    const reacting = (playerAnim?.reacting(now) ?? false) || (wickAnim?.reacting(now) ?? false);
    return !r && (busy || companions.length > 0 || follow.moving || wickGap > SETTLE_EPSILON || reacting || transitioning || ambient || spinAt(now - spinStart) !== null);
  }

  /**
   * Hide every wall between the camera and the Player, the floor ahead, the room's spots or the room's
   * inside (so a swung view never looks through an outside wall or a partition), and show the rest again.
   * It runs on every frame the camera moves and allocates nothing.
   */
  function sightline(aspect: number): void {
    const y0 = floorY(walker.level);
    const b = ROOM_BOXES[room];
    lifter.clearPoints();
    lifter.addPoint(walker.x, y0 + 0.1, walker.z);
    lifter.addPoint(walker.x, y0 + 1.5, walker.z);
    lifter.addPoint(walker.x + Math.sin(walker.heading) * 1.2, y0 + 0.2, Math.min(-0.2, walker.z + Math.cos(walker.heading) * 1.2));
    for (const s of spots) if (s.room === room) lifter.addPoint(s.x, y0 + 0.5, s.z);
    // The inside of the room: its four floor corners and its two upper back corners, a little in from the walls.
    const x0 = b.min.x + INTERIOR_INSET;
    const x1 = b.max.x - INTERIOR_INSET;
    const zBack = b.min.z + INTERIOR_INSET;
    const zFront = Math.min(b.max.z, 0) - INTERIOR_INSET;
    lifter.addPoint(x0, y0 + 0.3, zBack);
    lifter.addPoint(x1, y0 + 0.3, zBack);
    lifter.addPoint(x0, y0 + 0.3, zFront);
    lifter.addPoint(x1, y0 + 0.3, zFront);
    lifter.addPoint(x0, y0 + 2, zBack);
    lifter.addPoint(x1, y0 + 2, zBack);
    // Near a doorway out, its wall and door frame stay shown so the way on can be seen.
    lifter.keepVisible(nearbyExitWalls(room, walker.x, walker.z));
    const eye = host.camera.position;
    view.setLiftedWalls(lifter.compute(room, aspect, eye.x, eye.y, eye.z));
  }
  /** A search happened (key, tap or a walk that ended at the spot): the same onSearch as the DOM button, a visible line and one announcement. */
  function searched(id: string): void {
    options.onSearch(id);
    talkUntil = performance.now() + TALK_MS;
    spinStart = performance.now();
    const text = t("walk.found", { spot: spotName(id).toLowerCase() });
    surface.setResult(text);
    announce(text);
  }

  function tick(now: number, dt: number): void {
    if (disposed) return;
    lastNow = now;
    // The pause menu is open: the Player stands still, a half-walked path is dropped.
    if (pauseOpen() && (walker.path.length > 0 || walker.speed > 0)) walker = { ...walker, path: [], speed: 0 };
    if (!transitioning && !reduced() && !pauseOpen()) {
      const before = walker;
      walker = stepWalker(walker, surface.held(), dt, surface.running());
      if (walker.x !== before.x || walker.z !== before.z || walker.path.length !== before.path.length) afterMove();
      stepSounds();
      if (surface.held().dx !== 0 || surface.held().dz !== 0 || walker.path.length > 0) lastInput = now;
    }
    if (!reduced() && !pauseOpen()) {
      const me: NavPoint = { level: walker.level, x: walker.x, z: walker.z };
      for (const c of companions) {
        const was = c.state.phase;
        c.state = stepCompanion(c.state, dt, now, me);
        if (was !== "greet" && c.state.phase === "greet") c.animator.react("cheer", now);
      }
    }
    host.running(place(now, dt, false));
  }

  /** Something happened: keep frames coming (full motion) or draw once (reduced motion). */
  function wake(): void {
    lastInput = performance.now();
    if (reduced()) host.invalidate();
    else host.running(true);
  }

  async function jump(to: NavPoint, fade: boolean): Promise<void> {
    transitioning = true;
    walker = { ...walker, path: [] };
    pendingSearch = null;
    wake();
    if (fade && !reduced()) await surface.fadeTo(true, false);
    if (disposed) return;
    // Arrive facing the viewer, so the face is the first thing the player sees.
    walker = { ...placeWalker(walker, to), heading: 0 };
    onPad = portalAt(walker) !== null;
    afterMove();
    place(performance.now(), 16, true);
    host.invalidate();
    if (fade && !reduced()) await surface.fadeTo(false, false);
    transitioning = false;
    wake();
  }

  function takePortal(portal: Portal, end: 0 | 1): Promise<void> {
    return jump(portalArrival(portal, end), true);
  }

  function search(): void {
    if (pauseOpen()) return;
    lastInput = performance.now();
    if (near !== null) {
      searched(near);
      wake();
    }
  }

  const ndc = new Vector2();
  function tap(clientX: number, clientY: number): void {
    if (transitioning || pauseOpen()) return;
    lastInput = performance.now();
    const rect = host.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    // A spot marker near the tap (its ring on the floor or its orb above it) is the target first.
    const y0 = floorY(walker.level);
    let tapped: string | null = null;
    let best = SPOT_TAP_PX;
    for (const s of spots) {
      if (s.level !== walker.level) continue;
      for (const h of [0, 0.95]) {
        const p = new Vector3(s.x, y0 + h, s.z).project(host.camera);
        const sx = rect.left + ((p.x + 1) / 2) * rect.width;
        const sy = rect.top + ((1 - p.y) / 2) * rect.height;
        const d = Math.hypot(sx - clientX, sy - clientY);
        if (p.z < 1 && d < best) {
          best = d;
          tapped = s.id;
        }
      }
    }
    if (tapped !== null && tapped === near) {
      searched(tapped);
      wake();
      return;
    }
    let target: NavPoint | null;
    if (tapped !== null) {
      const s = spots.find((q) => q.id === tapped);
      target = s ? { level: s.level, x: s.x, z: s.z } : null;
    } else {
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      const origin = host.camera.position.clone();
      const dir = new Vector3(ndc.x, ndc.y, 0.5).unproject(host.camera).sub(origin).normalize();
      if (dir.y >= -1e-6) return;
      const k = (y0 - origin.y) / dir.y;
      target = nearestWalkable(NAV_GRID, { level: walker.level, x: origin.x + dir.x * k, z: origin.z + dir.z * k }, 1);
    }
    if (target === null) return;
    const path = findPath(NAV_GRID, walker, target);
    if (path === null) return;
    pendingSearch = tapped;
    if (reduced()) {
      walker = placeWalker(walker, target);
      afterMove();
      host.invalidate();
      return;
    }
    walker = { ...walker, path: path.slice(1).map((p) => ({ x: p.x, z: p.z })) };
    wake();
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    alive = false;
    host.setTick(null);
    host.setFocusHandler(null);
    host.running(false);
    pad.dispose();
    surface.dispose();
    markers.dispose();
    playerAnim?.react("idle", -1e9);
    playerAnim?.update(lastNow, { reduced: true });
    wickAnim?.react("idle", -1e9);
    wickAnim?.update(lastNow, { reduced: true });
    family.rotation.y = saved.familyYaw;
    for (const c of companions) {
      c.animator.react("idle", -1e9);
      c.animator.update(lastNow, { reduced: true });
      (c.parent ?? family).add(c.group);
      c.group.position.copy(c.position);
      c.group.rotation.y = c.rotationY;
    }
    for (const blob of blobs) {
      blob.removeFromParent();
      blob.geometry.dispose();
    }
    for (const child of hiddenBlobs) child.visible = true;
    cast.removeFromParent();
    (playerParent ?? family).add(player.group);
    player.group.rotation.y = playerSavedYaw;
    player.group.position.copy(saved.avatar);
    const parent: Object3D = saved.wickParent ?? family;
    parent.add(view.wick.group);
    view.wick.group.position.copy(saved.wick);
    wickCarrier.removeFromParent();
    if (mirror) {
      mirror.dataset["walk"] = "off";
      for (const k of MIRROR_KEYS) delete mirror.dataset[k];
    }
    host.claimCamera(false);
  }

  host.setTick(tick);
  host.setFocusHandler((r) => {
    if (alive) void jump(nearestWalkable(NAV_GRID, stageMarkOf(r), 2) ?? stageMarkOf(r), true);
  });
  host.onDispose(dispose);
  afterMove();
  place(performance.now(), 16, true);
  host.invalidate();
  wake();

  return {
    get room() {
      return room;
    },
    get nearSpot() {
      return near;
    },
    get position() {
      return { level: walker.level, x: walker.x, z: walker.z };
    },
    goToRoom(r) {
      if (!alive) return;
      void jump(nearestWalkable(NAV_GRID, stageMarkOf(r), 2) ?? stageMarkOf(r), true);
    },
    react(reaction) {
      const now = performance.now();
      playerAnim?.react(reaction, now);
      wickAnim?.react(WICK_REACTION[reaction], now);
      talkUntil = now + TALK_MS;
      wake();
    },
    dispose,
  };
}

/** The input type of the Walk_Surface, re-exported for hosts that drive Walk_Mode in tests. */
export type { WalkInput };
