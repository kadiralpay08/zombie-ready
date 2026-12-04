// The 3D_Proof screen at /?proof=3d (showtime task 1.13, Requirement 51; removed in Group 2). It
// shows House_3D with the eight rooms and their Props, one Family_Avatar with a sample look that
// differs from the Default_Look (curly hair, glasses, wheelchair) and Wick, plus the DOM buttons
// "Go to the kitchen", "Go to the garage", "Lights out" / "Lights on" and "Rain and lightning".
// House_3D renders on demand through the Render_Scheduler; the canvas is decorative and every
// state it shows is also written as visible text and into the hidden #scene-mirror.
// Loaded only by dynamic import() from src/ui/proof-entry.ts, so it lands in the Three_Chunk.
//
// Adaptive quality (showtime task 3.38, Requirement 56): one Quality_Controller per page session
// measures the frames House_3D renders. Medium and low apply quietly; `simple` disposes House_3D,
// keeps the proof state (room, lights, weather) and the focus, announces the switch once and shows
// "Try 3D again" in the Scene_Panel, which mounts a fresh House_3D at `high`.
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { t } from "../../i18n/index.ts";
import type { SurvivorLook } from "../../model/look.ts";
import { h } from "../dom.ts";
import { announce, createLiveRegion } from "../live-region.ts";
import type { ProofShell } from "../proof-entry.ts";
import { createHouse3D } from "./house3d.ts";
import type { House3D, House3DCounters } from "./house3d.ts";
import { createQualityController } from "../quality-controller.ts";
import type { QualityController } from "../quality-controller.ts";

/** The fixed sample Survivor_Look of the proof (Requirement 51.2). */
export const PROOF_LOOK: SurvivorLook = {
  skinTone: "skin-6",
  hairStyle: "curly",
  hairColor: "black",
  outfitColor: "outfit-3",
  accessory: "glasses",
  mobilityAid: "wheelchair",
};

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const ROOM_KEYS: Readonly<Record<StageRoomId, string>> = {
  kitchen: "stage.room.kitchen",
  garage: "stage.room.garage",
  livingRoom: "stage.room.livingRoom",
  bedroom: "stage.room.bedroom",
  bathroom: "stage.room.bathroom",
  frontDoor: "stage.room.frontDoor",
  basement: "stage.room.basement",
  yard: "stage.room.yard",
};

export interface ProofOptions {
  /** Called when House_3D cannot run (context loss); the entry then shows the fallback text. */
  readonly onUnavailable?: (contextLost: boolean) => void;
  /** The page session's Quality_Controller; one is created when absent. */
  readonly quality?: QualityController;
}

export interface Proof {
  /** The running House_3D, or null while adaptive quality runs Simple graphics. */
  readonly house: House3D | null;
  readonly quality: QualityController;
  dispose(): void;
}

/** What the proof shows, kept outside House_3D so it survives a switch to Simple and back. */
interface ProofState {
  room: StageRoomId;
  lightsOut: boolean;
  raining: boolean;
}

