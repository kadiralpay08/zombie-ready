// House_3D runtime for the 3D_Proof (task 1.13) and, later, the HouseView: one WebGLRenderer and
// one 3D_Canvas, render on demand through the pure Render_Scheduler (no frames while idle,
// Requirement 46.2, 46.3), a Camera_Pan of 600 ms or less between rooms (instant under reduced
// motion), lights out, the flashlight, hurricane rain within the Particle_Budget and one
// Lightning_Flash event. Load this module only through dynamic import() (the Three_Chunk).
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import type { SurvivorLook } from "../../model/look.ts";
import { INITIAL_SCHEDULER, step } from "../../sim/render-scheduler.ts";
import type { SchedulerInput, SchedulerState } from "../../sim/render-scheduler.ts";
import { lightingState } from "../../sim/lighting.ts";
import { qualitySettings } from "../../sim/quality.ts";
import type { QualityLevel, QualitySettings, ThreeQualityLevel } from "../../sim/quality.ts";
import type { QualityController } from "./quality-controller.ts";
import { createCameraRig } from "./camera-rig.ts";
import { createHouseScene } from "./house-scene.ts";
import type { SceneDescription } from "./scene-graph.ts";
import { familyPosition } from "./kit-math.ts";
import { createRenderer } from "./renderer.ts";
import { cssTokenSource } from "./tokens.ts";
import { rainDropCount } from "./weather3d.ts";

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
  /** Moonlight shadow map edge in pixels, 0 while no light casts a shadow (Requirements 47.3, 56.4). */
  readonly shadowMap: number;
  /** The Lifted_Walls of the last frame: sorted Liftable_Wall ids (Requirement 42.16). */
  readonly liftedWalls: readonly string[];
  /** True while the Flashlight_Beam is shown (Requirement 44.18). */
  readonly flashlightBeam: boolean;
}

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
  /**
   * The page session's Quality_Controller (Requirement 56). House_3D reports every rendered frame
   * and every break in the frame chain to it and applies the Quality_Level it picks. Without it,
   * House_3D renders at `high`.
   */
  readonly quality?: QualityController;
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
  /** Lights out: the Lighting_State after "Lights out" (Requirements 44.4, 44.14, 44.15); false turns the lights back on. */
  setLightsOut(on: boolean): void;
  /** Whether the Inventory holds a flashlight; it and the Flashlight_Beam shine only after lights out (Requirements 44.5, 44.16). */
  setFlashlight(on: boolean): void;
  /** Hurricane rain and the stormy sky; under reduced motion only the still stormy sky (0 drops). */
  startRain(): void;
  stopRain(): void;
  /** One Lightning_Flash event of 1 or 2 flashes; nothing under reduced motion. */
  triggerLightning(): void;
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

  const startRoom = options.room ?? "kitchen";
  const view = createHouseScene({ tokens: cssTokenSource(), look: options.look, room: startRoom, viewportWidth: window.innerWidth, seed: options.seed ?? DEFAULT_SEED });
  const handle = createRenderer(canvasParent, {
    onContextLost: () => {
      lost = true;
      cancel();
      options.onContextLost?.();
    },
    onContextRestored: () => options.onContextRestored?.(),
  });
  const { renderer } = handle;

  // Adaptive quality (Requirement 56.4): the settings of the controller's level, or null at the
  // default `high` behavior (no controller, or the level is `simple` while this house shuts down).
  const quality = options.quality;
  function qualityNow(): QualitySettings | null {
    const level = quality?.level;
    if (level === undefined || level === "simple") return null;
    return qualitySettings(level, window.innerWidth, window.devicePixelRatio);
  }
  /** The Quality_Level the rain budget follows (high without a controller). */
  function rainLevel(): QualityLevel {
    return quality?.level ?? "high";
  }
  /** Apply the pixel ratio, shadows and Particle count of the current Quality_Level. Lower levels only lower cost. */
  function enforceQuality(s: QualitySettings | null): void {
    if (s === null) return;
    const moon = view.lights.moon;
    moon.castShadow = s.shadows;
    renderer.shadowMap.enabled = s.shadows;
    if (s.shadows && moon.shadow.mapSize.x !== s.shadowMap && s.shadowMap > 0) {
      moon.shadow.mapSize.set(s.shadowMap, s.shadowMap);
      moon.shadow.map?.dispose();
      moon.shadow.map = null;
    } else if (!s.shadows && moon.shadow.map) {
      moon.shadow.map.dispose();
      moon.shadow.map = null;
    }
    if (view.rain.count > s.particleBudget) view.rain.setCount(s.particleBudget, window.innerWidth);
    if (renderer.getPixelRatio() !== s.dpr) handle.fit(s.dpr);
  }

  const first = handle.fit(qualityNow()?.dpr);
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
    // Idle, once or hidden: no Frame_Sample interval may span this (Requirement 56.6).
    if (sched.mode !== "running" || input === "hidden" || input === "visible") quality?.gap();
    if (r.requestNext) request();
    else if (input === "hidden") cancel();
  }

  function counters(): House3DCounters {
    const moon = view.lights.moon;
    return {
      frames,
      ...last,
      dpr: renderer.getPixelRatio(),
      lightningFlashes: view.lightning.flashes,
      liftedWalls: view.liftedWalls,
      flashlightBeam: view.lights.beam.visible,
      shadowMap: moon.castShadow && renderer.shadowMap.enabled ? moon.shadow.mapSize.x : 0,
    };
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
    view.setCutaway(rig.moving ? [rig.fromRoom, rig.room] : [rig.room], rig.camera.aspect);
    view.setFamilyPosition(familyPosition(rig.fromRoom, rig.room, rig.progress));
    view.aimFlashlight(rig.room);
  }

  /** The proof has no night clock: hour 0, hurricane, and a flashlight count of 1 while it is on. */
  function relight(): void {
    view.applyLighting(lightingState({ hour: 0, lightsOutPresented: lightsOut, flashlights: flashlightOn ? 1 : 0, threat: "hurricane", fallHour: null, reduced, lightning: 0, warmLightCount: view.lights.warm.length }));
  }

  function onFrame(now: number): void {
    raf = null;
    if (panning) {
      rig.update(now);
      placeFamily();
    }
    if (flashing) view.setLightning(view.lightning.tick(now, reduced));
    if (raining && view.rain.count > 0) view.rain.update(now, view.family.position);
    const wasRunning = sched.mode === "running";
    const r = step(sched, "frame", ctx());
    sched = r.state;
    if (r.render) {
      draw();
      // A Frame_Sample for adaptive quality, only from this animation-frame loop (Requirement 56.6).
      quality?.rendered(performance.now(), wasRunning, document.visibilityState !== "hidden");
    }
    if (sched.mode !== "running") quality?.gap();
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
    const { width, height } = handle.fit(qualityNow()?.dpr);
    rig.setAspect(width / height);
    if (!rig.moving) placeFamily();
    view.lights.setShadowSize(window.innerWidth);
    if (raining) view.rain.setCount(reduced ? 0 : rainDropCount(window.innerWidth, rainLevel()), window.innerWidth, rainLevel());
    enforceQuality(qualityNow());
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
    if (raining) view.rain.setCount(reduced ? 0 : rainDropCount(window.innerWidth, rainLevel()), window.innerWidth, rainLevel());
    enforceQuality(qualityNow());
    feed(reduced ? "reducedMotionOn" : "reducedMotionOff");
  }

  relight();
  placeFamily();
  enforceQuality(qualityNow());
  // Medium or low from a closed Warm_Up_Window: apply within this frame and draw once (Requirement 56.7).
  const unbindQuality = quality?.bind({
    applyQuality(level: ThreeQualityLevel) {
      if (disposed || lost) return;
      enforceQuality(qualitySettings(level, window.innerWidth, window.devicePixelRatio));
      if (visible()) draw();
    },
  });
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
      relight();
      feed("invalidate");
    },
    setFlashlight(on) {
      flashlightOn = on;
      relight();
      feed("invalidate");
    },
    startRain() {
      raining = true;
      view.setStormy(true);
      view.rain.setCount(reduced ? 0 : rainDropCount(window.innerWidth, rainLevel()), window.innerWidth, rainLevel());
      enforceQuality(qualityNow());
      view.rain.update(performance.now(), view.family.position);
      feed("ambientOn");
      feed("invalidate");
    },
    stopRain() {
      raining = false;
      view.setStormy(false);
      view.rain.setCount(0, window.innerWidth);
      feed("ambientOff");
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
      unbindQuality?.();
      resizeObserver.disconnect();
      window.removeEventListener("resize", onWindowResize);
      document.removeEventListener("visibilitychange", onVisibility);
      media?.removeEventListener("change", onMotion);
      view.dispose();
      handle.dispose();
    },
  };
}
