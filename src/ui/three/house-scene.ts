// Assembles the House_3D scene without a renderer: the dollhouse, the family (one Survivor and
// Wick), the lights, the rain and the sky state. It touches no DOM, so its structure and budgets
// can be checked in Node; house3d.ts adds the WebGLRenderer, the loop and the API.
import { Color, Group, Mesh, MeshBasicMaterial, Scene, Vector3 } from "three";
import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { BASE_YAW_DEG } from "../../sim/camera.ts";
import { LIFTABLE_WALLS, cutawayForRooms, floorWallId, roomBox } from "../../sim/house-layout.ts";
import type { LiftableWallId, Vec3 } from "../../sim/house-layout.ts";

/** Aspect used when a caller gives none (the 1280 by 800 proof panel is about this wide). */
const DEFAULT_ASPECT = 16 / 10;
import type { SurvivorLook } from "../../model/look.ts";
import { buildSurvivor } from "./avatar3d.ts";
import type { SurvivorFigure } from "./avatar3d.ts";
import type { LightingState } from "../../sim/lighting.ts";
import { AVATAR_OFFSET_X, BACK_Z, FLASHLIGHT_FORWARD, FLASHLIGHT_HEIGHT, FLASHLIGHT_TARGET_BACK, FLASHLIGHT_WALL_HEIGHT, FLASHLIGHT_WALL_ROOMS, WICK_FLOAT_Y, WICK_OFFSET_X } from "./constants.ts";
import { createLights } from "./lights.ts";
import type { HouseLights } from "./lights.ts";
import { MaterialCache } from "./materials.ts";
import { buildHouse, describeHouse } from "./scene-graph.ts";
import type { HouseBuild, SceneDescription } from "./scene-graph.ts";
import type { Kit } from "./primitives.ts";
import { createPalette } from "./tokens.ts";
import type { TokenSource } from "./tokens.ts";
import { createRain, createLightningFlash } from "./weather3d.ts";
import type { LightningFlash, Rain } from "./weather3d.ts";
import { buildWick } from "./wick3d.ts";
import type { GhostFigure } from "./wick3d.ts";
import { skyToken, stageMark } from "./kit-math.ts";
import { lightningLook } from "../../sim/lightning.ts";

export interface HouseScene {
  readonly scene: Scene;
  readonly kit: Kit;
  readonly house: HouseBuild;
  readonly lights: HouseLights;
  readonly family: Group;
  /** The first Survivor's figure (follows `replaceAvatar`). */
  readonly avatar: SurvivorFigure;
  /** Swap the first Survivor's figure for a rebuilt one (showtime task 3.12); disposes the old one. */
  replaceAvatar(next: SurvivorFigure): void;
  readonly wick: GhostFigure;
  readonly rain: Rain;
  readonly lightning: LightningFlash;
  /** Move the family (Survivor and Wick) to a floor position. */
  setFamilyPosition(p: Vec3): void;
  /**
   * Aim the flashlight and the Flashlight_Beam from the family's hand height at the target on the
   * room's floor (Requirements 44.5, 44.16).
   */
  aimFlashlight(room: StageRoomId): void;
  /** Apply a Lighting_State: lights, window panes, lamp shades and flames (Requirements 44.3, 44.4, 44.14 to 44.16). */
  applyLighting(state: LightingState): void;
  /**
   * Apply the Cutaway of the focused rooms (both ends of a pan) at the Scene_Panel aspect: hide
   * exactly the Lifted_Walls, so the three-quarter camera sees every Prop (Requirement 42.12).
   */
  setCutaway(focus: readonly StageRoomId[], aspect?: number): void;
  /** Hide exactly these Liftable_Walls (Walk_Mode sightline lifts, third-person round 3). The next setCutaway applies its own set again. */
  setLiftedWalls(ids: readonly LiftableWallId[]): void;
  /** Walls drop away and come back over this many ms (0, the default, switches them at once). */
  setWallFade(ms: number): void;
  /** Advance the wall fades by `dtMs`; true while any wall is still moving. */
  tickWalls(dtMs: number): boolean;
  /** True while a wall is between shown and hidden. */
  readonly wallsAnimating: boolean;
  /** Rooms whose floor group (floor, back wall and Props) is lifted away now. */
  readonly liftedRooms: readonly StageRoomId[];
  /** The Lifted_Walls now: sorted Liftable_Wall ids (Requirement 42.16). */
  readonly liftedWalls: readonly LiftableWallId[];
  /** The still stormy sky and fog while it rains, the night sky otherwise. */
  setStormy(stormy: boolean): void;
  /** Lightning level in [0, 1]: the sky, the hemisphere light and the flash light rise together; 0 restores them. */
  setLightning(level: number): void;
  describe(): SceneDescription;
  dispose(): void;
}