export function mountProof(shell: ProofShell, options: ProofOptions = {}): Proof {
  const { mirror, controls } = shell;
  const quality = options.quality ?? createQualityController();
  const state: ProofState = { room: "kitchen", lightsOut: false, raining: false };
  let alive = true;
  let live: House3D | null = null;

  const writeCounters = (c: House3DCounters): void => {
    mirror.dataset["frames"] = String(c.frames);
    mirror.dataset["drawCalls"] = String(c.drawCalls);
    mirror.dataset["triangles"] = String(c.triangles);
    mirror.dataset["particles"] = String(c.particles);
    mirror.dataset["dpr"] = String(c.dpr);
    mirror.dataset["lightningCount"] = String(c.lightningFlashes);
    mirror.dataset["shadowMap"] = String(c.shadowMap);
    mirror.dataset["liftedWalls"] = c.liftedWalls.join(" ");
    mirror.dataset["flashlightBeam"] = c.flashlightBeam ? "on" : "off";
  };

  const writeQuality = (): void => {
    mirror.dataset["quality"] = live ? quality.level : "simple";
    mirror.dataset["qualityMeasuring"] = String(live !== null && quality.measuring);
  };

  // The polite live region of the proof page, for the one Simple switch announcement (Requirement 56.8).
  const liveRegion = createLiveRegion();
  liveRegion.id = "proof-live";
  shell.root.append(liveRegion);

  // The Scene_Panel status area while adaptive quality runs Simple graphics (Requirements 56.8, 56.9).
  const tryAgain = h("button", { type: "button", class: "quality__try", id: "quality-try-3d", "data-testid": "quality-try-3d", text: t("quality.tryAgain"), onclick: () => tryAgainNow() });
  const simplePanel = h(
    "div",
    { class: "proof__fallback quality__simple", id: "quality-simple", role: "status" },
    h("p", { class: "quality__message", id: "quality-running-simple", text: t("quality.runningSimple") }),
    tryAgain,
  );

  function mountHouse(): House3D {
    const house = createHouse3D(shell.scenePanel, {
      look: PROOF_LOOK,
      room: state.room,
      quality,
      onFrame: (c) => {
        if (!alive || live !== house) return;
        writeCounters(c);
        writeQuality();
      },
      onContextLost: () => {
        if (!alive) return;
        quality.contextLost();
        dispose();
        options.onUnavailable?.(true);
      },
    });
    // A fresh House_3D after "Try 3D again" shows the same proof state at once.
    if (state.lightsOut) {
      house.setLightsOut(true);
      house.setFlashlight(true);
    }
    if (state.raining) house.startRain();
    return house;
  }

  live = mountHouse();

  // Controls, on a solid panel outside the canvas (Requirement 53.2, 53.3).
  const button = (id: string, text: string, onclick: () => void): HTMLButtonElement => h("button", { type: "button", id, text, onclick });
  const kitchen = button("proof-kitchen", t("proof.kitchen"), () => go("kitchen"));
  const garage = button("proof-garage", t("proof.garage"), () => go("garage"));
  const lights = button("proof-lights", t("proof.lightsOut"), () => toggleLights());
  const rain = button("proof-rain", t("proof.rain"), () => storm());
  const roomLine = h("p", { id: "proof-room" });
  const lightsLine = h("p", { id: "proof-lights-state" });
  const weatherLine = h("p", { id: "proof-weather" });
  const reducedNote = h("p", { class: "proof__note", id: "proof-reduced-note", hidden: true, text: t("proof.reducedLightning") });
  controls.replaceChildren(
    h("h2", { id: "proof-controls-heading", text: t("proof.controls") }),
    h("div", { class: "proof__buttons" }, kitchen, garage, lights, rain),
    h("p", { class: "proof__family", id: "proof-family", text: t("proof.family") }),
    h("div", { class: "proof__status", role: "status" }, roomLine, lightsLine, weatherLine),
    reducedNote,
  );
  controls.hidden = false;

  // The rooms and the Props actually built, once (Requirement 50.5).
  mirror.replaceChildren(
    ...live.sceneDescription().rooms.map((r) => h("div", { "data-room": r.room }, ...r.props.map((p) => h("span", { "data-prop": p })))),
  );

  const reducedNow = (): boolean => live?.reducedMotion ?? shell.reducedMotion();

  function update(): void {
    if (!alive) return;
    const reduced = reducedNow();
    const out = state.lightsOut;
    roomLine.textContent = t("proof.status.room", { room: t(ROOM_KEYS[state.room]) });
    lightsLine.textContent = t(out ? "proof.status.lightsOut" : "proof.status.lightsOn");
    weatherLine.textContent = t(!state.raining ? "proof.status.clear" : reduced ? "proof.status.rainStill" : "proof.status.rain");
    reducedNote.hidden = !(state.raining && reduced);
    lights.textContent = t(out ? "proof.lightsOn" : "proof.lightsOut");
    mirror.dataset["renderer"] = live ? "3d" : "simple";
    writeQuality();
    mirror.dataset["room"] = state.room;
    mirror.dataset["lights"] = out ? "off" : "on";
    mirror.dataset["windows"] = out ? "dark" : "lit";
    mirror.dataset["flashlight"] = out ? "on" : "off";
    mirror.dataset["weather"] = state.raining ? "rain" : "";
    mirror.dataset["motion"] = reduced ? "reduced" : "full";
    mirror.dataset["contextLost"] = "false";
    if (live) {
      writeCounters(live.counters());
    } else {
      // The Simple renderer draws no 3D frame and no Particle.
      for (const key of ["drawCalls", "triangles", "particles", "lightningCount", "shadowMap"]) mirror.dataset[key] = "0";
    }
  }

  function go(room: StageRoomId): void {
    state.room = room;
    live?.setRoom(room);
    update();
  }

  function toggleLights(): void {
    state.lightsOut = !state.lightsOut;
    live?.setLightsOut(state.lightsOut);
    live?.setFlashlight(state.lightsOut);
    update();
  }

  function storm(): void {
    state.raining = true;
    if (live && !live.raining) live.startRain();
    live?.triggerLightning();
    update();
  }

  /** Adaptive quality reached `simple`: Simple graphics, same proof state, focus kept (Requirements 56.8, 56.11). */
  function switchToSimple(): void {
    if (!alive || live === null) return;
    const house = live;
    live = null;
    house.dispose();
    shell.scenePanel.replaceChildren(simplePanel);
    announce(t("quality.switchedSimple"));
    update();
  }

  /** "Try 3D again" (Requirement 56.5, 56.11): `high`, a fresh House_3D, a new window, focus on the heading. */
  function tryAgainNow(): void {
    if (!alive || live !== null) return;
    quality.restart();
    simplePanel.remove();
    try {
      live = mountHouse();
    } catch (error) {
      console.error(error);
      quality.contextLost();
      dispose();
      options.onUnavailable?.(false);
      return;
    }
    const heading = document.getElementById("proof-heading");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
    update();
  }

  const offQuality = quality.onChange((level) => {
    // Medium or low: no announcement (Requirement 56.11), only the mirror. Simple: switch after the
    // current animation frame has finished, well within the 1 s of Requirement 56.8.
    if (level === "simple") setTimeout(switchToSimple, 0);
    else setTimeout(update, 0);
  });

  // House_3D follows prefers-reduced-motion itself; refresh the text after it has switched.
  const media = window.matchMedia(REDUCED_QUERY);
  const onMotion = (): void => void setTimeout(update, 0);
  media.addEventListener("change", onMotion);

  function dispose(): void {
    if (!alive) return;
    alive = false;
    offQuality();
    media.removeEventListener("change", onMotion);
    live?.dispose();
    live = null;
  }

  update();
  return {
    get house() {
      return live;
    },
    quality,
    dispose,
  };
}
