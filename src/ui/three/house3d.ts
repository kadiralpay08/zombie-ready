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
import { PARTICLE_BUDGET } from "../../sim/weather.ts";
import { createCameraRig } from "./camera-rig.ts";
import { createHouseScene } from "./house-scene.ts";
import type { SceneDescription } from "./scene-graph.ts";
import { familyPosition } from "./kit-math.ts";
import { createRenderer } from "./renderer.ts";
import { cssTokenSource } from "./tokens.ts";
import type { WalkHost } from "./player/walk-host.ts";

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
  /** Lend the scene, camera and frame loop to Walk_Mode (third-person spec). Additive. */
  walkHost(): WalkHost;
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
  // Walk_Mode hooks (third-person spec): a tick inside this loop, a camera claim, a room-focus handler.
  let claimed = false;
  let walkTick: ((now: number, dtMs: number) => void) | null = null;
  let walkLast = 0;
  let walkRunning = false;
  let focusHandler: ((room: StageRoomId) => void) | null = null;
  const disposeCallbacks: (() => void)[] = [];
  let host: WalkHost | null = null;
  const runDisposeCallbacks = (): void => {
    for (const cb of disposeCallbacks.splice(0)) cb();
  };

  const startRoom = options.room ?? "kitchen";
  const view = createHouseScene({ tokens: cssTokenSource(), look: options.look, room: startRoom, viewportWidth: window.innerWidth, seed: options.seed ?? DEFAULT_SEED });
  const handle = createRenderer(canvasParent, {
    onContextLost: () => {
      lost = true;
      cancel();
      runDisposeCallbacks();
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

  function counters(): House3DCounters {
    return { frames, ...last, dpr: renderer.getPixelRatio(), lightningFlashes: view.lightning.flashes, liftedWalls: view.liftedWalls, flashlightBeam: view.lights.beam.visible };
  }

  function draw(): void {
    renderer.render(view.scene, rig.camera);
    frames++;
    last = { drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, particles: view.rain.mesh.visible ? view.rain.count : 0 };
    options.onFrame?.(counters());
  }

  /** Family and flashlight follow the camera during a pan. */
  function placeFamily(): void {
    if (claimed) return;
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
    if (walkTick) {
      walkTick(now, walkLast > 0 ? Math.min(100, now - walkLast) : 16);
      walkLast = now;
    }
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
    if (claimed) {
      rig.camera.aspect = width / height;
      rig.camera.updateProjectionMatrix();
    } else rig.setAspect(width / height);
    if (!rig.moving) placeFamily();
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
    feed(reduced ? "reducedMotionOn" : "reducedMotionOff");
  }

  relight();
  placeFamily();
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
      if (claimed) {
        focusHandler?.(room);
        return;
      }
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
      view.rain.setCount(reduced ? 0 : PARTICLE_BUDGET(window.innerWidth), window.innerWidth);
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
    walkHost() {
      host ??= {
        view,
        camera: rig.camera,
        panel: canvasParent,
        canvas: handle.canvas,
        reducedMotion: () => reduced,
        invalidate: () => feed("invalidate"),
        drawCalls: () => last.drawCalls,
        setTick(tick) {
          walkTick = tick;
          walkLast = 0;
        },
        running(on) {
          if (on === walkRunning) return;
          walkRunning = on;
          walkLast = 0;
          feed(on ? "animationStart" : "animationEnd");
        },
        claimCamera(on) {
          if (on === claimed) return;
          claimed = on;
          if (!on) {
            const size = handle.fit();
            rig.setAspect(size.width / size.height);
            placeFamily();
            feed("invalidate");
          }
        },
        get cameraClaimed() {
          return claimed;
        },
        setFocusHandler(handler) {
          focusHandler = handler;
        },
        onDispose(callback) {
          disposeCallbacks.push(callback);
        },
      };
      return host;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      runDisposeCallbacks();
      cancel();
      resizeObserver.disconnect();
      window.removeEventListener("resize", onWindowResize);
      document.removeEventListener("visibilitychange", onVisibility);
      media?.removeEventListener("change", onMotion);
      view.dispose();
      handle.dispose();
    },
  };
}
