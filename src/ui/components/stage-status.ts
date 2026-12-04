// The stage status area (showtime task 3.16, Requirements 53.3, 53.7, 13.4, 44.19): visible text that
// states the focused room, the lights, the windows and the weather for both renderers, on a solid
// panel above the 3D_Canvas, so no information lives only in the picture. Other screens add a line
// with `addLine` (the Supplies_Hunt states found and missing items there). Nothing here is drawn in
// the canvas, and the area is not a live region: the room list announces the room changes itself.
import { t } from "../../i18n/index.ts";
import type { SceneState } from "../../sim/scene.ts";
import { h } from "../dom.ts";

export interface StageStatus {
  readonly element: HTMLElement;
  /** Write the room, lights, windows and weather of a Scene_State. */
  setScene(scene: SceneState): void;
  /** Add a line of text for the screen's own facts; the returned function removes it. */
  addLine(id: string, text: string): () => void;
  /** The text of every line, in order. */
  lines(): readonly string[];
}

/** "heat-shimmer" becomes "heat shimmer". */
function weatherWords(ids: readonly string[]): string {
  return ids.map((id) => id.replace(/[-_]/g, " ")).join(", ");
}

export function createStageStatus(): StageStatus {
  const room = h("p", { class: "stage-status__line", "data-testid": "stage-status-room" });
  const lights = h("p", { class: "stage-status__line", "data-testid": "stage-status-lights" });
  const windows = h("p", { class: "stage-status__line", "data-testid": "stage-status-windows" });
  const weather = h("p", { class: "stage-status__line", "data-testid": "stage-status-weather" });
  const extra = h("div", { class: "stage-status__extra" });
  const element = h("div", { class: "stage-status", id: "stage-status", "data-testid": "stage-status", role: "group", "aria-label": t("stage.status.label") }, room, lights, windows, weather, extra);
  const added = new Map<string, HTMLElement>();
  const set = (el: HTMLElement, text: string): void => {
    if (el.textContent !== text) el.textContent = text;
  };
  return {
    element,
    setScene(scene) {
      set(room, t("stage.room", { room: t(`stage.room.${scene.room}`) }));
      set(lights, t("stage.status.lights", { state: t(scene.lights === "on" ? "stage.status.on" : "stage.status.off") }));
      set(windows, t("stage.status.windows", { state: t(scene.windows === "lit" ? "stage.status.lit" : "stage.status.dark") }));
      set(weather, scene.weather.length === 0 ? t("stage.status.weatherClear") : t("stage.status.weather", { weather: weatherWords(scene.weather) }));
    },
    addLine(id, text) {
      let line = added.get(id);
      if (line === undefined) {
        line = h("p", { class: "stage-status__line", "data-line": id });
        added.set(id, line);
        extra.append(line);
      }
      line.textContent = text;
      return () => {
        added.get(id)?.remove();
        added.delete(id);
      };
    },
    lines() {
      return [...element.querySelectorAll("p")].map((p) => p.textContent ?? "");
    },
  };
}
