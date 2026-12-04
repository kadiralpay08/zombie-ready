// The Graphics_Setting (showtime task 3.14, Requirement 48): a radio group "Graphics" with "3D" and "Simple",
// placed in every settings panel. Picking an option saves `settings.graphics`, switches the House_View at once
// (the HouseView keeps every game value) and announces the choice. "Try 3D again" sits beside it and shows only
// while the adaptive Quality_Controller or a Context_Loss is the reason Simple runs. DOM only.
import { t } from "../../i18n/index.ts";
import type { RendererChoice } from "../../sim/renderer-choice.ts";
import type { Settings } from "../../services/app-state.ts";
import { h } from "../dom.ts";
import { announce } from "../live-region.ts";
import type { Store } from "../store.ts";
import { probeWebGL2 } from "../webgl.ts";
import type { HouseView } from "./house-view.ts";

export interface GraphicsSettingOptions {
  readonly store: Store;
  /** Save a change without discarding the night that is playing. */
  readonly update: (patch: Partial<Settings>) => void;
  /** Keeps element ids unique when the panel exists twice in the page. */
  readonly id: (name: string) => string;
  /** The page's HouseView, when a screen has one. Without it the choice is saved and takes effect when one exists. */
  readonly houseView?: () => HouseView | null;
  /** WebGL2 probe; the default makes a throwaway canvas. */
  readonly probe?: () => boolean;
}

export interface GraphicsSetting {
  readonly element: HTMLElement;
  /** Bring the radios and the message in step with the saved choice and the HouseView. */
  render(): void;
}

/** The choice shown: the saved one, else 3D when WebGL2 is present (nothing is written), else Simple. */
export function shownChoice(saved: RendererChoice | undefined, webgl2: boolean): RendererChoice {
  if (!webgl2) return "simple";
  return saved ?? "3d";
}

export function createGraphicsSetting(options: GraphicsSettingOptions): GraphicsSetting {
  const { store, update, id } = options;
  const webgl2 = (options.probe ?? probeWebGL2)();
  const view = (): HouseView | null => options.houseView?.() ?? null;

  const radio = (value: RendererChoice): { input: HTMLInputElement; label: HTMLLabelElement } => {
    const input = h("input", {
      type: "radio",
      name: id("graphics"),
      id: id(`graphics-${value}`),
      value,
      class: "graphics__input",
      onchange: () => pick(value),
    });
    const label = h("label", { class: "graphics__option", for: input.id }, h("span", { class: "graphics__text", text: t(`graphics.${value}`) }));
    return { input, label };
  };
  const three = radio("3d");
  const simple = radio("simple");
  three.input.setAttribute("aria-describedby", id("graphics-help"));
  const help = h("p", { class: "hint settings__help", id: id("graphics-help") });
  const quality = h("p", { class: "hint graphics__quality", id: id("graphics-quality"), text: t("quality.runningSimple"), hidden: true });
  const tryAgain = h("button", {
    type: "button",
    class: "graphics__try",
    id: id("graphics-try"),
    text: t("quality.tryAgain"),
    hidden: true,
    onclick: () => {
      view()?.tryAgain();
      render();
    },
  });
  const group = h(
    "fieldset",
    { class: "settings__row graphics", "data-slot": "graphics" },
    h("legend", { class: "settings__label", text: t("graphics.label") }),
    h("div", { class: "graphics__options" }, h("span", { class: "graphics__choice" }, three.input, three.label), h("span", { class: "graphics__choice" }, simple.input, simple.label)),
    help,
    quality,
    tryAgain,
  );

  function pick(choice: RendererChoice): void {
    update({ graphics: choice });
    view()?.setGraphics(choice);
    announce(t(`graphics.announce.${choice}`));
    render();
  }

  function render(): void {
    const shown = shownChoice(store.getState().settings.graphics, webgl2);
    three.input.checked = shown === "3d";
    simple.input.checked = shown === "simple";
    // Without WebGL2 the 3D option cannot work: disable it and say why (Requirement 48.4).
    three.input.disabled = !webgl2;
    help.textContent = webgl2 ? t("graphics.help") : t("graphics.unavailable");
    // The adaptive quality or a Context_Loss is why Simple runs while 3D is the saved choice (Requirements 56.8, 56.9).
    const v = view();
    const forced = v !== null && shown === "3d" && v.wantedRenderer() === "simple";
    quality.hidden = !forced;
    tryAgain.hidden = !forced;
  }

  // Keep in step with the renderer and the quality level while the panel exists.
  let seen = false;
  let off: (() => void) | null = null;
  const hook = (): void => {
    const v = view();
    if (v === null || off !== null) return;
    off = v.onChange(() => {
      if (group.isConnected) seen = true;
      else if (seen) {
        off?.();
        return;
      }
      render();
    });
  };
  store.subscribe(() => {
    hook();
    render();
  });
  hook();
  render();
  return { element: group, render };
}
