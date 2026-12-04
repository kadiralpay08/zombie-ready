// House_3D runtime for the 3D_Proof (task 1.13) and, later, the HouseView: one WebGLRenderer and
// one 3D_Canvas, render on demand through the pure Render_Scheduler (no frames while idle,
// Requirement 46.2, 46.3), a Camera_Pan of 600 ms or less between rooms (instant under reduced
// motion), lights out, the flashlight, hurricane rain within the Particle_Budget and one
// Lightning_Flash event. Load this module only through dynamic import() (the Three_Chunk).
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import type { SurvivorLook } from "../../model/look.ts";
import { INITIAL_SCHEDULER, step } from "../../sim/render-scheduler.ts";
import type { SchedulerInput, SchedulerState } from "../../sim/render-scheduler.ts";
import { roomBox } from "../../sim/house-layout.ts";
import { lightingState } from "../../sim/lighting.ts";
import { PROP_BOXES, propsOf } from "../../sim/room-props.ts";
import { WallLifter } from "../../sim/walk-camera.ts";
import { qualitySettings } from "../../sim/quality.ts";
import { InstancedMesh } from "three";
import type { QualityLevel, QualitySettings, ThreeQualityLevel } from "../../sim/quality.ts";
import type { QualityController } from "../quality-controller.ts";
import { DECOR_IDLE_MS } from "./art/art-constants.ts";
import { HERO_RESUME_MS } from "./art/hero-camera.ts";
/** The longest the shader warm-up may hold the first frame. */
const WARM_UP_MAX_MS = 3000;
import { dressScene } from "./art/dress.ts";
import { exteriorCameraAt, heroCameraAt, heroClock, heroDistance } from "./art/hero-camera.ts";
import { createPostPipeline, rendererName } from "./art/post.ts";
import { defaultQuality } from "./art/quality.ts";
import type { CameraTarget } from "../../sim/camera.ts";
import { createCameraRig } from "./camera-rig.ts";
import { attachPointer } from "./picking.ts";
import type { Pick, PickSpot } from "./picking.ts";
import { REACTION_SETTLE_MS, createFamily3D } from "./family3d.ts";
import type { SceneAvatar, WickExpression } from "../../sim/scene.ts";
import { FOG_FAR, FOG_NEAR, WALL_FADE_MS } from "./constants.ts";
import { createHouseScene } from "./house-scene.ts";
import type { SceneDescription } from "./scene-graph.ts";
import { familyPosition } from "./kit-math.ts";
import { createRenderer } from "./renderer.ts";
import { cssTokenSource } from "./tokens.ts";
import { rainDropCount } from "./weather3d.ts";
import type { WalkHost } from "./player/walk-host.ts";
import { createNightChoreography } from "./player/night-choreo.ts";
import type { NightChoreography } from "./player/night-choreo.ts";
import type { NightCard } from "../../sim/night.ts";
import type { NightCard as ChoreoNightCard } from "../../sim/night-choreography.ts";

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
  /** x of the first paper bat; it changes while the Ambient_Decor runs. */
  readonly batX: number;
  /** The current view (art pass). */
  readonly view: House3DView;
  /** The Quality_Level the Post_Pipeline follows (art pass, Requirement 9.5). */
  readonly quality: QualityLevel;
  /** The Lifted_Walls of the last frame: sorted Liftable_Wall ids (Requirement 42.16). */
  readonly liftedWalls: readonly string[];
  /** True while the Flashlight_Beam is shown (Requirement 44.18). */
  readonly flashlightBeam: boolean;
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
  /** A tap on a room or a Search_Spot that `setPickTargets` offers (Requirement 45.10). The caller runs the matching DOM button. */
  readonly onPick?: (pick: Pick) => void;
  /** Called after every rendered frame, so the Scene_Mirror counters can update. */
  readonly onFrame?: (counters: House3DCounters) => void;
  /** Called once for each Lightning_Flash shown (the Soundtrack's `onLightning`). */
  readonly onLightning?: () => void;
  /** Start in this view (default `room`). */
  readonly view?: House3DView;
  /** Ambient_Decor (candle flicker, drifting clouds and fog, paper bats) on by default in the game; the art gallery passes its own choice (Requirement 10.2). */
  readonly ambientDecor?: boolean;
  /**
   * The page session's Quality_Controller (Requirement 56). House_3D reports every rendered frame
   * and every break in the frame chain to it, applies the Quality_Level it picks, and runs the
   * Post_Pipeline at that level (lanes.md rule 10). Without a controller, House_3D renders at `high`
   * and the Post_Pipeline starts at the given Quality_Level (the Art_Gallery), by default `high` or
   * `low` on a software GPU. Nothing but the controller measures frames.
   */
  readonly quality?: QualityController | QualityLevel;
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
  /** The rooms and Search_Spots a tap may pick on this screen (none by default). */
  setPickTargets(rooms: readonly StageRoomId[], spots: readonly PickSpot[]): void;
  /** Show one figure per Family_Avatar and Wick's expression (showtime task 3.12); only changed members are rebuilt. */
  setFigures(avatars: readonly SceneAvatar[], wick: WickExpression): void;
  /** Hurricane rain and the stormy sky; under reduced motion only the still stormy sky (0 drops). */
  startRain(): void;
  stopRain(): void;
  /** One Lightning_Flash event of 1 or 2 flashes; nothing under reduced motion. */
  triggerLightning(): void;
  readonly view: House3DView;
  /** Switch the view (art pass). Back to `room` restores the room camera and its Cutaway. */
  setView(view: House3DView): void;
  /** Ambient_Decor wanted (art pass, Requirement 10); it pauses alone after 8 seconds without input. */
  readonly ambientDecor: boolean;
  setAmbientDecor(on: boolean): void;
  /** The Quality_Level: it sets how much of the Post_Pipeline runs and applies within one frame (Requirement 9.4). */
  readonly quality: QualityLevel;
  setQuality(level: QualityLevel): void;
  counters(): House3DCounters;
  /** Move the one 3D_Canvas to another Scene_Panel: no new WebGL context, the same frame loop (Requirement 42.7). */
  moveTo(parent: HTMLElement): void;
  /** The screen that shows House_3D is visible or not; hidden stops all frames until it shows again. */
  setScreenVisible(on: boolean): void;
  sceneDescription(): SceneDescription;
  /** Lend the scene, camera and frame loop to Walk_Mode (third-person spec). Additive. */
  walkHost(): WalkHost;
  dispose(): void;
}

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const DEFAULT_SEED = 0x2b1d;

