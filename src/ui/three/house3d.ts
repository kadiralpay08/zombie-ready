// House_3D runtime for the 3D_Proof (task 1.13) and, later, the HouseView: one WebGLRenderer and
// one 3D_Canvas, render on demand through the pure Render_Scheduler (no frames while idle,
// Requirement 46.2, 46.3), a Camera_Pan of 600 ms or less between rooms (instant under reduced
// motion), lights out, the flashlight, hurricane rain within the Particle_Budget and one
// Lightning_Flash event. Load this module only through dynamic import() (the Three_Chunk).
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import type { SurvivorLook } from "../../model/look.ts";
import { INITIAL_SCHEDULER, step } from "../../sim/render-scheduler.ts";
import type { SchedulerInput, SchedulerState } from "../../sim/render-scheduler.ts";
import { PARTICLE_BUDGET } from "../../sim/weather.ts";
import { dressScene } from "./art/dress.ts";
import { EXTERIOR_VIEW, heroCameraAt, heroDistance } from "./art/hero-camera.ts";
import type { CameraTarget } from "../../sim/camera.ts";
import { createCameraRig } from "./camera-rig.ts";
import { FOG_FAR, FOG_NEAR } from "./constants.ts";
import { createHouseScene } from "./house-scene.ts";
import type { SceneDescription } from "./scene-graph.ts";
import { familyPosition } from "./kit-math.ts";
import { createRenderer } from "./renderer.ts";
import { cssTokenSource } from "./tokens.ts";

export interface House3DCounters {
  /** Frames rendered since creation (the Frame_Counter). */
  readonly frames: number;
  /** Draw calls and triangles of the last rendered frame, shadow pass included. */
  readonly drawCalls: number;
  readonly triangles: number;
  /** Rain drops drawn in the last frame. */
  readonly particles: number;
  /** The applied pixel ratio. */
  readonly dpr: number;
  /** Lightning_Flash flashes shown since the last triggerLightning(). */
  readonly lightningFlashes: number;
  /** The current view (art pass). */
  readonly view: House3DView;
  /** The Lifted_Walls of the last frame: sorted Liftable_Wall ids (Requirement 42.16). */
  readonly liftedWalls: readonly string[];
}

/**
 * Art-pass views (Requirements 11.4, 13.2): `room` is the showtime Camera_Rig with the Cutaway of
 * the focused room; `hero` follows the Hero_Camera around the whole house (still under reduced
 * motion); `exterior` is the fixed street-side porch view. `hero` and `exterior` lift no room.
 */
export type House3DView = "room" | "hero" | "exterior";

export interface House3DOptions {
  readonly look: SurvivorLook;
  /** Room in focus at start (default: the kitchen). */
  readonly room?: StageRoomId;
  /** Force reduced motion on or off; by default it follows `prefers-reduced-motion`. */
  readonly reducedMotion?: boolean;
  readonly seed?: number;
  readonly onContextLost?: () => void;
  readonly onContextRestored?: () => void;
  /** Called after every rendered frame, so the Scene_Mirror counters can update. */
  readonly onFrame?: (counters: House3DCounters) => void;
  /** Start in this view (default `room`). */
  readonly view?: House3DView;
}

export interface House3D {
  readonly canvas: HTMLCanvasElement;
  readonly room: StageRoomId;
  readonly reducedMotion: boolean;
  readonly lightsOut: boolean;
  readonly flashlight: boolean;
  readonly raining: boolean;
  /** Focus a room: a Camera_Pan of 600 ms or less, or an instant cut under reduced motion. */
  setRoom(room: StageRoomId, animate?: boolean): void;
  /** Lights out: warm point lights off and windows dark (Requirement 44.4); false turns them back on. */
  setLightsOut(on: boolean): void;
  setFlashlight(on: boolean): void;
  /** Hurricane rain and the stormy sky; under reduced motion only the still stormy sky (0 drops). */
  startRain(): void;
  stopRain(): void;
  /** One Lightning_Flash event of 1 or 2 flashes; nothing under reduced motion. */
  triggerLightning(): void;
  readonly view: House3DView;
  /** Switch the view (art pass). Back to `room` restores the room camera and its Cutaway. */
  setView(view: House3DView): void;
  counters(): House3DCounters;
  sceneDescription(): SceneDescription;
  dispose(): void;
}

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const DEFAULT_SEED = 0x2b1d;