export interface HouseSceneOptions {
  readonly tokens: TokenSource;
  readonly look: SurvivorLook;
  readonly room: StageRoomId;
  readonly viewportWidth: number;
  readonly seed: number;
}

export function createHouseScene(options: HouseSceneOptions): HouseScene {
  const palette = createPalette(options.tokens);
  const materials = new MaterialCache(palette);
  const kit: Kit = { palette, materials };
  const scene = new Scene();
  scene.name = "house3d-scene";
  const house = buildHouse(kit);
  scene.add(house.root);

  const family = new Group();
  family.name = "family";
  family.rotation.y = (BASE_YAW_DEG * Math.PI) / 180;
  let avatar: SurvivorFigure = buildSurvivor(options.look, kit, "survivor");
  avatar.group.position.set(AVATAR_OFFSET_X, 0, 0);
  const wick = buildWick(kit, "wick");
  wick.group.position.set(WICK_OFFSET_X, WICK_FLOAT_Y, 0);
  family.add(avatar.group, wick.group);
  // The Blob_Shadow of the art pass stands in for the figures' moonlight shadow. A shadow-casting figure
  // is drawn twice (about 14,000 triangles for a Survivor with a mobility aid and Wick), which with the
  // dressed house passes the 150,000-triangle budget (Requirement 47.2). Merge task 3.41.
  family.traverse((o) => {
    o.castShadow = false;
  });
  scene.add(family);

  const lights = createLights(scene, palette, house.warmLights, options.viewportWidth, 1);
  const rain = createRain(materials);
  scene.add(rain.mesh);
  const lightning = createLightningFlash(options.seed);

  let stormy = false;
  let level = 0;
  // The lamps of a lifted room keep their light (Requirement 44.3 lights every lamp until lights out).
  let lifted: readonly LiftableWallId[] = [];
  let cutKey = "";
  // Wall fades: 0 = shown, 1 = hidden. A wall drops (its height scales to 0 about its base) while it fades.
  let wallFadeMs = 0;
  let wallsMoving = false;
  const wallAmount = new Map<LiftableWallId, number>();
  const wallBase = new Map<LiftableWallId, number>(LIFTABLE_WALLS.map((w) => [w.id, w.box.min.y]));
  const placeWall = (id: LiftableWallId, group: Group, amount: number): void => {
    wallAmount.set(id, amount);
    group.visible = amount < 1;
    if (amount <= 0 || amount >= 1) {
      group.scale.y = 1;
      group.position.y = 0;
    } else {
      group.scale.y = 1 - amount;
      group.position.y = (wallBase.get(id) ?? 0) * amount;
    }
  };
  const applyLifted = (): void => {
    wallsMoving = false;
    for (const [id, group] of house.walls) {
      const hide = lifted.includes(id);
      if (wallFadeMs <= 0) placeWall(id, group, hide ? 1 : 0);
      else {
        const amount = wallAmount.get(id) ?? 0;
        // A hidden wall that is coming back must be drawn again from its first frame.
        if (!hide && amount >= 1) placeWall(id, group, 0.999);
        if ((wallAmount.get(id) ?? 0) !== (hide ? 1 : 0)) wallsMoving = true;
      }
    }
  };
  const tickWalls = (dtMs: number): boolean => {
    if (!wallsMoving) return false;
    const step = wallFadeMs > 0 ? Math.max(0, dtMs) / wallFadeMs : 1;
    let any = false;
    for (const [id, group] of house.walls) {
      const goal = lifted.includes(id) ? 1 : 0;
      const now = wallAmount.get(id) ?? 0;
      if (now === goal) continue;
      const next = goal > now ? Math.min(goal, now + step) : Math.max(goal, now - step);
      placeWall(id, group, next);
      if (next !== goal) any = true;
    }
    wallsMoving = any;
    return any;
  };
  const setCutaway = (focus: readonly StageRoomId[], aspect: number = DEFAULT_ASPECT): void => {
    const key = `${[...focus].sort().join(" ")}@${aspect}`;
    if (key === cutKey) return;
    cutKey = key;
    lifted = cutawayForRooms(focus, aspect);
    // Hide exactly the Lifted_Walls; their windows and Props are children and go with them.
    applyLifted();
  };
  const setLiftedWalls = (ids: readonly LiftableWallId[]): void => {
    const key = `ids:${ids.join(" ")}`;
    if (key === cutKey) return;
    cutKey = key;
    lifted = ids;
    applyLifted();
  };
  setCutaway([options.room]);
  const background = new Color();
  // The sky of the current state (night or stormy), mixed toward --scene-sky-flash by the lightning
  // level; at level 0 it is exactly the current sky again (Requirements 13.7, 13.15).
  const applySky = (): void => {
    const { skyMix } = lightningLook(0, level, false);
    background.copy(palette.color(skyToken(stormy, 0)));
    if (skyMix > 0) background.lerp(palette.color("scene-sky-flash"), skyMix);
    scene.background = background;
    const skyMat = house.sky.material;
    if (skyMat instanceof MeshBasicMaterial) skyMat.color.copy(background);
  };
  applySky();

  const from = new Vector3();
  const to = new Vector3();
  const setFamilyPosition = (p: Vec3): void => {
    family.position.set(p.x, p.y, p.z);
  };
  setFamilyPosition(stageMark(options.room));

  return {
    scene,
    kit,
    house,
    lights,
    family,
    get avatar() {
      return avatar;
    },
    replaceAvatar(next) {
      if (next === avatar) return;
      const old = avatar;
      avatar = next;
      old.group.removeFromParent();
      old.group.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
    },
    wick,
    rain,
    lightning,
    setFamilyPosition,
    aimFlashlight(room) {
      const b = roomBox(room);
      from.set(family.position.x, family.position.y + FLASHLIGHT_HEIGHT, family.position.z - FLASHLIGHT_FORWARD);
      // The floor in front of the back wall, or the back wall where a Prop hides that floor.
      if (FLASHLIGHT_WALL_ROOMS.includes(room)) to.set((b.min.x + b.max.x) / 2, b.min.y + FLASHLIGHT_WALL_HEIGHT, BACK_Z);
      else to.set((b.min.x + b.max.x) / 2, b.min.y, BACK_Z + FLASHLIGHT_TARGET_BACK);
      lights.aim(from, to);
    },
    applyLighting(state) {
      lights.apply(state);
      level = state.lightningLevel;
      applySky();
      materials.setWindowsLit(state.windows === "lit");
      materials.setWarmLightsOn(state.warmLightsOn);
    },
    setCutaway,
    setLiftedWalls,
    setWallFade(ms) {
      wallFadeMs = Math.max(0, ms);
      if (wallFadeMs <= 0) {
        // Under reduced motion every wall jumps to its place at once.
        for (const [id, group] of house.walls) placeWall(id, group, lifted.includes(id) ? 1 : 0);
        wallsMoving = false;
      }
    },
    tickWalls,
    get wallsAnimating() {
      return wallsMoving;
    },
    get liftedRooms() {
      return STAGE_ROOM_IDS.filter((room) => lifted.includes(floorWallId(room)));
    },
    get liftedWalls() {
      return lifted;
    },
    setStormy(on) {
      stormy = on;
      lights.setFogColor(on ? "scene-fog-storm" : "scene-fog-night");
      applySky();
    },
    setLightning(next) {
      level = next;
      lights.setLightning(next);
      applySky();
    },
    describe() {
      return describeHouse(house.root);
    },
    dispose() {
      scene.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
      rain.dispose();
      materials.dispose();
    },
  };
}
