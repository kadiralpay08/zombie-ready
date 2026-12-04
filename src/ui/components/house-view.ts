// The HouseView controller (showtime task 3.7, design "HouseView controller"). It owns the Active_Renderer,
// the one hidden #scene-mirror, the WebGL2 probe, the Quality_Controller and the Context_Loss handler.
// Screens place `scenePanel` in their layout and call `setScene` whenever the Scene_State changes; the
// controller draws it through whichever renderer is active and writes the Scene_Mirror from the same
// Scene_State value in the same update (Requirement 50.8). Only one renderer is live at a time, and
// switching keeps every value (Requirement 48.2).
//
// House_3D (src/ui/three/house3d-renderer.ts) is loaded with a dynamic import() only after
// `requestThree()` and only while the Active_Renderer is 3D, so three.js stays in the Three_Chunk.
// Until it is ready the Simple renderer shows, so the panel never stays empty. The one animation-frame
// loop is House_3D's, driven by the pure Render_Scheduler of src/sim/render-scheduler.ts; this
// controller never draws a frame itself and stops nothing twice.
//
// Adaptive quality (Requirement 56): the controller creates the page session's Quality_Controller,
// passes it to House_3D (which reports every frame to it and applies its levels) and switches to Simple
// when the level reaches `simple`, announces that once and shows "Try 3D again". The saved Graphics_Setting
// is never written here (Requirement 56.11).
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import { t } from "../../i18n/index.ts";
import { activeRenderer } from "../../sim/renderer-choice.ts";
import type { ActiveRenderer, RendererChoice } from "../../sim/renderer-choice.ts";
import { forRenderer } from "../../sim/scene.ts";
import type { SceneState } from "../../sim/scene.ts";
import { serializeScene } from "../../sim/scene-mirror.ts";
import type { MirrorCounters, MirrorElement } from "../../sim/scene-mirror.ts";
import { onLightning } from "../audio/index.ts";
import { fromMarkup, h } from "../dom.ts";
import { announce } from "../live-region.ts";
import { stageRoomArt } from "../svg/art.ts";
import { createSimpleStage } from "./simple-stage.ts";
import { createQualityController } from "../quality-controller.ts";
import type { QualityController } from "../quality-controller.ts";
import { probeWebGL2 } from "../webgl.ts";
import type { ThreeRenderer } from "../three/house3d-renderer.ts";
import type { WalkHost } from "../three/player/walk-host.ts";
import { createRoomList } from "./room-list.ts";
import { createStageStatus } from "./stage-status.ts";
import type { StageStatus } from "./stage-status.ts";
import type { RoomList, RoomListSpot } from "./room-list.ts";

/** The camera views of House_3D (the Title_Screen uses `hero`). */
export type HouseViewMode = "room" | "hero" | "exterior";

/** What a renderer reports after its last rendered frame (the Scene_Mirror counters). */
export type RenderCounters = MirrorCounters;

/** Values a 3D renderer adds to the Scene_Mirror beside the counters. */
export interface RenderExtras {
  readonly particles: number;
  readonly lightningFlashes: number;
  readonly shadowMap: number;
  /** x of the first paper bat (Ambient_Decor); it changes while the bats fly. */
  readonly batX?: number;
}

/** One live way to draw a Scene_State: House_3D or the Simple renderer (design "HouseView controller"). */
export interface HouseRenderer {
  readonly kind: "3d" | "simple";
  /** Attach to the Scene_Panel element. */
  mount(panel: HTMLElement): void;
  /** Move the one canvas or SVG root to another Scene_Panel without recreating it. */
  moveTo(panel: HTMLElement): void;
  /** Draw this Scene_State. The renderer holds no game rules. */
  setState(scene: SceneState): void;
  /** Counters after the last rendered frame; zeros under Simple. */
  counters(): RenderCounters;
  /** Extra House_3D values for the Scene_Mirror (rain drops drawn, flashes shown, shadow map size); only House_3D has them. */
  extras?(): RenderExtras | null;
  /** One Lightning_Flash event; only House_3D has lightning. */
  triggerLightning?(): void;
  /** The camera view (task 4.7); only House_3D has views. */
  setView?(view: HouseViewMode): void;
  /** The Scene_Panel is on screen or not; House_3D draws no frame while it is not. */
  setVisible?(on: boolean): void;
  /** The rooms and Search_Spots a tap may pick (House_3D only; showtime task 3.13). */
  setPickTargets?(rooms: readonly StageRoomId[], spots: readonly { readonly id: string; readonly room: StageRoomId }[]): void;
  unmount(): void;
  dispose(): void;
}

