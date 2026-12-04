// The Title_Screen (showtime task 4.7): the haunted house at night with lit windows, Wick floating by the
// door, the "Zombie-Ready" heading, the question, the Unofficial_Notice and one big Start button.
// The scene is the HouseView's Scene_Panel in the Hero_View (House_3D once the Three_Chunk is ready). Until
// then, and whenever Simple draws, an inline SVG house fills the same box, so nothing shifts when House_3D
// arrives. The scene is decorative; every word on this screen is real text on a solid night-blue panel.
import type { Catalogs } from "../../data/catalogs.ts";
import { t } from "../../i18n/index.ts";
import { emptyInventory } from "../../model/inventory.ts";
import { buildSceneState } from "../../sim/scene.ts";
import type { SceneHousehold } from "../../sim/scene.ts";
import { fromMarkup, h } from "../dom.ts";
import { tape } from "../identity.ts";
import { wickSvg } from "../svg/art.ts";
import { sceneMarkup } from "./creator-scene.ts";
import { sharedHouseView } from "./house-view.ts";
import type { HouseView } from "./house-view.ts";

export interface TitleScreenOptions {
  readonly catalogs: Catalogs;
  /** The user pressed Start (or Enter or Space on it). */
  readonly onStart: () => void;
  /** Tell screen readers the Title_Screen opened. */
  readonly announce?: (text: string) => void;
  /** The page session's HouseView; the shared one by default. */
  readonly houseView?: HouseView;
}

export interface TitleScreen {
  readonly element: HTMLElement;
  /** Call once the element is in the page: marks `title-interactive`, then asks for House_3D. */
  opened(): void;
  /** Leave the Title_Screen: the HouseView goes back to the room view and stops listening. */
  close(): void;
}

const reduced = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function titleScreen(options: TitleScreenOptions): TitleScreen {
  const view = options.houseView ?? sharedHouseView();

  const wick = h("div", { class: "title__wick", "aria-hidden": "true" }, fromMarkup(wickSvg("cheer")));
  const fallback = h("div", { class: "title__fallback", "aria-hidden": "true" }, fromMarkup(sceneMarkup()), wick);
  const scene = h("div", { class: "title__scene game-scene", "data-testid": "title-scene" }, view.scenePanel, fallback);

  const start = h("button", { type: "button", class: "title__start primary", id: "title-start", text: t("title.start"), onclick: () => options.onStart() });
  const notice = h("p", { class: "notice title__notice", role: "note", "aria-label": t("notice.label"), text: t("notice.unofficial") });
  tape(notice);
  const panel = h(
    "div",
    { class: "title__panel" },
    h("h1", { class: "title__logo", id: "title-heading", text: t("app.title") }),
    h("p", { class: "title__question", text: t("app.tagline") }),
    start,
    notice,
  );
  const element = h("section", { class: "title", id: "title", "aria-labelledby": "title-heading" }, scene, panel, view.mirror);

  /** The house at night as seen from outside: the Hero_View shows the whole house, with no family yet. */
  function show(): void {
    const renderer = view.activeRenderer();
    element.dataset["renderer"] = renderer;
    const scene3 = buildSceneState({
      renderer,
      household: { survivors: [], pets: [] } as SceneHousehold,
      inventory: emptyInventory(),
      threat: "hurricane",
      roomMap: options.catalogs.roomMap,
      card: null,
      dawnCelebration: false,
      hour: 0,
      presentedEventIds: [],
      fallHour: null,
      reduced: reduced(),
      aspect: window.innerWidth / Math.max(1, window.innerHeight),
      quality: view.quality.level === "simple" ? "high" : view.quality.level,
      cameraMoving: false,
      contextLost: false,
    });
    view.setScene({ ...scene3, weather: [] });
  }

  view.setView("hero");
  show();
  const off = view.onChange(show);

  return {
    element,
    opened() {
      options.announce?.(t("title.announce"));
      performance.mark("title-interactive");
      // The Three_Chunk request starts only after the mark; Start works before it is ready.
      void view.requestThree();
    },
    close() {
      off();
      view.setView("room");
    },
  };
}
