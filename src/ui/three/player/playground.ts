// The dev-only Walk_Playground at /?playground=walk (third-person Requirement 14.1): House_3D, one
// avatar, Wick and three demo Search_Spots, with Walk_Mode on, so walking can be tried and tested
// before the Supplies_Hunt screen exists. The DOM buttons do everything the walk does: go to a room,
// search a spot, play a reaction. Query options: room=<start room>, aid=none|cane|wheelchair.
// Loaded only by dynamic import() from src/ui/playground-entry.ts in development builds.
import { STAGE_ROOM_IDS } from "../../../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../../../data/loaders/room-map.loader.ts";
import { t } from "../../../i18n/index.ts";
import { MOBILITY_AIDS } from "../../../model/look.ts";
import type { MobilityAid, SurvivorLook } from "../../../model/look.ts";
import { REACTION_IDS } from "../../../sim/animation.ts";
import { h } from "../../dom.ts";
import { announce } from "../../live-region.ts";
import type { PlaygroundShell } from "../../playground-entry.ts";
import { createHouse3D } from "../house3d.ts";
import type { House3DCounters } from "../house3d.ts";
import { createWalkMode } from "./walk-mode.ts";
import type { WalkSpot } from "./walk-mode.ts";

/** The demo spots: one in the kitchen, one in the front door hall, one in the garage. */
export const DEMO_SPOTS: readonly WalkSpot[] = [
  { id: "pantry", room: "kitchen" },
  { id: "hallShelf", room: "frontDoor" },
  { id: "toolWall", room: "garage" },
];

const LOOK: SurvivorLook = { skinTone: "skin-5", hairStyle: "ponytail", hairColor: "dark-brown", outfitColor: "outfit-2", accessory: "none", mobilityAid: "none" };

export function mountWalkPlayground(shell: PlaygroundShell, onUnavailable: () => void): void {
  const { mirror, controls, params } = shell;
  const aid = params.get("aid");
  const look: SurvivorLook = { ...LOOK, mobilityAid: (MOBILITY_AIDS as readonly string[]).includes(aid ?? "") ? (aid as MobilityAid) : "none" };
  const startParam = params.get("room");
  const startRoom: StageRoomId = (STAGE_ROOM_IDS as readonly string[]).includes(startParam ?? "") ? (startParam as StageRoomId) : "kitchen";

  const writeCounters = (c: House3DCounters): void => {
    mirror.dataset["frames"] = String(c.frames);
    mirror.dataset["drawCalls"] = String(c.drawCalls);
    mirror.dataset["triangles"] = String(c.triangles);
    mirror.dataset["particles"] = String(c.particles);
    mirror.dataset["dpr"] = String(c.dpr);
    const lifted = c.liftedWalls.join(" ");
    if (mirror.dataset["liftedWalls"] !== lifted) mirror.dataset["liftedWalls"] = lifted;
  };
  const house = createHouse3D(shell.scenePanel, {
    look,
    room: startRoom,
    onFrame: (c) => writeCounters(c),
    onContextLost: () => {
      walk.dispose();
      house.dispose();
      onUnavailable();
    },
  });
  mirror.dataset["renderer"] = "3d";
  mirror.dataset["contextLost"] = "false";
  mirror.dataset["motion"] = house.reducedMotion ? "reduced" : "full";

  const roomLine = h("p", { id: "playground-room" });
  const nearLine = h("p", { id: "playground-near" });
  const searchedLine = h("p", { id: "playground-searched", text: t("walk.playground.notSearched") });
  const reactionLine = h("p", { id: "playground-reaction" });
  const spotName = (id: string): string => t(`walk.spot.${id}`);

  const searched = (spotId: string): void => {
    const text = t("walk.playground.searched", { spot: spotName(spotId) });
    searchedLine.textContent = text;
    announce(text);
    walk.react("cheer");
  };
  const walk = createWalkMode(house.walkHost(), {
    spots: DEMO_SPOTS,
    startRoom,
    onSearch: searched,
    onRoomChange: () => refresh(),
  });

  function refresh(): void {
    roomLine.textContent = t("walk.playground.status.room", { room: t(`stage.room.${walk.room}`) });
    nearLine.textContent = walk.nearSpot === null ? t("walk.playground.status.nearNone") : t("walk.playground.status.near", { spot: spotName(walk.nearSpot) });
    mirror.dataset["motion"] = house.reducedMotion ? "reduced" : "full";
  }
  // The near line follows the walk; a light poll keeps it current without touching the walk loop.
  const poll = window.setInterval(refresh, 250);

  const roomButtons = STAGE_ROOM_IDS.map((room) => h("button", { type: "button", id: `playground-go-${room}`, text: t("walk.playground.goRoom", { room: t(`stage.room.${room}`) }), onclick: () => house.setRoom(room) }));
  const spotButtons = DEMO_SPOTS.map((s) => h("button", { type: "button", id: `playground-spot-${s.id}`, text: t("walk.playground.searchSpot", { spot: spotName(s.id) }), onclick: () => searched(s.id) }));
  const reactionButtons = REACTION_IDS.map((r) =>
    h("button", { type: "button", id: `playground-react-${r}`, text: t(`walk.playground.reaction.${r}`), onclick: () => {
      walk.react(r);
      reactionLine.textContent = t("walk.playground.reactionNow", { reaction: t(`walk.playground.reaction.${r}`) });
    } }),
  );
  controls.replaceChildren(
    h("h2", { text: t("walk.playground.rooms") }),
    h("div", { class: "playground__buttons" }, ...roomButtons),
    h("h2", { text: t("walk.playground.spots") }),
    h("div", { class: "playground__buttons" }, ...spotButtons),
    h("h2", { text: t("walk.playground.reactions") }),
    h("div", { class: "playground__buttons" }, ...reactionButtons),
    h("div", { class: "playground__status" }, roomLine, nearLine, searchedLine, reactionLine),
  );
  controls.hidden = false;
  refresh();
  window.addEventListener("pagehide", () => window.clearInterval(poll), { once: true });
}
