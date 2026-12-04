// Assembles the House_3D scene without a renderer: the dollhouse, the family (one Survivor and
// Wick), the lights, the rain and the sky state. It touches no DOM, so its structure and budgets
// can be checked in Node; house3d.ts adds the WebGLRenderer, the loop and the API.
import { Color, Group, Mesh, MeshBasicMaterial, Scene, Vector3 } from "three";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { BASE_YAW_DEG } from "../../sim/camera.ts";
import { cutawayFor, roomBox } from "../../sim/house-layout.ts";
import type { Cutaway, Vec3 } from "../../sim/house-layout.ts";
import type { SurvivorLook } from "../../model/look.ts";
import { buildSurvivor } from "./avatar3d.ts";
import type { SurvivorFigure } from "./avatar3d.ts";
import { AVATAR_OFFSET_X, BACK_Z, FLASHLIGHT_HEIGHT, WICK_FLOAT_Y, WICK_OFFSET_X } from "./constants.ts";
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
import type { WickFigure } from "./wick3d.ts";
import { skyToken, stageMark } from "./kit-math.ts";
import { lightningLook } from "../../sim/lightning.ts";

export interface HouseScene {
  readonly scene: Scene;
  readonly kit: Kit;
  readonly house: HouseBuild;
  readonly lights: HouseLights;
  readonly family: Group;
  readonly avatar: SurvivorFigure;
  readonly wick: WickFigure;
  readonly rain: Rain;
  readonly lightning: LightningFlash;
  /** Move the family (Survivor and Wick) to a floor position. */
  setFamilyPosition(p: Vec3): void;
  /** Aim the flashlight from the family into a room's back half (Requirement 44.5). */
  aimFlashlight(on: boolean, room: StageRoomId): void;
  setLightsOut(out: boolean): void;
  /**
   * Lift the floor above and the right partition off the focused rooms (both ends of a pan), so
   * the three-quarter camera sees into them.
   */
  setCutaway(focus: readonly StageRoomId[]): void;
  /** Rooms lifted away by the cutaway now. */
  readonly liftedRooms: readonly StageRoomId[];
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
  const avatar = buildSurvivor(options.look, kit, "survivor");
  avatar.group.position.set(AVATAR_OFFSET_X, 0, 0);
  const wick = buildWick(kit, "wick");
  wick.group.position.set(WICK_OFFSET_X, WICK_FLOAT_Y, 0);
  family.add(avatar.group, wick.group);
  scene.add(family);

  const lights = createLights(scene, palette, house.warmLights, options.viewportWidth, 1);
  const rain = createRain(materials);
  scene.add(rain.mesh);
  const lightning = createLightningFlash(options.seed);

  let stormy = false;
  let level = 0;
  // The lamps of a lifted room keep their light (Requirement 44.3 lights every lamp until lights out).
  let cut: Cutaway = cutawayFor([options.room]);
  let cutKey = "";
  const setCutaway = (focus: readonly StageRoomId[]): void => {
    const key = [...focus].sort().join(" ");
    if (key === cutKey) return;
    cutKey = key;
    cut = cutawayFor(focus);
    for (const [room, group] of house.rooms) group.visible = !cut.rooms.includes(room);
    for (const [room, parts] of house.leftWalls) for (const part of parts) part.visible = !cut.walls.includes(room);
    house.roof.visible = !cut.roof;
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
    avatar,
    wick,
    rain,
    lightning,
    setFamilyPosition,
    aimFlashlight(on, room) {
      const b = roomBox(room);
      from.set(family.position.x, family.position.y + FLASHLIGHT_HEIGHT, family.position.z + 0.3);
      to.set((b.min.x + b.max.x) / 2, b.min.y + 0.8, BACK_Z + 1.2);
      lights.setFlashlight(on, from, to);
    },
    setCutaway,
    get liftedRooms() {
      return cut.rooms;
    },
    setLightsOut(out) {
      lights.setWarmLightsOn(!out);
      materials.setWindowsLit(!out);
      materials.setWarmLightsOn(!out);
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