/** The part of the Three_Chunk module HouseView uses. */
interface ThreeModule {
  createThreeRenderer: typeof import("../three/house3d-renderer.ts").createThreeRenderer;
}

export interface HouseViewOptions {
  /** The saved Graphics_Setting, 3D by default (Requirement 48.1). */
  readonly graphics?: RendererChoice;
  /** The page session's Quality_Controller; one is created when absent. */
  readonly quality?: QualityController;
  /** WebGL2 probe; the default makes a throwaway canvas. */
  readonly probe?: () => boolean;
  /** Loads the Three_Chunk; the default is the dynamic import() of house3d-renderer.ts. */
  loadThree?(): Promise<ThreeModule>;
  /** Builds the Simple renderer; Lane C's Simple_Stage registers itself here (task 3.8). */
  readonly createSimple?: () => HouseRenderer;
  /** Called once for each Lightning_Flash; the Soundtrack's thunder by default. */
  readonly onLightning?: () => void;
  /** Where focus goes after "Try 3D again": the current screen's heading. */
  readonly focusHeading?: () => void;
}

export interface FrameInset {
  /** Pixels of the right edge covered by a docked panel. */
  readonly right: number;
  /** Pixels of the bottom edge covered by a bottom sheet or footer. */
  readonly bottom: number;
}

export interface HouseView {
  /** The Scene_Panel element to place in each screen. It stays one element for the page session. */
  readonly scenePanel: HTMLElement;
  /** The hidden #scene-mirror. Screens append it once, anywhere in the page. */
  readonly mirror: HTMLElement;
  readonly quality: QualityController;
  /** The DOM room and Search_Spot lists (Requirement 53.2), mounted in the Scene_Panel for both renderers. */
  readonly roomList: RoomList;
  /** The visible stage status text (room, lights, windows, weather) for both renderers; screens add lines (Requirement 53.7). */
  readonly stageStatus: StageStatus;
  /** Offer Search_Spots on this screen: DOM buttons in the list, and picks on the 3D_Canvas that run the same handler. */
  setSpots(spots: readonly RoomListSpot[], onActivate: (id: string) => void): void;
  /** Draw this Scene_State and write the Scene_Mirror from it in one update. */
  setScene(scene: SceneState): void;
  /** Bring a room into focus: a Camera_Pan, or an instant cut under reduced motion. */
  focusRoom(room: StageRoomId): void;
  /** The renderer that draws right now (Simple while the Three_Chunk loads). */
  activeRenderer(): ActiveRenderer;
  /** The renderer the Graphics_Setting, WebGL2, Context_Loss and quality ask for. */
  wantedRenderer(): ActiveRenderer;
  /** The 3D house's Walk_Host for Walk_Mode, or null while the Simple renderer draws (the hunt then uses its lists). */
  walkHost(): WalkHost | null;
  /** Switch the Graphics_Setting within 1 s and keep the scene (Requirement 48.2). */
  setGraphics(choice: RendererChoice): void;
  /** Start loading House_3D. Calls before the first house screen shows do nothing harmful and may repeat. */
  requestThree(): Promise<void>;
  /** "Try 3D again" (Requirements 56.5, 56.9): level `high`, a fresh House_3D, focus on the heading. */
  tryAgain(): void;
  /** One Lightning_Flash event; nothing unless House_3D runs and motion is allowed. */
  triggerLightning(): void;
  /** Choose the camera view; kept across a renderer switch. Simple shows the whole cross-section for hero and exterior. */
  setView(view: HouseViewMode): void;
  /** Keep the house out from under a docked HUD panel: the free area is the Scene_Panel minus these pixels (right, bottom). */
  setFrameInset(inset: FrameInset): void;
  /** Called after the drawn renderer or the quality level changed, so screens can show their own text. */
  onChange(listener: () => void): () => void;
  dispose(): void;
}

