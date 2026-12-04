// The Night_Stage on the HouseView (showtime task 3.11). `createStage` (stage.ts) builds the Night_Stage with
// its own flat cross-section; this wrapper puts the HouseView's Scene_Panel in that place and keeps the
// Scene_State of the night in step with what the stage shows: the room in focus, the hours presented so far,
// "Lights out" (also during the Flashlight_Moment), the family's reaction and the hurricane weather. The
// stage, the cards and the timeline stay as they are; only the scene behind them is the HouseView's.
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { buildSceneState } from "../../sim/scene.ts";
import type { SceneCard, SceneHousehold } from "../../sim/scene.ts";
import type { ScreenContext } from "../context.ts";
import { h } from "../dom.ts";
import { sharedHouseView } from "./house-view.ts";
import type { HouseView } from "./house-view.ts";
import type { AnyTimelineEntry, Stage } from "./stage.ts";

/** The event whose card is the last one of a night that ends in dawn. */
const DAWN_EVENT_ID = "dawn";
/** The weather ids the HouseView draws until Group 6's Weather_Plan; House_3D rains on "rain". */
const RAIN = ["rain"] as const;

export interface NightSceneOptions {
  readonly ctx: ScreenContext;
  /** The page session's HouseView; the shared one by default. */
  readonly houseView?: HouseView;
}

const isEvent = (e: AnyTimelineEntry): e is Exclude<AnyTimelineEntry, { kind: "decision" }> => !("kind" in e);

/** The ready screen's picture: the shared HouseView in its hero view, drawn for a calm night before the first card. Decorative. */
export function mountReadyScene(ctx: ScreenContext): { readonly element: HTMLElement; update(): void } {
  const view = sharedHouseView(ctx.store.getState().settings.graphics);
  const element = h("div", { class: "game-scene night-ready__scene", "aria-hidden": "true" });
  view.setView("hero");
  void view.requestThree();
  return {
    element,
    update() {
      // The one shared Scene_Panel moves here while the ready screen shows, and back to the stage when a night starts.
      if (view.scenePanel.parentElement !== element) element.prepend(view.scenePanel);
      const state = ctx.store.getState();
      const level = view.quality.level;
      const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
      const scene = buildSceneState({
        renderer: view.activeRenderer(),
        household: state.household as SceneHousehold,
        inventory: state.inventory,
        threat: state.threat ?? "hurricane",
        roomMap: ctx.catalogs.roomMap,
        card: null,
        dawnCelebration: false,
        hour: 0,
        presentedEventIds: [],
        fallHour: null,
        reduced,
        aspect: window.innerWidth / Math.max(1, window.innerHeight),
        quality: level === "simple" ? "high" : level,
        cameraMoving: false,
        contextLost: false,
      });
      view.setScene({ ...scene, weather: state.threat === "hurricane" ? [...RAIN] : [] });
    },
  };
}

/** Wrap a stage so its scene is the HouseView's Scene_Panel. Returns the stage with `focusRoom` and `setTimeline` extended. */
export function withHouseView(stage: Stage, options: NightSceneOptions): Stage {
  const { ctx } = options;
  const view = options.houseView ?? sharedHouseView(ctx.store.getState().settings.graphics);
  // The flat cross-section sits first inside the stage's Scene_Panel (beside Wick and the family): the HouseView takes its place.
  const flat = stage.element.querySelector(".stage__scene");
  if (flat !== null) flat.replaceWith(view.scenePanel);
  else stage.element.prepend(view.scenePanel);
  stage.element.append(view.mirror);
  // House_3D loads when the first house screen shows (until the Title_Screen takes this over, task 4.7).
  void view.requestThree();
  // The night looks into the house at its room, so it uses the room view (not the hero view a backdrop may leave behind).
  view.setView("room");

  let room: StageRoomId | null = null;
  let entries: readonly AnyTimelineEntry[] = [];
  let shown = 0;
  let owed = false;

  const reduced = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  let wasConnected = false;
  function push(): void {
    // A stage that left the page stops listening, so a rebuilt Night_Stage is the only one that drives the HouseView.
    if (stage.element.isConnected) wasConnected = true;
    else if (wasConnected) {
      watcher.disconnect();
      offChange();
      return;
    }
    const run = ctx.session.run;
    if (run === null || room === null) return;
    const dark = stage.element.classList.contains("night-stage--dark");
    const events = entries.filter(isEvent);
    const last = entries[entries.length - 1];
    const fall = events.find((e) => e.zombified)?.hour ?? null;
    const card: SceneCard | null =
      last === undefined
        ? null
        : isEvent(last)
          ? { kind: "event", eventId: last.eventId, passed: last.passed, meterAfter: last.zombified ? 0 : 1 }
          : { kind: "decision", room, answer: last.state === "pending" ? null : last.state };
    const ids = events.map((e) => e.eventId);
    const level = view.quality.level;
    const scene = buildSceneState({
      renderer: view.activeRenderer(),
      household: run.baseline.household as SceneHousehold,
      inventory: run.baseline.inventory,
      threat: run.baseline.threat,
      roomMap: ctx.catalogs.roomMap,
      card,
      dawnCelebration: last !== undefined && isEvent(last) && last.eventId === DAWN_EVENT_ID && !last.zombified,
      hour: last?.hour ?? 0,
      // The Flashlight_Moment plays in the dark before the "Lights out" card is presented.
      presentedEventIds: dark && !ids.includes("lights-out") ? [...ids, "lights-out"] : ids,
      fallHour: fall,
      reduced: reduced(),
      aspect: window.innerWidth / Math.max(1, window.innerHeight),
      quality: level === "simple" ? "high" : level,
      cameraMoving: false,
      contextLost: false,
    });
    // The room the stage shows (the Go_Bag and the Flashlight_Moment play in the card's room) is the focus.
    view.setScene({ ...scene, room, weather: run.baseline.threat === "hurricane" ? [...RAIN] : [] });
    // A hurricane night flashes lightning as the hours go by; House_3D spaces events at least 8 s apart and
    // shows none under reduced motion (Requirements 13.6, 13.7).
    if (run.baseline.threat === "hurricane" && entries.length > shown) owed = true;
    shown = entries.length;
    // The flash is owed to the new card; it waits for House_3D when the Three_Chunk is still loading.
    if (owed && view.activeRenderer() === "3d") {
      owed = false;
      view.triggerLightning();
    }
  }

  // The dark class of the Flashlight_Moment and a too-dark "Lights out" arrives after focusRoom, so watch it.
  const watcher = new MutationObserver(() => push());
  watcher.observe(stage.element, { attributes: true, attributeFilter: ["class"] });
  // The renderer or the Quality_Level changed: rebuild the state for the renderer that draws now.
  const offChange = view.onChange(() => push());

  return {
    ...stage,
    focusRoom(next) {
      stage.focusRoom(next);
      room = next;
      push();
    },
    setTimeline(next) {
      stage.setTimeline(next);
      entries = next;
      push();
    },
  };
}