/** The Night_Stage's card as the Choreo_Player plays it: an event is zombified once its meter is 0 (or it came after death), otherwise pass or fail; a decision plays its answer as given. */
function toChoreoCard(card: NightCard, questionId: string | undefined): ChoreoNightCard | null {
  if (card.kind === "event") {
    const e = card.event;
    const outcome = e.isPostDeath || e.meterAfter <= 0 ? "zombified" : e.passed ? "pass" : "fail";
    return { kind: "event", id: e.eventId, outcome };
  }
  if (questionId === undefined) return null;
  return { kind: "decision", id: questionId, answer: card.decision.outcome };
}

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
  /** The lightning level of the last tick, so every relight keeps a running flash (Requirement 13.15). */
  let lightningLevel = 0;
  let frames = 0;
  let last = { drawCalls: 0, triangles: 0, particles: 0 };
  let sched: SchedulerState = INITIAL_SCHEDULER;
  let raf: number | null = null;
  let viewMode: House3DView = options.view ?? "room";
  let heroStart = performance.now();
  /** Title orbit: input freezes the drift at this time until HERO_RESUME_MS pass without input. */
  let heroFrozenAt: number | null = null;
  let heroResume: ReturnType<typeof setTimeout> | null = null;
  /** Why an Ambient_Loop runs: rain, the Hero_View drift, the Ambient_Decor (art pass). */
  const ambient = new Set<string>();
  /** Ambient_Decor: wanted by the caller, and paused alone after DECOR_IDLE_MS without input. */
  let decorWanted = options.ambientDecor ?? true;
  let decorIdle = false;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  // Walk_Mode hooks (third-person spec): a tick inside this loop, a camera claim, a room-focus handler.
  let claimed = false;
  let walkTick: ((now: number, dtMs: number) => void) | null = null;
  let walkLast = 0;
  let walkRunning = false;
  let focusHandler: ((room: StageRoomId) => void) | null = null;
  const disposeCallbacks: (() => void)[] = [];
  let host: WalkHost | null = null;
  /** The Choreo_Player, while the Night_Stage acts out a card: it owns the family's figures (third-person Requirement 22). */
  let night: NightChoreography | null = null;
  const runDisposeCallbacks = (): void => {
    for (const cb of disposeCallbacks.splice(0)) cb();
  };

  const startRoom = options.room ?? "kitchen";
  const view = createHouseScene({ tokens: cssTokenSource(), look: options.look, room: startRoom, viewportWidth: window.innerWidth, seed: options.seed ?? DEFAULT_SEED });
  // Walls drop away and return over WALL_FADE_MS; under reduced motion they switch at once.
  view.setWallFade(reduced ? 0 : WALL_FADE_MS);
  let wallsLast = 0;
  const dragLifter = new WallLifter();
  // Art pass: Blob_Shadow, moonlight aim and Ambient_Decor (art-pass Requirements 3.4, 7.1, 10).
  const art = dressScene(view);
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

  // Adaptive quality (Requirement 56.4): the settings of the controller's level, or null at the
  // default `high` behavior (no controller, or the level is `simple` while this house shuts down).
  const controller = typeof options.quality === "object" ? options.quality : undefined;
  function qualityNow(): QualitySettings | null {
    const level = controller?.level;
    if (level === undefined || level === "simple") return null;
    return qualitySettings(level, window.innerWidth, window.devicePixelRatio);
  }
  /** The Quality_Level the rain budget follows (high without a controller). */
  function rainLevel(): QualityLevel {
    return controller?.level ?? quality;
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
  rig.setReduced(reduced);
  // The 3D_Canvas takes only vertical page scrolling from touch; a horizontal touch drag is the yaw-only View_Drag (Requirement 45.6).
  handle.canvas.style.touchAction = "pan-y";
  let pickRooms: readonly StageRoomId[] = [];
  let pickSpots: readonly PickSpot[] = [];
  // Art pass: the Post_Pipeline at the caller's Quality_Level (no frame sampling here, lanes.md rule 10).
  // The Post_Pipeline follows the controller's level (Simple only while this house shuts down, so low),
  // or the level the caller gave (Art_Gallery), or a default that reads no frame time.
  let quality: QualityLevel = controller
    ? (controller.level === "simple" ? "low" : controller.level)
    : typeof options.quality === "string"
      ? options.quality
      : defaultQuality(rendererName(renderer));
  const post = createPostPipeline(renderer, view.scene, rig.camera, view.kit.palette, quality, window.innerWidth);
  post.setSize(first.width, first.height, renderer.getPixelRatio(), window.innerWidth);

  // The family: one figure per Family_Avatar (task 3.12); the scene's vatar follows the first Survivor.
  const crew = createFamily3D({ kit: view.kit, parent: view.family, wick: view.wick, onPrimary: (figure) => view.replaceAvatar(figure) });
  let figuresTimer: ReturnType<typeof setTimeout> | null = null;

  /** True while the shaders compile behind the Loading_Screen: no frame is drawn, so the first frame is not a stall. */
  let warming = true;
  /** False while the screen that shows House_3D is hidden or gone: no frame, no loop (Requirements 46.9, 11.15). */
  let screenVisible = true;
  const visible = (): boolean => !disposed && !lost && !warming && screenVisible && document.visibilityState !== "hidden";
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
    if (sched.mode !== "running" || input === "hidden" || input === "visible") controller?.gap();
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

  /**
   * Ambient_Decor: a loop while it is wanted, awake and motion is allowed (Requirements 10.1 to 10.3);
   * otherwise a still picture (steady glow, fixed places), except while paused for idleness, which
   * keeps the last pose.
   */
  function applyDecor(): void {
    // The hero and exterior views never pause the decor: it runs as long as the view does.
    setAmbient("decor", decorWanted && !(decorIdle && viewMode === "room") && !reduced);
    if (!decorWanted || reduced) art.update(0, true);
  }
  function armIdle(): void {
    if (idleTimer !== null) clearTimeout(idleTimer);
    idleTimer = null;
    if (decorWanted && !reduced) {
      idleTimer = setTimeout(() => {
        idleTimer = null;
        decorIdle = true;
        applyDecor();
      }, DECOR_IDLE_MS);
    }
  }
  const onInput = (): void => {
    if (!decorWanted || disposed) return;
    const wasIdle = decorIdle;
    decorIdle = false;
    armIdle();
    if (wasIdle) {
      applyDecor();
      feed("invalidate");
    }
  };
  /** Interaction on the hero view stops the orbit where it is, and it carries on from there after a pause. */
  const onHeroInput = (): void => {
    if (disposed || viewMode !== "hero" || reduced) return;
    if (heroFrozenAt === null) {
      heroFrozenAt = performance.now();
      setAmbient("hero", false);
    }
    if (heroResume !== null) clearTimeout(heroResume);
    heroResume = setTimeout(() => {
      heroResume = null;
      if (heroFrozenAt === null) return;
      heroStart += performance.now() - heroFrozenAt;
      heroFrozenAt = null;
      if (!disposed && viewMode === "hero") {
        setAmbient("hero", true);
        feed("invalidate");
      }
    }, HERO_RESUME_MS);
  };
  for (const name of ["pointerdown", "keydown", "wheel", "touchstart"] as const) window.addEventListener(name, onHeroInput, { passive: true });
  const INPUT_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel"] as const;
  for (const name of INPUT_EVENTS) window.addEventListener(name, onInput, { passive: true });

  const placeCamera = (t: CameraTarget): void => {
    rig.camera.position.set(t.position.x, t.position.y, t.position.z);
    rig.camera.lookAt(t.target.x, t.target.y, t.target.z);
    rig.camera.updateMatrixWorld();
  };

  /** Point the camera for the hero and exterior views; the room view belongs to the Camera_Rig. */
  function applyViewCamera(now: number): void {
    if (viewMode === "hero") placeCamera(heroCameraAt(heroClock((heroFrozenAt ?? now) - heroStart), rig.camera.aspect, reduced));
    else if (viewMode === "exterior") placeCamera(exteriorCameraAt(rig.camera.aspect));
  }

  /** The hero view sits far out, so its fog starts behind the house (art-pass Requirement 11.4). */
  function applyViewFog(): void {
    art.setHero(viewMode === "hero");
    // The back roof closes the cutaway roof for the views from outside only.
    const backRoof = view.scene.getObjectByName("roof:back");
    if (backRoof) backRoof.visible = viewMode !== "room";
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

  const batsMesh = view.scene.getObjectByName("art:bats");
  const batX = (): number => {
    if (!(batsMesh instanceof InstancedMesh)) return 0;
    // The x and z of every bat summed, so one bat at the turn of its loop cannot hide the motion.
    let sum = 0;
    for (let i = 0; i < batsMesh.count; i++) sum += (batsMesh.instanceMatrix.array[i * 16 + 12] ?? 0) + (batsMesh.instanceMatrix.array[i * 16 + 14] ?? 0);
    return Math.round(sum * 10000) / 10000;
  };

  function counters(): House3DCounters {
    const moon = view.lights.moon;
    return {
      frames,
      ...last,
      dpr: renderer.getPixelRatio(),
      lightningFlashes: view.lightning.flashes,
      view: viewMode,
      quality,
      liftedWalls: view.liftedWalls,
      flashlightBeam: view.lights.beam.visible,
      shadowMap: moon.castShadow && renderer.shadowMap.enabled ? moon.shadow.mapSize.x : 0,
      batX: batX(),
    };
  }

  /**
   * On the hero and exterior views a loop runs all the time and the casters hardly move, so the moon's
   * shadow map is redrawn every few frames instead of every frame (it is not fixed to the camera).
   */
  const SHADOW_EVERY_N_FRAMES = 6;
  function shadowThrottled(): boolean {
    return viewMode !== "room" && !reduced && sched.mode === "running" && !claimed && night === null;
  }

  function draw(): void {
    // The info counters add up over every pass of the Post_Pipeline (Requirement 8.7), so reset them per frame.
    renderer.info.reset();
    // The sway begins with the first drawn frame, behind the Loading_Screen, not at construction.
    if (frames === 0) heroStart = performance.now();
    renderer.shadowMap.autoUpdate = !shadowThrottled();
    if (shadowThrottled()) renderer.shadowMap.needsUpdate = frames % SHADOW_EVERY_N_FRAMES === 0;
    post.render();
    frames++;
    last = { drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, particles: view.rain.mesh.visible ? view.rain.count : 0 };
    options.onFrame?.(counters());
  }

  /** Family and flashlight follow the camera during a pan. */
  function placeFamily(): void {
    if (claimed) return;
    // Both ends of a pan stay uncovered while it runs; the cutaway settles on the new room after.
    // The hero and exterior views show the whole house, so they lift nothing.
    if (viewMode === "room" && !rig.moving) liftForDrag();
    else view.setCutaway(viewMode !== "room" ? [] : [rig.fromRoom, rig.room], rig.camera.aspect);
    syncWalls();
    view.setFamilyPosition(familyPosition(rig.fromRoom, rig.room, rig.progress));
    view.aimFlashlight(rig.room);
  }

  /**
   * While the view is dragged the camera is no longer where the Cutaway was computed: hide the walls
   * between the dragged camera and the room's Props and inside, show the rest (same rule as Walk_Mode).
   */
  function liftForDrag(): void {
    const room = rig.room;
    const b = roomBox(room);
    dragLifter.clearPoints();
    for (const prop of propsOf(room)) dragLifter.addBox(PROP_BOXES[prop]);
    dragLifter.addPoint(b.min.x + 0.35, b.min.y + 0.3, b.min.z + 0.35);
    dragLifter.addPoint(b.max.x - 0.35, b.min.y + 0.3, b.min.z + 0.35);
    dragLifter.addPoint(b.min.x + 0.35, b.min.y + 0.3, Math.min(b.max.z, 0) - 0.35);
    dragLifter.addPoint(b.max.x - 0.35, b.min.y + 0.3, Math.min(b.max.z, 0) - 0.35);
    const eye = rig.camera.position;
    view.setLiftedWalls(dragLifter.compute(room, rig.camera.aspect, eye.x, eye.y, eye.z));
    syncWalls();
  }

  /** The proof has no night clock: hour 0, hurricane, and a flashlight count of 1 while it is on. */
  function relight(): void {
    view.applyLighting(lightingState({ hour: 0, lightsOutPresented: lightsOut, flashlights: flashlightOn ? 1 : 0, threat: "hurricane", fallHour: null, reduced, lightning: lightningLevel, warmLightCount: view.lights.warm.length }));
  }

  /** Keep frames coming while a wall is still dropping or rising (a fade is an animation, not an ambient loop). */
  function syncWalls(): void {
    setAmbient("walls", view.wallsAnimating);
  }

  function onFrame(now: number): void {
    raf = null;
    if (view.wallsAnimating) {
      view.tickWalls(wallsLast > 0 ? Math.min(50, now - wallsLast) : 16);
      wallsLast = now;
    } else wallsLast = 0;
    if (panning || (rig.dragging && !claimed)) {
      rig.update(now);
      if (panning) placeFamily();
      else if (rig.dragging && viewMode === "room") liftForDrag();
      if (!rig.dragging) {
        setAmbient("drag", false);
        // The View_Drag is over: the walls go back to the Cutaway of the room.
        if (!panning && viewMode === "room" && !claimed) placeFamily();
      }
    }
    if (viewMode !== "room") applyViewCamera(now);
    // While the camera is claimed (Walk_Mode, the Creator_Stage) the ground fog stays put: a drifting plane would
    // enter and leave the view and move the draw call count past the budget.
    if (ambient.has("decor")) art.update(now, reduced, claimed);
    if (!claimed && crew.count > 0 && night === null) crew.update(now, reduced);
    if (flashing) {
      const before = view.lightning.flashes;
      lightningLevel = view.lightning.tick(now, reduced);
      view.setLightning(lightningLevel);
      // One call per flash lets the Soundtrack thunder follow the light (Lane F's onLightning).
      for (let i = before; i < view.lightning.flashes; i++) options.onLightning?.();
    }
    if (walkTick) {
      walkTick(now, walkLast > 0 ? Math.min(100, now - walkLast) : 16);
      walkLast = now;
    }
    syncWalls();
    if (raining && view.rain.count > 0) view.rain.update(now, view.family.position);
    const wasRunning = sched.mode === "running";
    const r = step(sched, "frame", ctx());
    sched = r.state;
    if (r.render) {
      draw();
      // A Frame_Sample for adaptive quality, only from this animation-frame loop (Requirement 56.6).
      controller?.rendered(performance.now(), wasRunning, document.visibilityState !== "hidden");
    }
    if (sched.mode !== "running") controller?.gap();
    if (r.requestNext) request();
    if (panning && !rig.moving) {
      panning = false;
      feed("animationEnd");
    }
    if (flashing && !view.lightning.active) {
      flashing = false;
      lightningLevel = 0;
      view.setLightning(0);
      feed("animationEnd");
    }
  }

  /** Size the canvas to the panel within the same frame and redraw, so it never shows blank. */
  function applySize(): void {
    if (disposed || lost) return;
    const { width, height } = handle.fit(qualityNow()?.dpr);
    post.setSize(width, height, renderer.getPixelRatio(), window.innerWidth);
    if (claimed) {
      rig.camera.aspect = width / height;
      rig.camera.updateProjectionMatrix();
    } else rig.setAspect(width / height);
    if (!rig.moving) placeFamily();
    applyViewFog();
    applyViewCamera(performance.now());
    view.lights.setShadowSize(window.innerWidth);
    if (raining) view.rain.setCount(reduced ? 0 : rainDropCount(window.innerWidth, rainLevel()), window.innerWidth, rainLevel());
    enforceQuality(qualityNow());
    if (visible()) draw();
  }

  const resizeObserver = new ResizeObserver(() => applySize());
  resizeObserver.observe(canvasParent);
  const onWindowResize = (): void => applySize();
  window.addEventListener("resize", onWindowResize);
  const onVisibility = (): void => feed(document.visibilityState === "hidden" || !screenVisible ? "hidden" : "visible");
  document.addEventListener("visibilitychange", onVisibility);
  const onMotion = (event: MediaQueryListEvent): void => setReduced(event.matches);
  media?.addEventListener("change", onMotion);

  function setReduced(next: boolean): void {
    if (next === reduced) return;
    reduced = next;
    view.setWallFade(next ? 0 : WALL_FADE_MS);
    rig.setReduced(next);
    if (reduced) {
      if (panning) {
        rig.focus(rig.room, false, performance.now());
        placeFamily();
      }
      view.lightning.stop();
      lightningLevel = 0;
    }
    if (raining) view.rain.setCount(reduced ? 0 : rainDropCount(window.innerWidth, rainLevel()), window.innerWidth, rainLevel());
    enforceQuality(qualityNow());
    applyViewCamera(performance.now());
    armIdle();
    applyDecor();
    feed(reduced ? "reducedMotionOn" : "reducedMotionOff");
  }

  function setView(next: House3DView): void {
    if (next === viewMode) return;
    const now = performance.now();
    viewMode = next;
    if (next === "hero") heroStart = now;
    heroFrozenAt = null;
    if (heroResume !== null) clearTimeout(heroResume);
    heroResume = null;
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

  relight();
  placeFamily();
  enforceQuality(qualityNow());
  applyViewFog();
  applyViewCamera(performance.now());
  if (viewMode === "hero") setAmbient("hero", true);
  const detachPointer = attachPointer({
    canvas: handle.canvas,
    rig,
    offered: () => ({ rooms: pickRooms, spots: pickSpots }),
    onCamera: () => {
      setAmbient("drag", rig.dragging);
      feed("invalidate");
    },
    onPick: (pick) => options.onPick?.(pick),
    claimed: () => claimed || viewMode !== "room" || reduced,
    now: () => performance.now(),
  });

  armIdle();
  applyDecor();
  // Medium or low from a closed Warm_Up_Window: apply within this frame and draw once (Requirement 56.7).
  // The Post_Pipeline follows the same level (lanes.md rule 10).
  const unbindQuality = controller?.bind({
    applyQuality(level: ThreeQualityLevel) {
      if (disposed || lost) return;
      enforceQuality(qualitySettings(level, window.innerWidth, window.devicePixelRatio));
      quality = level;
      post.setLevel(level, window.innerWidth);
      if (visible()) draw();
    },
  });
  // Warm the shaders before the first frame: compile without blocking the main thread where the browser allows it.
  const endWarmUp = (): void => {
    if (!warming) return;
    warming = false;
    if (disposed || lost) return;
    controller?.gap();
    applySize();
    feed("invalidate");
  };
  const warmCap = setTimeout(endWarmUp, WARM_UP_MAX_MS);
  disposeCallbacks.push(() => clearTimeout(warmCap));
  renderer.compileAsync(view.scene, rig.camera).then(endWarmUp, endWarmUp);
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
    get quality() {
      return quality;
    },
    setQuality(level) {
      if (level === quality || disposed || lost) return;
      quality = level;
      post.setLevel(level, window.innerWidth);
      if (visible()) draw();
    },
    get ambientDecor() {
      return decorWanted;
    },
    setAmbientDecor(on) {
      decorWanted = on;
      decorIdle = false;
      armIdle();
      applyDecor();
      feed("invalidate");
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
    setPickTargets(rooms, spots) {
      pickRooms = rooms;
      pickSpots = spots;
    },
    setFigures(avatars, wickExpression) {
      if (disposed || lost) return;
      const now = performance.now();
      if (night !== null) return; // the Choreo_Player owns the family while it plays the night
      const { reacting } = crew.sync(avatars, wickExpression, now);
      crew.update(now, reduced);
      if (reacting && !reduced) {
        setAmbient("figures", true);
        if (figuresTimer !== null) clearTimeout(figuresTimer);
        figuresTimer = setTimeout(() => {
          figuresTimer = null;
          setAmbient("figures", false);
        }, REACTION_SETTLE_MS);
      }
      feed("invalidate");
    },
    startRain() {
      raining = true;
      view.setStormy(true);
      view.rain.setCount(reduced ? 0 : rainDropCount(window.innerWidth, rainLevel()), window.innerWidth, rainLevel());
      enforceQuality(qualityNow());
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
    setScreenVisible(on) {
      if (disposed || on === screenVisible) return;
      screenVisible = on;
      onVisibility();
    },
    moveTo(next) {
      if (disposed || next === canvasParent) return;
      resizeObserver.disconnect();
      canvasParent = next;
      handle.moveTo(next);
      resizeObserver.observe(next);
      applySize();
    },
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
        creatorCrew: () => crew,
        nightCard(card, questionId) {
          if (host === null || disposed || lost) return;
          if (card === null) {
            night?.dispose();
            night = null;
            feed("invalidate");
            return;
          }
          const choreo = toChoreoCard(card, questionId);
          if (choreo === null || crew.count === 0) return;
          night ??= createNightChoreography(host, crew.figures, { hasPet: crew.figures.some((f) => f.kind === "pet") });
          night.play(choreo);
          feed("invalidate");
        },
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
      unbindQuality?.();
      resizeObserver.disconnect();
      window.removeEventListener("resize", onWindowResize);
      document.removeEventListener("visibilitychange", onVisibility);
      media?.removeEventListener("change", onMotion);
      if (idleTimer !== null) clearTimeout(idleTimer);
      if (figuresTimer !== null) clearTimeout(figuresTimer);
      detachPointer();
      night?.dispose();
      night = null;
      crew.dispose();
      for (const name of INPUT_EVENTS) window.removeEventListener(name, onInput);
      post.dispose();
      art.dispose();
      view.dispose();
      handle.dispose();
    },
  };
}