/** The Walk_Host of a renderer: the running House_3D's, or null for the Simple renderer and before House_3D mounts. */
export function walkHostOf(renderer: Pick<HouseRenderer, "kind">): WalkHost | null {
  if (renderer.kind !== "3d") return null;
  return (renderer as ThreeRenderer).house?.walkHost() ?? null;
}

/** Where each room sits in the Simple cross-section: column and row of the 4 x 2 grid. */
const ROOM_GRID: Readonly<Record<StageRoomId, { col: number; row: number }>> = {
  livingRoom: { col: 0, row: 0 },
  kitchen: { col: 1, row: 0 },
  bedroom: { col: 2, row: 0 },
  bathroom: { col: 3, row: 0 },
  frontDoor: { col: 0, row: 1 },
  garage: { col: 1, row: 1 },
  basement: { col: 2, row: 1 },
  yard: { col: 3, row: 1 },
};

const ZERO: RenderCounters = { frames: 0, drawCalls: 0, triangles: 0, dpr: 1 };

/** The cross-section of today's `stage.ts`, as a HouseRenderer: the Simple renderer until Lane C's Simple_Stage (task 3.8). */
export function createLegacySimpleRenderer(): HouseRenderer {
  const world = h("div", { class: "stage__world" });
  for (const room of STAGE_ROOM_IDS) {
    const tile = h("div", { class: "stage__tile", "data-room": room });
    tile.style.gridColumn = String(ROOM_GRID[room].col + 1);
    tile.style.gridRow = String(ROOM_GRID[room].row + 1);
    tile.append(fromMarkup(stageRoomArt(room)));
    world.append(tile);
  }
  // Decorative scene: hidden from screen readers, with an empty text alternative.
  const root = h("div", { class: "stage__scene", "aria-hidden": "true", role: "presentation", "data-simple-stage": "" }, world);
  return {
    kind: "simple",
    mount: (panel) => void panel.append(root),
    moveTo: (panel) => void panel.append(root),
    setState(scene) {
      const { col, row } = ROOM_GRID[scene.room];
      world.style.setProperty("--stage-col", String(col));
      world.style.setProperty("--stage-row", String(row));
      root.dataset["room"] = scene.room;
    },
    counters: () => ZERO,
    unmount: () => root.remove(),
    dispose: () => root.remove(),
  };
}

/** The Simple renderer is Lane C's Simple_Stage (task 3.8); the legacy cross-section stays exported for tests. */
const DEFAULT_SIMPLE: () => HouseRenderer = createSimpleStage;

function loadThreeModule(): Promise<ThreeModule> {
  return import("../three/house3d-renderer.ts");
}

/** `data-*` names the controller writes beside the serialized Scene_State (test and debugging hooks). */
const EXTRA_ATTRS = ["data-lightning-count", "data-shadow-map", "data-quality-measuring", "data-choreo-card", "data-choreo-room", "data-choreo-action", "data-family-room", "data-figure-detail"] as const;

function toElement(node: MirrorElement): HTMLElement {
  const el = document.createElement("div");
  for (const [k, v] of Object.entries(node.attrs)) el.setAttribute(k, v);
  for (const c of node.children) el.append(toElement(c));
  return el;
}

