// House_3D as a HouseRenderer (showtime task 3.7, design "HouseView controller"): it draws a Scene_State
// through createHouse3D and hands the render counters back after every rendered frame. It is loaded
// only by dynamic import() from src/ui/components/house-view.ts, so it lands in the Three_Chunk.
// It holds no game rules: every value it shows comes from the Scene_State it is given.
import type { SurvivorLook } from "../../model/look.ts";
import { defaultSurvivorLook } from "../../model/look.ts";
import { isSurvivorType } from "../../sim/scene.ts";
import type { SceneState } from "../../sim/scene.ts";
import type { HouseRenderer, RenderCounters, RenderExtras } from "../components/house-view.ts";
import { createHouse3D } from "./house3d.ts";
import type { House3D, House3DCounters } from "./house3d.ts";
import type { QualityController } from "../quality-controller.ts";
import type { Pick, PickSpot } from "./picking.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";

export interface ThreeRendererOptions {
  /** The Scene_State to show from the first frame. */
  readonly initial: SceneState;
  /** The page session's Quality_Controller (Requirement 56). */
  readonly quality: QualityController;
  /** After every rendered frame. */
  readonly onFrame: (counters: House3DCounters) => void;
  readonly onContextLost: () => void;
  /** Once per Lightning_Flash, for the Soundtrack. */
  readonly onLightning?: () => void;
  /** A tap on a room or Search_Spot of the 3D_Canvas (Requirement 45.10). */
  readonly onPick?: (pick: Pick) => void;
}

export interface ThreeRenderer extends HouseRenderer {
  readonly kind: "3d";
  /** The running House_3D, or null before `mount` and after `unmount`. */
  readonly house: House3D | null;
  /** One Lightning_Flash event (1 or 2 flashes); nothing under reduced motion. */
  triggerLightning(): void;
}

/** The look House_3D shows for its one Survivor: the first Survivor of the Scene_State. Lane E's figures take all of them. */
function firstLook(scene: SceneState): SurvivorLook {
  for (const a of scene.avatars) if (isSurvivorType(a.type) && "skinTone" in a.look) return a.look;
  return defaultSurvivorLook("survivor", "adult");
}

export function createThreeRenderer(options: ThreeRendererOptions): ThreeRenderer {
  let house: House3D | null = null;
  let last: House3DCounters | null = null;
  let scene = options.initial;
  /** Counts mounts, so a frame callback of a disposed House_3D is ignored. */
  let generation = 0;
  let pickRooms: readonly StageRoomId[] = [];
  let pickSpots: readonly PickSpot[] = [];

  function apply(next: SceneState): void {
    scene = next;
    if (house === null) return;
    house.setRoom(next.room);
    house.setFigures(next.avatars, next.wick.expression);
    const lightsOut = next.lights === "off";
    if (house.lightsOut !== lightsOut) house.setLightsOut(lightsOut);
    const flashlight = next.flashlight === "on";
    if (house.flashlight !== flashlight) house.setFlashlight(flashlight);
    const raining = next.weather.some((w) => w.includes("rain"));
    if (raining && !house.raining) house.startRain();
    else if (!raining && house.raining) house.stopRain();
  }

  return {
    kind: "3d",
    get house() {
      return house;
    },
    mount(panel) {
      if (house !== null) return;
      const gen = ++generation;
      const created = createHouse3D(panel, {
        look: firstLook(scene),
        room: scene.room,
        quality: options.quality,
        onFrame: (c) => {
          if (generation !== gen) return;
          last = c;
          options.onFrame(c);
        },
        onContextLost: options.onContextLost,
        ...(options.onPick ? { onPick: options.onPick } : {}),
        ...(options.onLightning ? { onLightning: options.onLightning } : {}),
      });
      house = created;
      created.setPickTargets(pickRooms, pickSpots);
      apply(scene);
    },
    moveTo(panel) {
      house?.moveTo(panel);
    },
    setState: apply,
    setPickTargets(rooms, spots) {
      pickRooms = rooms;
      pickSpots = spots;
      house?.setPickTargets(rooms, spots);
    },
    setVisible(on) {
      house?.setScreenVisible(on);
    },
    counters(): RenderCounters {
      const c = last;
      return c === null ? { frames: 0, drawCalls: 0, triangles: 0, dpr: 1 } : { frames: c.frames, drawCalls: c.drawCalls, triangles: c.triangles, dpr: c.dpr };
    },
    extras(): RenderExtras | null {
      return last === null ? null : { particles: last.particles, lightningFlashes: last.lightningFlashes, shadowMap: last.shadowMap, batX: last.batX };
    },
    triggerLightning() {
      house?.triggerLightning();
    },
    setView(view) {
      house?.setView(view);
    },
    unmount() {
      generation++;
      house?.dispose();
      house = null;
      last = null;
    },
    dispose() {
      generation++;
      house?.dispose();
      house = null;
      last = null;
    },
  };
}
