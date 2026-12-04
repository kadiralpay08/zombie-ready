// The dev-only Sound_Board at /?board=sound (soundtrack spec, Requirement 11): one button for every
// Music_Theme, Ambience, Ambience_Cue and effect, a stop button and a Night_Mood slider, to check them
// by ear. app.ts loads this module by dynamic import() only when import.meta.env.DEV is true, so it is
// not in the production build. The audio context starts on the first button press.
import { t } from "../../i18n/index.ts";
import { THREAT_IDS } from "../../model/threat.ts";
import type { ThreatId } from "../../model/threat.ts";
import type { Settings } from "../../services/app-state.ts";
import { THEME_IDS } from "../../sim/music.ts";
import type { ThemeId } from "../../sim/music.ts";
import { h } from "../dom.ts";
import { FOOTSTEP_SURFACES, GAME_EFFECT_IDS, SOUND_EFFECT_IDS } from "../components/sound-plan.ts";
import type { AnyEffectId } from "../components/sound-plan.ts";
import { playFootstep, sound } from "../components/sound.ts";
import { createSoundtrack } from "./soundtrack.ts";

/** True when the page query asks for the Sound_Board. */
export function isSoundBoardQuery(search: string): boolean {
  return new URLSearchParams(search).get("board") === "sound";
}

/** The board plays at a clear volume with every switch on; nothing here is saved. */
const BOARD_SETTINGS: Settings = { soundOn: true, noTimer: false, musicOn: true, musicVolume: 60 };

export function mountSoundBoard(root: HTMLElement): void {
  sound.setEnabled(true);
  const track = createSoundtrack({ engine: sound, getSettings: () => BOARD_SETTINGS, subscribeSettings: () => () => undefined, doc: document, seed: 1 });
  if (import.meta.env.DEV) window.__zombieAudio = { snapshot: () => track.snapshot() };

  let theme: ThemeId | null = null;
  let ambience: ThreatId | null = null;
  const status = h("p", { class: "sound-board__status", id: "sound-board-status", role: "status", "data-testid": "sound-board-status" });

  function showStatus(): void {
    const parts = [
      theme === null ? null : t(`audio.theme.${theme}`),
      ambience === null ? null : t(`threat.${ambience}.label`),
    ].filter((p): p is string => p !== null);
    status.textContent = parts.length === 0 ? t("audio.board.nothing") : t("audio.board.now", { name: parts.join(", ") });
  }

  /** Every press starts (or resumes) the audio context first: a user action, as browsers require. */
  function press(action: () => void): () => void {
    return () => {
      if (!sound.start()) {
        status.textContent = t("sound.toggle.unavailable");
        return;
      }
      action();
      showStatus();
    };
  }

  const button = (label: string, testId: string, action: () => void): HTMLButtonElement =>
    h("button", { type: "button", class: "sound-board__button", "data-testid": testId, text: label, onclick: press(action) });

  const group = (headingKey: string, id: string, buttons: HTMLElement[]): HTMLElement =>
    h(
      "section",
      { class: "sound-board__group", "aria-labelledby": `sound-board-${id}` },
      h("h2", { id: `sound-board-${id}`, text: t(headingKey) }),
      h("div", { class: "sound-board__buttons" }, ...buttons),
    );

  const effect = (id: AnyEffectId) => button(t(`audio.effect.${id}`), `board-effect-${id}`, () => track.effect(id));

  const moodInput = h("input", { type: "range", class: "settings__range", id: "sound-board-mood", min: "0", max: "100", step: "5", value: "25" });
  const moodValue = h("span", { class: "settings__state settings__value", "aria-hidden": "true" });
  const showMood = (): void => {
    const n = Number(moodInput.value);
    track.setMood(n / 100);
    moodValue.textContent = t("audio.volume.value", { n });
    moodInput.setAttribute("aria-valuetext", t("audio.volume.valuetext", { n }));
  };
  moodInput.addEventListener("input", showMood);
  showMood();

  const stop = h("button", {
    type: "button",
    class: "sound-board__button sound-board__stop primary",
    "data-testid": "board-stop",
    text: t("audio.board.stop"),
    onclick: () => {
      theme = null;
      ambience = null;
      track.setTheme(null);
      track.setAmbience(null);
      showStatus();
    },
  });

  const board = h(
    "main",
    { class: "sound-board", id: "main", "aria-labelledby": "sound-board-title" },
    h("h1", { id: "sound-board-title", text: t("audio.board.heading") }),
    h("p", { class: "hint", text: t("audio.board.intro") }),
    h("div", { class: "sound-board__bar" }, stop, status, h("a", { href: "/", class: "sound-board__back", text: t("audio.board.back") })),
    group(
      "audio.board.themes",
      "themes",
      THEME_IDS.map((id) =>
        button(t(`audio.theme.${id}`), `board-theme-${id}`, () => {
          theme = id;
          track.setTheme(id);
        }),
      ),
    ),
    h(
      "div",
      { class: "settings__row settings__row--volume sound-board__mood" },
      h("label", { class: "settings__label", for: "sound-board-mood" }, h("span", { text: t("audio.board.mood") })),
      moodInput,
      moodValue,
    ),
    group(
      "audio.board.ambience",
      "ambience",
      THREAT_IDS.map((id) =>
        button(t(`threat.${id}.label`), `board-ambience-${id}`, () => {
          ambience = id;
          track.setAmbience(id);
        }),
      ),
    ),
    group("audio.board.cues", "cues", [
      button(t("audio.cue.rumble"), "board-cue-rumble", () => {
        ambience = "earthquake";
        track.setAmbience("earthquake");
        track.cue("rumble");
      }),
      button(t("audio.cue.fridgeOff"), "board-cue-fridgeOff", () => {
        ambience = "powerOutage";
        track.setAmbience("powerOutage");
        // Give the hum a moment to be heard before it winds down.
        globalThis.setTimeout(() => track.cue("fridgeOff"), 1500);
      }),
      button(t("audio.cue.lightning"), "board-cue-lightning", () => track.lightning()),
    ]),
    group("audio.board.effects", "effects", SOUND_EFFECT_IDS.map(effect)),
    group("audio.board.gameEffects", "game-effects", GAME_EFFECT_IDS.map(effect)),
    group(
      "audio.board.footsteps",
      "footsteps",
      FOOTSTEP_SURFACES.map((surface) =>
        button(t(`audio.surface.${surface}`), `board-step-${surface}`, () => {
          // Four steps in a row, so the variation can be heard.
          for (let i = 0; i < 4; i++) globalThis.setTimeout(() => playFootstep(surface), i * 380);
        }),
      ),
    ),
  );
  root.replaceChildren(board);
  showStatus();
}