/** Create the one HouseView of the page session. */
export function createHouseView(options: HouseViewOptions = {}): HouseView {
  const quality = options.quality ?? createQualityController();
  const webgl2 = (options.probe ?? probeWebGL2)();
  const loadThree = (): Promise<ThreeModule> => (options.loadThree ? options.loadThree() : loadThreeModule());
  const createSimple = options.createSimple ?? DEFAULT_SIMPLE;
  const flash = options.onLightning ?? onLightning;
  let choice: RendererChoice = options.graphics ?? "3d";
  let contextLost = false;
  let chunkFailed = false;
  let requested = false;
  let loading = false;
  let disposed = false;
  let three: ThreeModule | null = null;
  let viewMode: HouseViewMode = "room";
  let logical: SceneState | null = null;
  let drawn: SceneState | null = null;
  let childrenSignature = "";
  const listeners = new Set<() => void>();

  const scenePanel = h("div", { class: "scene-panel", id: "scene-panel", "data-testid": "scene-panel" });
  // The mirror is hidden, aria-hidden, out of the tab order (hidden removes it) and out of print (Requirements 50.3, 50.10).
  const mirror = h("div", { id: "scene-mirror", class: "scene-mirror", "data-testid": "scene-mirror", hidden: true, "aria-hidden": "true" });

  // The Scene_Panel status area while quality or a Context_Loss runs Simple (Requirements 56.8, 56.9).
  const message = h("p", { class: "quality__message", id: "quality-running-simple", text: t("quality.runningSimple") });
  const tryButton = h("button", { type: "button", class: "quality__try", id: "quality-try-3d", "data-testid": "quality-try-3d", text: t("quality.tryAgain"), onclick: () => tryAgain() });
  const status = h("div", { class: "scene-panel__status quality__simple", id: "quality-simple", role: "status", hidden: true }, message, tryButton);

  const roomList = createRoomList({ onRoom: (room) => view.focusRoom(room) });
  scenePanel.append(roomList.element);
  const stageStatus = createStageStatus();
  scenePanel.append(stageStatus.element);

  let onScreen = true;
  const onScreenNow = (): boolean => onScreen;
  let current: HouseRenderer = createSimple();
  current.mount(scenePanel);
  scenePanel.append(status);

  const notify = (): void => {
    for (const l of [...listeners]) l();
  };

  const wanted = (): ActiveRenderer => activeRenderer(choice, webgl2 && !chunkFailed, contextLost, quality.level);

  function aspect(): number {
    const w = scenePanel.clientWidth;
    const h2 = scenePanel.clientHeight;
    return w > 0 && h2 > 0 ? w / h2 : window.innerWidth / Math.max(1, window.innerHeight);
  }

  function counters(): RenderCounters {
    return current.kind === "3d" ? current.counters() : ZERO;
  }

  /** The Scene_Mirror: the same Scene_State value the renderer got, plus the counters (Requirements 50.2, 50.7, 50.8). */
  function writeMirror(): void {
    if (drawn === null) return;
    const tree = serializeScene(drawn, counters());
    for (const name of mirror.getAttributeNames()) {
      if (name.startsWith("data-") && !(name in tree.attrs) && !(EXTRA_ATTRS as readonly string[]).includes(name)) mirror.removeAttribute(name);
    }
    for (const [k, v] of Object.entries(tree.attrs)) if (mirror.getAttribute(k) !== v) mirror.setAttribute(k, v);
    const signature = JSON.stringify(tree.children);
    if (signature !== childrenSignature) {
      childrenSignature = signature;
      mirror.replaceChildren(...tree.children.map(toElement));
    }
    writeExtras();
  }

  function writeExtras(): void {
    const threeD = current.kind === "3d";
    const last = threeD ? (current.extras?.() ?? null) : null;
    if (last !== null) mirror.setAttribute("data-particles", String(last.particles));
    mirror.setAttribute("data-lightning-count", String(last?.lightningFlashes ?? 0));
    mirror.setAttribute("data-shadow-map", String(last?.shadowMap ?? 0));
    mirror.setAttribute("data-bat-x", String(last?.batX ?? 0));
    mirror.setAttribute("data-quality-measuring", String(threeD && quality.measuring));
  }

  /** Per rendered frame: only the counters change, so only they are rewritten. */
  function onFrame(): void {
    if (disposed || current.kind !== "3d") return;
    const c = current.counters();
    mirror.setAttribute("data-frames", String(c.frames));
    mirror.setAttribute("data-draw-calls", String(c.drawCalls));
    mirror.setAttribute("data-triangles", String(c.triangles));
    mirror.setAttribute("data-dpr", String(c.dpr));
    writeExtras();
  }

  function redraw(): void {
    if (disposed || logical === null) return;
    drawn = forRenderer(logical, current.kind, quality.level, aspect());
    current.setState(drawn);
    roomList.setFocusedRoom(drawn.room);
    stageStatus.setScene(logical);
    writeMirror();
  }

  function showStatus(): void {
    // Quality or a Context_Loss is why Simple runs: say so and offer the way back. A saved "Simple" says nothing.
    status.hidden = !(wanted() === "simple" && choice === "3d" && (contextLost || quality.level === "simple"));
  }

  /** Mount the next renderer first and drop the old one after it, so a failing mount leaves the old one in place. */
  function swap(next: HouseRenderer): void {
    const previous = current;
    next.mount(scenePanel);
    next.setVisible?.(onScreenNow());
    next.setView?.(viewMode);
    current = next;
    previous.unmount();
    scenePanel.append(roomList.element, stageStatus.element, status);
    next.setPickTargets?.(STAGE_ROOM_IDS, roomList.spots);
  }

  function toSimple(): void {
    if (current.kind === "simple") return;
    const previous = current;
    swap(createSimple());
    previous.dispose();
  }

  function toThree(): void {
    if (three === null || current.kind === "3d" || disposed) return;
    try {
      const first = forRenderer(logical ?? emptyScene(), "3d", quality.level, aspect());
      swap(three.createThreeRenderer({ initial: first, quality, onFrame, onContextLost: () => handleContextLost(), onLightning: flash, onPick: (pick) => roomList.activate(pick) }));
    } catch (error) {
      // No WebGL after all, or the renderer failed: Simple stays (Requirement 48.7).
      console.error(error);
      chunkFailed = true;
    }
  }

  /** Make the drawn renderer match the wanted one. */
  function refresh(): void {
    if (disposed) return;
    const before = current.kind;
    if (wanted() === "simple") toSimple();
    else if (requested && three !== null) toThree();
    showStatus();
    redraw();
    if (before !== current.kind) notify();
  }

  function handleContextLost(): void {
    if (disposed || contextLost) return;
    contextLost = true;
    quality.contextLost();
    // Out of the House_3D's own callback before it is disposed.
    setTimeout(() => {
      if (disposed) return;
      announce(t("quality.switchedSimple"));
      refresh();
      notify();
    }, 0);
  }

  async function requestThree(): Promise<void> {
    if (disposed || requested && (three !== null || loading)) return;
    requested = true;
    if (!webgl2 || wanted() !== "3d") {
      showStatus();
      return;
    }
    if (three !== null) {
      refresh();
      return;
    }
    loading = true;
    try {
      three = await loadThree();
    } catch (error) {
      console.error(error);
      chunkFailed = true;
    }
    loading = false;
    refresh();
  }

  function tryAgain(): void {
    if (disposed) return;
    contextLost = false;
    chunkFailed = false;
    quality.restart();
    requested = true;
    status.hidden = true;
    if (three === null) {
      void requestThree().then(() => focusHeading());
    } else {
      refresh();
      focusHeading();
    }
  }

  function focusHeading(): void {
    if (options.focusHeading) {
      options.focusHeading();
      return;
    }
    // Every screen is a section labelled by its heading; fall back to the first heading in the page.
    const labelled = document.querySelector("#main [aria-labelledby]")?.getAttribute("aria-labelledby") ?? "";
    const heading = (labelled === "" ? null : document.getElementById(labelled)) ?? document.querySelector<HTMLElement>("#main h1, #main h2, h1");
    if (heading === null) return;
    heading.tabIndex = -1;
    heading.focus();
  }

  // Medium or low: nothing to announce (Requirement 56.11), only the mirror. Simple: switch after the current
  // animation frame, well within the 1 s of Requirement 56.8.
  const offQuality = quality.onChange((level) => {
    setTimeout(() => {
      if (disposed) return;
      if (level === "simple") announce(t("quality.switchedSimple"));
      refresh();
      notify();
    }, 0);
  });

  const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => redraw());
  resizeObserver?.observe(scenePanel);
  // A panel that left the page, or sits in a hidden screen, draws no frame and keeps no loop (Requirements 46.9, 11.15).
  const visibility =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver((entries) => {
          const last = entries[entries.length - 1];
          if (last === undefined) return;
          onScreen = last.isIntersecting;
          current.setVisible?.(onScreen);
        });
  visibility?.observe(scenePanel);

  const view: HouseView = {
    scenePanel,
    mirror,
    quality,
    roomList,
    stageStatus,
    setSpots(spots, onActivate) {
      roomList.setSpots(spots, onActivate);
      current.setPickTargets?.(STAGE_ROOM_IDS, spots);
    },
    setScene(scene) {
      logical = scene;
      redraw();
    },
    focusRoom(room) {
      // Focusing a room means the room view: a backdrop left in the hero or exterior view switches to the room camera.
      if (viewMode !== "room") {
        viewMode = "room";
        current.setView?.("room");
      }
      if (logical === null || logical.room === room) return;
      logical = { ...logical, room };
      redraw();
    },
    activeRenderer: () => current.kind,
    walkHost: () => walkHostOf(current),
    wantedRenderer: wanted,
    setView(view) {
      viewMode = view;
      current.setView?.(view);
    },
    setFrameInset(inset) {
      // The Scene_Panel shrinks from the right and bottom, so both renderers centre the house in the free area.
      scenePanel.style.setProperty("--frame-inset-right", `${Math.max(0, inset.right)}px`);
      scenePanel.style.setProperty("--frame-inset-bottom", `${Math.max(0, inset.bottom)}px`);
    },
    setGraphics(next) {
      if (next === choice) return;
      choice = next;
      // Picking 3D while quality stopped it is the same as "Try 3D again" (Requirement 56.5).
      if (next === "3d" && quality.level === "simple" && !contextLost) quality.restart();
      if (next === "3d") requested = true;
      if (next === "3d" && three === null && webgl2 && !loading) void requestThree();
      else refresh();
    },
    requestThree,
    tryAgain,
    triggerLightning() {
      if (current.kind === "3d") current.triggerLightning?.();
    },
    onChange(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      offQuality();
      resizeObserver?.disconnect();
      visibility?.disconnect();
      current.dispose();
      status.remove();
      roomList.element.remove();
      stageStatus.element.remove();
      scenePanel.remove();
      listeners.clear();
    },
  };
  return view;
}

/** A neutral Scene_State for a 3D start before any screen has set one (the Title, before its first scene). */
function emptyScene(): SceneState {
  return {
    renderer: "3d",
    room: "livingRoom",
    rooms: [],
    items: [],
    avatars: [],
    wick: { expression: "neutral" },
    weather: [],
    windows: "lit",
    farWindows: "lit",
    lights: "on",
    flashlight: "off",
    flashlightBeam: "off",
    liftedWalls: [],
    quality: "high",
    dawnMix: 0,
    waterLevel: 0,
    camera: "still",
    motion: "full",
    particles: 0,
    shakeCount: 0,
    preview: null,
    contextLost: false,
  };
}

let shared: HouseView | null = null;

/**
 * The one HouseView of the page session, made on first use (the canvas and the Quality_Controller outlive screens).
 * The first caller passes the saved Graphics_Setting, so a saved "Simple" never loads House_3D (Requirement 48.2).
 */
export function sharedHouseView(graphics?: RendererChoice): HouseView {
  shared ??= createHouseView(graphics === undefined ? {} : { graphics });
  return shared;
}

/** The page's HouseView if a screen already made it, else null: the settings panels use it to switch the renderer. */
export function currentHouseView(): HouseView | null {
  return shared;
}
