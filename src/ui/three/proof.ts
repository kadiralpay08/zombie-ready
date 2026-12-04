// The 3D_Proof screen at /?proof=3d (showtime task 1.13, Requirement 51; removed in Group 2). It
// shows House_3D with the eight rooms and their Props, one Family_Avatar with a sample look that
// differs from the Default_Look (curly hair, glasses, wheelchair) and Wick, plus the DOM buttons
// "Go to the kitchen", "Go to the garage", "Lights out" / "Lights on" and "Rain and lightning".
// House_3D renders on demand through the Render_Scheduler; the canvas is decorative and every
// state it shows is also written as visible text and into the hidden #scene-mirror.
// Loaded only by dynamic import() from src/ui/proof-entry.ts, so it lands in the Three_Chunk.
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { t } from "../../i18n/index.ts";
import type { SurvivorLook } from "../../model/look.ts";
import { h } from "../dom.ts";
import type { ProofShell } from "../proof-entry.ts";
import { createHouse3D } from "./house3d.ts";
import type { House3D, House3DCounters } from "./house3d.ts";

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
}

export interface Proof {
  readonly house: House3D;
  dispose(): void;
}

export function mountProof(shell: ProofShell, options: ProofOptions = {}): Proof {
  const { mirror, controls } = shell;
  let alive = true;

  const writeCounters = (c: House3DCounters): void => {
    mirror.dataset["frames"] = String(c.frames);
    mirror.dataset["drawCalls"] = String(c.drawCalls);
    mirror.dataset["triangles"] = String(c.triangles);
    mirror.dataset["particles"] = String(c.particles);
    mirror.dataset["dpr"] = String(c.dpr);
    mirror.dataset["lightningCount"] = String(c.lightningFlashes);
    mirror.dataset["liftedWalls"] = c.liftedWalls.join(" ");
    mirror.dataset["flashlightBeam"] = c.flashlightBeam ? "on" : "off";
  };

  const live: House3D = createHouse3D(shell.scenePanel, {
    look: PROOF_LOOK,
    room: "kitchen",
    onFrame: (c) => {
      if (alive) writeCounters(c);
    },
    onContextLost: () => {
      if (!alive) return;
      dispose();
      options.onUnavailable?.(true);
    },
  });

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

  function update(): void {
    if (!alive) return;
    const reduced = live.reducedMotion;
    const out = live.lightsOut;
    roomLine.textContent = t("proof.status.room", { room: t(ROOM_KEYS[live.room]) });
    lightsLine.textContent = t(out ? "proof.status.lightsOut" : "proof.status.lightsOn");
    weatherLine.textContent = t(!live.raining ? "proof.status.clear" : reduced ? "proof.status.rainStill" : "proof.status.rain");
    reducedNote.hidden = !(live.raining && reduced);
    lights.textContent = t(out ? "proof.lightsOn" : "proof.lightsOut");
    mirror.dataset["renderer"] = "3d";
    mirror.dataset["room"] = live.room;
    mirror.dataset["lights"] = out ? "off" : "on";
    mirror.dataset["windows"] = out ? "dark" : "lit";
    mirror.dataset["flashlight"] = live.flashlight ? "on" : "off";
    mirror.dataset["weather"] = live.raining ? "rain" : "";
    mirror.dataset["motion"] = reduced ? "reduced" : "full";
    mirror.dataset["contextLost"] = "false";
    writeCounters(live.counters());
  }

  function go(room: StageRoomId): void {
    live.setRoom(room);
    update();
  }

  function toggleLights(): void {
    const out = !live.lightsOut;
    live.setLightsOut(out);
    live.setFlashlight(out);
    update();
  }

  function storm(): void {
    if (!live.raining) live.startRain();
    live.triggerLightning();
    update();
  }

  // House_3D follows prefers-reduced-motion itself; refresh the text after it has switched.
  const media = window.matchMedia(REDUCED_QUERY);
  const onMotion = (): void => void setTimeout(update, 0);
  media.addEventListener("change", onMotion);

  function dispose(): void {
    if (!alive) return;
    alive = false;
    media.removeEventListener("change", onMotion);
    live.dispose();
  }

  update();
  return { house: live, dispose };
}
