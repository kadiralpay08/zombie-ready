// The Art_Gallery screen at /?gallery=art (art-pass Requirement 13, dev only). It shows House_3D
// with one close-up button per Stage_Room, the street-side Exterior, the Title shot (Hero_View),
// a lights toggle, an Ambient motion toggle and one button per Quality_Level. The canvas is
// decorative; every state is written as visible text and into the hidden #scene-mirror.
// Loaded only by dynamic import() from src/ui/gallery-entry.ts, so it lands in the Three_Chunk.
import { STAGE_ROOM_IDS } from "../../../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../../../data/loaders/room-map.loader.ts";
import { t } from "../../../i18n/index.ts";
import type { SurvivorLook } from "../../../model/look.ts";
import { h } from "../../dom.ts";
import type { GalleryShell } from "../../gallery-entry.ts";
import { createHouse3D } from "../house3d.ts";
import type { House3D, House3DCounters, House3DView } from "../house3d.ts";
import type { QualityLevel } from "./quality.ts";

/** The sample look shown in the gallery (any valid look; the art does not depend on it). */
const GALLERY_LOOK: SurvivorLook = { skinTone: "skin-4", hairStyle: "curly", hairColor: "dark-brown", outfitColor: "outfit-2", accessory: "none", mobilityAid: "none" };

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
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
/** The levels the reviewer can force: the Post_Pipeline is off at low, and the Simple_Stage has no House_3D. */
const QUALITY_BUTTONS: readonly QualityLevel[] = ["high", "medium", "low"];

export interface GalleryOptions {
  readonly onUnavailable?: () => void;
}

export interface Gallery {
  readonly house: House3D;
  dispose(): void;
}