/** Create House_3D inside `canvasParent`. Throws if WebGL or a design token is missing. */
export function createHouse3D(canvasParent: HTMLElement, options: House3DOptions): House3D {
  const media = options.reducedMotion === undefined ? window.matchMedia(REDUCED_QUERY) : null;
  let reduced = options.reducedMotion ?? media?.matches ?? false;
  let lost = false;
  let disposed = false;
  let lightsOut = false;
  let flashlightOn = false;
  let raining = false;
  let panning = false;
  let flashing = false;
  let frames = 0;
  let last = { drawCalls: 0, triangles: 0, particles: 0 };
  let sched: SchedulerState = INITIAL_SCHEDULER;
  let raf: number | null = null;
  let viewMode: House3DView = options.view ?? "room";
  let heroStart = performance.now();
  /** Why an Ambient_Loop runs: rain, the Hero_View drift, the Ambient_Decor (art pass). */
  const ambient = new Set<string>();

  const startRoom = options.room ?? "kitchen";
  const view = createHouseScene({ tokens: cssTokenSource(), look: options.look, room: startRoom, viewportWidth: window.innerWidth, seed: options.seed ?? DEFAULT_SEED });
  // Art pass: Blob_Shadow, moonlight aim and Ambient_Decor (art-pass Requirements 3.4, 7.1, 10).
  const art = dressScene(view);
  const handle = createRenderer(canvasParent, {
    onContextLost: () => {
      lost = true;
      cancel();
      options.onContextLost?.();
    },
    onContextRestored: () => options.onContextRestored?.(),
  });
  const { renderer } = handle;
  const first = handle.fit();
  const rig = createCameraRig(startRoom, first.width / first.height);

  const visible = (): boolean => !disposed && !lost && document.visibilityState !== "hidden";
  const ctx = () => ({ reduced, visible: visible() });
  function request(): void {
    if (raf === null && visible()) raf = requestAnimationFrame(onFrame);
  }
  function cancel(): void {
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
  }
  function feed(input: SchedulerInput): void {
    const r = step(sched, input, ctx());
    sched = r.state;
    if (r.requestNext) request();
    else if (input === "hidden") cancel();
  }

  /** Turn one reason for the Ambient_Loop on or off; the scheduler hears only the first on and the last off. */
  function setAmbient(reason: string, on: boolean): void {
    const before = ambient.size > 0;
    if (on) ambient.add(reason);
    else ambient.delete(reason);
    const after = ambient.size > 0;
    if (before !== after) feed(after ? "ambientOn" : "ambientOff");
  }

  const placeCamera = (t: CameraTarget): void => {
    rig.camera.position.set(t.position.x, t.position.y, t.position.z);
    rig.camera.lookAt(t.target.x, t.target.y, t.target.z);
    rig.camera.updateMatrixWorld();
  };

  /** Point the camera for the hero and exterior views; the room view belongs to the Camera_Rig. */
  function applyViewCamera(now: number): void {
    if (viewMode === "hero") placeCamera(heroCameraAt(now - heroStart, rig.camera.aspect, reduced));
    else if (viewMode === "exterior") placeCamera(EXTERIOR_VIEW);
  }

  /** The hero view sits far out, so its fog starts behind the house (art-pass Requirement 11.4). */
  function applyViewFog(): void {
    art.setHero(viewMode === "hero");
    const fog = view.lights.fog;
    if (viewMode === "hero") {
      const d = heroDistance(rig.camera.aspect);
      fog.near = d + 4;
      fog.far = d + 70;
    } else {
      fog.near = FOG_NEAR;
      fog.far = FOG_FAR;
    }
  }

  function counters(): House3DCounters {
    return { frames, ...last, dpr: renderer.getPixelRatio(), lightningFlashes: view.lightning.flashes, view: viewMode, liftedWalls: view.liftedWalls };
  }

  function draw(): void {
    renderer.render(view.scene, rig.camera);
    frames++;
    last = { drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, particles: view.rain.mesh.visible ? view.rain.count : 0 };
    options.onFrame?.(counters());
  }

  /** Family and flashlight follow the camera during a pan. */
  function placeFamily(): void {
    // Both ends of a pan stay uncovered while it runs; the cutaway settles on the new room after.
    // The hero and exterior views show the whole house, so they lift nothing.
    view.setCutaway(viewMode !== "room" ? [] : rig.moving ? [rig.fromRoom, rig.room] : [rig.room], rig.camera.aspect);
    view.setFamilyPosition(familyPosition(rig.fromRoom, rig.room, rig.progress));
    view.aimFlashlight(flashlightOn, rig.room);
  }

  function onFrame(now: number): void {
    raf = null;
    if (panning) {
      rig.update(now);
      placeFamily();
    }
    if (viewMode !== "room") applyViewCamera(now);
    if (flashing) view.setLightning(view.lightning.tick(now, reduced));
    if (raining && view.rain.count > 0) view.rain.update(now, view.family.position);
    const r = step(sched, "frame", ctx());
    sched = r.state;
    if (r.render) draw();
    if (r.requestNext) request();
    if (panning && !rig.moving) {
      panning = false;
      feed("animationEnd");
    }
    if (flashing && !view.lightning.active) {
      flashing = false;
      view.setLightning(0);
      feed("animationEnd");
    }
  }

  /** Size the canvas to the panel within the same frame and redraw, so it never shows blank. */
  function applySize(): void {
    if (disposed || lost) return;
    const { width, height } = handle.fit();
    rig.setAspect(width / height);
    if (!rig.moving) placeFamily();
    applyViewFog();
    applyViewCamera(performance.now());
    view.lights.setShadowSize(window.innerWidth);
    if (raining) view.rain.setCount(reduced ? 0 : PARTICLE_BUDGET(window.innerWidth), window.innerWidth);
    if (visible()) draw();
  }

  const resizeObserver = new ResizeObserver(() => applySize());
  resizeObserver.observe(canvasParent);
  const onWindowResize = (): void => applySize();
  window.addEventListener("resize", onWindowResize);
  const onVisibility = (): void => feed(document.visibilityState === "hidden" ? "hidden" : "visible");
  document.addEventListener("visibilitychange", onVisibility);
  const onMotion = (event: MediaQueryListEvent): void => setReduced(event.matches);
  media?.addEventListener("change", onMotion);

  function setReduced(next: boolean): void {
    if (next === reduced) return;
    reduced = next;
    if (reduced) {
      if (panning) {
        rig.focus(rig.room, false, performance.now());
        placeFamily();
      }
      view.lightning.stop();
    }
    if (raining) view.rain.setCount(reduced ? 0 : PARTICLE_BUDGET(window.innerWidth), window.innerWidth);
    applyViewCamera(performance.now());
    feed(reduced ? "reducedMotionOn" : "reducedMotionOff");
  }

  function setView(next: House3DView): void {
    if (next === viewMode) return;
    const now = performance.now();
    viewMode = next;
    if (next === "hero") heroStart = now;
    if (next === "room") rig.focus(rig.room, false, now);
    if (panning) {
      panning = false;
      feed("animationEnd");
    }
    applyViewFog();
    applyViewCamera(now);
    placeFamily();
    setAmbient("hero", next === "hero");
    feed("invalidate");
  }

  view.setLightsOut(false);
  placeFamily();
  applyViewFog();
  applyViewCamera(performance.now());
  if (viewMode === "hero") setAmbient("hero", true);
  feed("invalidate");

  return {
    canvas: handle.canvas,
    get room() {
      return rig.room;
    },
    get reducedMotion() {
      return reduced;
    },
    get lightsOut() {
      return lightsOut;
    },
    get flashlight() {
      return flashlightOn;
    },
    get raining() {
      return raining;
    },
    get view() {
      return viewMode;
    },
    setView,
    setRoom(room, animate = true) {
      if (room === rig.room && !rig.moving) return;
      const glide = animate && !reduced;
      rig.focus(room, glide, performance.now());
      placeFamily();
      if (glide && !panning) {
        panning = true;
        feed("animationStart");
      } else {
        feed("invalidate");
      }
    },
    setLightsOut(on) {
      lightsOut = on;
      view.setLightsOut(on);
      feed("invalidate");
    },
    setFlashlight(on) {
      flashlightOn = on;
      view.aimFlashlight(on, rig.room);
      feed("invalidate");
    },
    startRain() {
      raining = true;
      view.setStormy(true);
      view.rain.setCount(reduced ? 0 : PARTICLE_BUDGET(window.innerWidth), window.innerWidth);
      view.rain.update(performance.now(), view.family.position);
      setAmbient("rain", true);
      feed("invalidate");
    },
    stopRain() {
      raining = false;
      view.setStormy(false);
      view.rain.setCount(0, window.innerWidth);
      setAmbient("rain", false);
      feed("invalidate");
    },
    triggerLightning() {
      view.lightning.trigger(performance.now(), reduced);
      if (view.lightning.active && !flashing) {
        flashing = true;
        feed("animationStart");
      }
    },
    counters,
    sceneDescription: () => view.describe(),
    dispose() {
      if (disposed) return;
      disposed = true;
      cancel();
      resizeObserver.disconnect();
      window.removeEventListener("resize", onWindowResize);
      document.removeEventListener("visibilitychange", onVisibility);
      media?.removeEventListener("change", onMotion);
      art.dispose();
      view.dispose();
      handle.dispose();
    },
  };
}
