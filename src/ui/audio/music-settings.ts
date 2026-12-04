// The Music_Toggle and Music_Volume rows of the settings panel (soundtrack spec, Requirement 8).
// settings-panel.ts mounts them right after the Sound row. Both are saved in AppState.settings.
import { t } from "../../i18n/index.ts";
import { musicSettings } from "../../services/app-state.ts";
import type { Settings } from "../../services/app-state.ts";
import { MUSIC_VOLUME_STEP } from "../../sim/music-mix.ts";
import { h } from "../dom.ts";
import { announce } from "../live-region.ts";
import type { Store } from "../store.ts";

export interface MusicRowsOptions {
  readonly store: Store;
  readonly update: (patch: Partial<Settings>) => void;
  /** Builds a unique element id from a name, like the panel's own ids. */
  readonly id: (name: string) => string;
}

export interface MusicRows {
  /** The two rows, to insert after the Sound row. */
  readonly rows: readonly HTMLElement[];
  readonly checkbox: HTMLInputElement;
  readonly slider: HTMLInputElement;
  render(): void;
}

export function createMusicRows(options: MusicRowsOptions): MusicRows {
  const { store, update, id } = options;

  const checkbox = h("input", { type: "checkbox", id: id("music"), "aria-describedby": id("music-help") });
  const state = h("span", { class: "settings__state", id: id("music-state"), "aria-hidden": "true" });
  const help = h("p", { class: "hint settings__help", id: id("music-help"), text: t("audio.music.help") });
  const toggleRow = h(
    "div",
    { class: "settings__row", "data-slot": "music-toggle" },
    h("label", { class: "settings__label", for: id("music") }, h("span", { text: t("audio.music.label") })),
    state,
    help,
  );
  toggleRow.prepend(checkbox);

  const slider = h("input", {
    type: "range",
    class: "settings__range",
    id: id("music-volume"),
    min: "0",
    max: "100",
    step: String(MUSIC_VOLUME_STEP),
  });
  const value = h("span", { class: "settings__state settings__value", id: id("music-volume-value"), "aria-hidden": "true" });
  const volumeRow = h(
    "div",
    { class: "settings__row settings__row--volume", "data-slot": "music-volume" },
    h("label", { class: "settings__label", for: id("music-volume") }, h("span", { text: t("audio.volume.label") })),
    slider,
    value,
  );

  function render(): void {
    const { musicOn, musicVolume } = musicSettings(store.getState().settings);
    checkbox.checked = musicOn;
    state.textContent = t(musicOn ? "audio.music.on" : "audio.music.off");
    // Do not move the thumb under the player's finger while they drag it.
    if (document.activeElement !== slider || slider.value !== String(musicVolume)) slider.value = String(musicVolume);
    slider.setAttribute("aria-valuetext", t("audio.volume.valuetext", { n: musicVolume }));
    value.textContent = t("audio.volume.value", { n: musicVolume });
  }

  checkbox.addEventListener("change", () => {
    update({ musicOn: checkbox.checked });
    render();
    announce(t(checkbox.checked ? "audio.announce.musicOn" : "audio.announce.musicOff"));
  });
  slider.addEventListener("input", () => {
    const n = Math.min(100, Math.max(0, Math.round(Number(slider.value) / MUSIC_VOLUME_STEP) * MUSIC_VOLUME_STEP));
    update({ musicVolume: n });
    render();
  });

  let seenInPage = false;
  const stop = store.subscribe(() => {
    if (toggleRow.isConnected) seenInPage = true;
    else if (seenInPage) return stop();
    render();
  });
  render();
  return { rows: [toggleRow, volumeRow], checkbox, slider, render };
}
