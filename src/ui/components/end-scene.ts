// The End_Screen's backdrop (game mode): the shared HouseView, in its hero view, behind the translucent End_Screen
// tint. The night's outcome sets the picture: the sun rises on a dawn, and the house is seen at the Fall_Hour on a
// Zombified night. The scene is decorative, so it is hidden from screen readers; every fact on the End_Screen is text.
import { buildSceneState } from "../../sim/scene.ts";
import type { SceneHousehold } from "../../sim/scene.ts";
import type { ScreenContext } from "../context.ts";
import { h } from "../dom.ts";
import { sharedHouseView } from "./house-view.ts";

/** The hours in a night; a dawn is shown at the last hour. */
const DAWN_HOUR = 72;
/** The weather the HouseView draws until Group 6's Weather_Plan; House_3D rains on "rain" only. */
const RAIN = ["rain"] as const;

export interface EndScene {
  /** A `.game-scene` that holds the shared Scene_Panel. Sits under the End_Screen's text and panels. */
  readonly element: HTMLElement;
  /** Shows the picture of the night's outcome: the dawn sun, or the house at the hour the family fell. */
  update(outcome: "dawn" | "zombified", hours: number): void;
}

/** Puts the shared HouseView behind the End_Screen. The caller appends `element` to the End_Screen. */
export function mountEndScene(ctx: ScreenContext): EndScene {
  const view = sharedHouseView(ctx.store.getState().settings.graphics);
  const element = h("div", { class: "game-scene end-scene", "aria-hidden": "true" }, view.scenePanel);
  view.setView("hero");
  void view.requestThree();
  return {
    element,
    update(outcome, hours) {
      const run = ctx.session.run;
      if (run === null) return;
      const dawn = outcome === "dawn";
      const level = view.quality.level;
      const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
      const scene = buildSceneState({
        renderer: view.activeRenderer(),
        household: run.baseline.household as SceneHousehold,
        inventory: run.baseline.inventory,
        threat: run.baseline.threat,
        roomMap: ctx.catalogs.roomMap,
        card: null,
        dawnCelebration: dawn,
        hour: dawn ? DAWN_HOUR : hours,
        presentedEventIds: [],
        fallHour: dawn ? null : hours,
        reduced,
        aspect: window.innerWidth / Math.max(1, window.innerHeight),
        quality: level === "simple" ? "high" : level,
        cameraMoving: false,
        contextLost: false,
      });
      view.setScene({ ...scene, weather: run.baseline.threat === "hurricane" ? [...RAIN] : [] });
    },
  };
}
