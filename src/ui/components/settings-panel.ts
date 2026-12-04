// The settings panel: Timer_Setting ("no timer") and the Sound_Toggle slot (Requirement 16).
// It opens from a button in the masthead and from the Night_Stage top bar, closes with Escape and
// gives focus back to that button. DOM only; the choices live in AppState.settings.
import { t } from "../../i18n/index.ts";
import type { Settings } from "../../services/app-state.ts";
import { h } from "../dom.ts";
import { announce } from "../live-region.ts";
import type { Store } from "../store.ts";
import { createMusicRows } from "../audio/music-settings.ts";
import { createGraphicsSetting } from "./graphics-setting.ts";
import type { HouseView } from "./house-view.ts";
import { createSoundToggle, requestSound, sound } from "./sound.ts";

export const settingsReducedMotion = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True when no countdown may run: the Timer_Setting is on, or reduced motion is set (Requirements 7.11, 7.12). */
export function countdownsOff(settings: Settings): boolean {
  return settings.noTimer || settingsReducedMotion();
}

export interface SettingsPanelOptions {
  readonly store: Store;
  /** Save a change without discarding the night that is playing. */
  readonly update: (patch: Partial<Settings>) => void;
  /** Keeps element ids unique when the panel exists twice in the page. */
  readonly idPrefix: string;
  /** Where it sits: the page masthead (paper panel) or the Night_Stage (dark panel). */
  readonly variant: "page" | "stage";
  /** The page's HouseView, when the screen has one: the Graphics_Setting switches it (task 3.14). */
  readonly houseView?: () => HouseView | null;
}

export interface SettingsPanel {
  /** The opener button and the panel, to put in the page. */
  readonly element: HTMLElement;
  readonly opener: HTMLButtonElement;
  readonly panel: HTMLElement;
  open(): void;
  close(): void;
}

export function createSettingsPanel(options: SettingsPanelOptions): SettingsPanel {
  const { store, update, idPrefix } = options;
  const id = (name: string): string => `${idPrefix}-${name}`;

  const opener = h("button", {
    type: "button",
    class: "settings__open",
    id: id("open"),
    text: t("settings.open"),
    "aria-expanded": "false",
    "aria-controls": id("panel"),
  });

  const timerBox = h("input", { type: "checkbox", id: id("timer"), "aria-describedby": id("timer-help") });
  const timerState = h("span", { class: "settings__state", id: id("timer-state"), "aria-hidden": "true" });
  const timerHelp = h("p", { class: "hint settings__help", id: id("timer-help") });
  const timerRow = h(
    "div",
    { class: "settings__row" },
    h("label", { class: "settings__label", for: id("timer") }, h("span", { text: t("settings.timer.label") })),
    timerState,
    timerHelp,
  );
  timerRow.prepend(timerBox);

  // The always-visible Sound_Toggle sits next to the opener; the checkbox below is the same choice (Requirement 14.2).
  const soundToggle = createSoundToggle({ store, update, id: id("sound-toggle") });
  const soundBox = h("input", { type: "checkbox", id: id("sound"), "aria-describedby": id("sound-help") });
  const soundState = h("span", { class: "settings__state", id: id("sound-state"), "aria-hidden": "true" });
  const soundHelp = h("p", { class: "hint settings__help", id: id("sound-help"), text: t("settings.sound.help") });
  const soundRow = h(
    "div",
    { class: "settings__row", "data-slot": "sound-toggle" },
    h("label", { class: "settings__label", for: id("sound") }, h("span", { text: t("settings.sound.label") })),
    soundState,
    soundHelp,
  );
  soundRow.prepend(soundBox);

  // Lane F: the Music_Toggle and Music_Volume rows sit right after the Sound row (soundtrack spec, Requirement 8).
  const musicRows = createMusicRows({ store, update, id });
  const graphics = createGraphicsSetting({ store, update, id, ...(options.houseView ? { houseView: options.houseView } : {}) });
  const heading = h("h2", { class: "settings__heading", id: id("heading"), text: t("settings.heading") });
  const close = h("button", { type: "button", class: "settings__close", id: id("close"), text: t("settings.close") });
  const panel = h(
    "div",
    { class: "settings__panel", id: id("panel"), role: "group", "aria-labelledby": id("heading"), hidden: true },
    heading,
    timerRow,
    soundRow,
    ...musicRows.rows,
    graphics.element,
    h("p", { class: "hint", text: t("settings.hint") }),
    close,
  );
  const bar = h("div", { class: "settings__bar" }, opener, soundToggle.element);
  const element = h("div", { class: `settings settings--${options.variant} no-print` }, bar, panel);

  const stateText = (on: boolean, key: "timer" | "sound"): string => t(`settings.${key}.${on ? "on" : "off"}`);

  function render(): void {
    const { soundOn, noTimer } = store.getState().settings;
    const locked = settingsReducedMotion();
    timerBox.checked = noTimer || locked;
    timerBox.disabled = locked;
    timerState.textContent = stateText(timerBox.checked, "timer");
    timerHelp.textContent = locked ? t("settings.timer.reduced") : t("settings.timer.help");
    const soundShown = soundOn && !sound.isUnavailable();
    soundBox.checked = soundShown;
    soundState.textContent = sound.isUnavailable() ? t("sound.toggle.unavailable") : stateText(soundShown, "sound");
    soundToggle.render();
    graphics.render();
  }

  function open(): void {
    render();
    panel.hidden = false;
    opener.setAttribute("aria-expanded", "true");
    if (timerBox.disabled) soundBox.focus();
    else timerBox.focus();
  }

  function closePanel(): void {
    const wasOpen = !panel.hidden;
    panel.hidden = true;
    opener.setAttribute("aria-expanded", "false");
    if (wasOpen && element.contains(document.activeElement)) opener.focus();
  }

  opener.addEventListener("click", () => (panel.hidden ? open() : closePanel()));
  close.addEventListener("click", () => closePanel());
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || panel.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    closePanel();
    opener.focus();
  });

  timerBox.addEventListener("change", () => {
    if (settingsReducedMotion()) return render();
    update({ noTimer: timerBox.checked });
    render();
    announce(t(timerBox.checked ? "settings.announce.timerOn" : "settings.announce.timerOff"));
  });
  soundBox.addEventListener("change", () => {
    requestSound(soundBox.checked, update);
    render();
  });

  // Keep the panel in step with an import, a delete-all or a change of the reduced-motion preference.
  let seenInPage = false;
  const stop = store.subscribe(() => {
    if (element.isConnected) seenInPage = true;
    else if (seenInPage) return stop();
    render();
  });
  // The toggle also changes when Web Audio turns out to be unavailable, which is not a store change.
  const stopSound = sound.subscribe(() => {
    if (element.isConnected) seenInPage = true;
    else if (seenInPage) return stopSound();
    render();
  });
  if (typeof matchMedia === "function") {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    query.addEventListener?.("change", () => render());
  }
  render();

  return { element, opener, panel, open, close: closePanel };
}