export function mountGallery(shell: GalleryShell, options: GalleryOptions = {}): Gallery {
  const { mirror, controls } = shell;
  let alive = true;
  const params = new URLSearchParams(window.location.search);
  const startRoom = STAGE_ROOM_IDS.find((r) => r === params.get("room")) ?? "livingRoom";
  const startView = (["room", "hero", "exterior"] as const).find((v) => v === params.get("view")) ?? "room";

  const roomName = (room: StageRoomId): string => t(ROOM_KEYS[room]);
  const counterLine = h("p", { id: "gallery-counters" });
  const writeCounters = (c: House3DCounters): void => {
    mirror.dataset["frames"] = String(c.frames);
    mirror.dataset["drawCalls"] = String(c.drawCalls);
    mirror.dataset["triangles"] = String(c.triangles);
    counterLine.textContent = t("gallery.status.counters", { drawCalls: c.drawCalls, triangles: c.triangles });
  };

  const house: House3D = createHouse3D(shell.scenePanel, {
    look: GALLERY_LOOK,
    room: startRoom,
    view: startView,
    ambientDecor: params.get("ambient") === "on",
    ...(QUALITY_BUTTONS.find((q) => q === params.get("quality")) ? { quality: QUALITY_BUTTONS.find((q) => q === params.get("quality")) } : {}),
    onFrame: (c) => {
      if (alive) writeCounters(c);
    },
    onContextLost: () => {
      if (!alive) return;
      dispose();
      options.onUnavailable?.();
    },
  });

  const button = (id: string, text: string, onclick: () => void): HTMLButtonElement => h("button", { type: "button", id, text, "aria-pressed": "false", onclick });
  const roomButtons = STAGE_ROOM_IDS.map((room) => button(`gallery-room-${room}`, t("gallery.room", { room: roomName(room) }), () => goRoom(room)));
  const exterior = button("gallery-exterior", t("gallery.exterior"), () => goView("exterior"));
  const hero = button("gallery-hero", t("gallery.hero"), () => goView("hero"));
  const lights = button("gallery-lights", t("gallery.lightsOut"), () => toggleLights());
  lights.removeAttribute("aria-pressed");
  const ambient = button("gallery-ambient", t("gallery.ambientOff"), () => toggleAmbient());
  ambient.removeAttribute("aria-pressed");
  const ambientLine = h("p", { id: "gallery-ambient-state" });
  const qualityLine = h("p", { id: "gallery-quality-state" });
  const qualityButtons = QUALITY_BUTTONS.map((q) => button(`gallery-quality-${q}`, t("gallery.quality", { level: t(`gallery.quality.${q}`) }), () => goQuality(q)));
  const viewLine = h("p", { id: "gallery-view" });
  const lightsLine = h("p", { id: "gallery-lights-state" });
  controls.replaceChildren(
    h("h2", { id: "gallery-views-heading", text: t("gallery.views") }),
    h("div", { class: "gallery__buttons", role: "group", "aria-labelledby": "gallery-views-heading" }, ...roomButtons, exterior, hero),
    h("h2", { id: "gallery-settings-heading", text: t("gallery.settings") }),
    h("div", { class: "gallery__buttons", role: "group", "aria-labelledby": "gallery-settings-heading" }, lights, ambient, ...qualityButtons),
    h("div", { class: "gallery__status", role: "status" }, viewLine, lightsLine, ambientLine, qualityLine, counterLine),
  );
  controls.hidden = false;

  mirror.replaceChildren(...house.sceneDescription().rooms.map((r) => h("div", { "data-room": r.room }, ...r.props.map((p) => h("span", { "data-prop": p })))));

  function update(): void {
    if (!alive) return;
    const v = house.view;
    const reduced = house.reducedMotion;
    viewLine.textContent = v === "room" ? t("gallery.status.view.room", { room: roomName(house.room) }) : v === "exterior" ? t("gallery.status.view.exterior") : reduced ? t("gallery.status.viewStill") : t("gallery.status.view.hero");
    lightsLine.textContent = t(house.lightsOut ? "gallery.status.lightsOut" : "gallery.status.lightsOn");
    lights.textContent = t(house.lightsOut ? "gallery.lightsOn" : "gallery.lightsOut");
    ambient.textContent = t(house.ambientDecor ? "gallery.ambientOn" : "gallery.ambientOff");
    ambientLine.textContent = t(house.ambientDecor ? (reduced ? "gallery.status.ambientStill" : "gallery.status.ambientOn") : "gallery.status.ambientOff");
    STAGE_ROOM_IDS.forEach((room, i) => roomButtons[i]?.setAttribute("aria-pressed", String(v === "room" && house.room === room)));
    exterior.setAttribute("aria-pressed", String(v === "exterior"));
    hero.setAttribute("aria-pressed", String(v === "hero"));
    mirror.dataset["renderer"] = "3d";
    mirror.dataset["room"] = house.room;
    mirror.dataset["view"] = v;
    mirror.dataset["lights"] = house.lightsOut ? "off" : "on";
    mirror.dataset["motion"] = reduced ? "reduced" : "full";
    mirror.dataset["ambient"] = house.ambientDecor ? "on" : "off";
    mirror.dataset["quality"] = house.quality;
    qualityLine.textContent = t("gallery.status.quality", { level: t(`gallery.quality.${house.quality}`) });
    QUALITY_BUTTONS.forEach((q, i) => qualityButtons[i]?.setAttribute("aria-pressed", String(house.quality === q)));
    writeCounters(house.counters());
  }

  function goRoom(room: StageRoomId): void {
    house.setView("room");
    house.setRoom(room, false);
    update();
  }

  function goView(v: House3DView): void {
    house.setView(v);
    update();
  }

  function goQuality(q: QualityLevel): void {
    house.setQuality(q);
    update();
  }

  function toggleAmbient(): void {
    house.setAmbientDecor(!house.ambientDecor);
    update();
  }

  function toggleLights(): void {
    const out = !house.lightsOut;
    house.setLightsOut(out);
    house.setFlashlight(out);
    update();
  }

  const media = window.matchMedia(REDUCED_QUERY);
  const onMotion = (): void => void setTimeout(update, 0);
  media.addEventListener("change", onMotion);

  function dispose(): void {
    if (!alive) return;
    alive = false;
    media.removeEventListener("change", onMotion);
    house.dispose();
  }

  update();
  return { house, dispose };
}
