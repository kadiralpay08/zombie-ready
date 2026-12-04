// The Simple_Stage (showtime task 3.8): the Simple HouseRenderer. One flat cross-section of the eight
// Stage_Rooms with their Props (src/ui/svg/rooms.ts), lit or dark windows, the Camera_Pan as one CSS
// `transform` slide of the whole room layer, and the Cast_Strip: the family as 2D SVG avatars on a
// solid panel, each with a visible label. It draws a Scene_State and holds no game rules. Only
// `transform` and `opacity` move; there are no Particles; the SVG stays well under 1200 elements.
import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { t } from "../../i18n/index.ts";
import type { PetLook, SurvivorLook } from "../../model/look.ts";
import { capitalizeLabel } from "../../sim/label.ts";
import type { SceneAvatar, SceneState } from "../../sim/scene.ts";
import { fromMarkup, h } from "../dom.ts";
import { avatarSvg } from "../svg/art.ts";
import { ALL_ROOM_ART } from "../svg/rooms.ts";
import { avatarMotion } from "./avatars.ts";
import type { HouseRenderer } from "./house-view.ts";

/** Where each room sits in the cross-section: column and row of the 4 x 2 grid. */
export const SIMPLE_ROOM_GRID: Readonly<Record<StageRoomId, { col: number; row: number }>> = {
  livingRoom: { col: 0, row: 0 },
  kitchen: { col: 1, row: 0 },
  bedroom: { col: 2, row: 0 },
  bathroom: { col: 3, row: 0 },
  frontDoor: { col: 0, row: 1 },
  garage: { col: 1, row: 1 },
  basement: { col: 2, row: 1 },
  yard: { col: 3, row: 1 },
};

/** Requirement 3.3 of the Night_Stage: at most this many avatars, then "+N more". */
export const CAST_MAX = 8;

const ZERO = { frames: 0, drawCalls: 0, triangles: 0, dpr: 1 } as const;

/** The `data-look-*` attributes of Requirement 32.5, from a saved look. */
export function lookAttributes(look: SurvivorLook | PetLook): Readonly<Record<string, string>> {
  if ("skinTone" in look) {
    return {
      "data-look-skin": look.skinTone,
      "data-look-hair-style": look.hairStyle,
      "data-look-hair-color": look.hairColor,
      "data-look-outfit": look.outfitColor,
      "data-look-accessory": look.accessory,
      "data-look-mobility": look.mobilityAid,
    };
  }
  return { "data-look-coat": look.coatColor, "data-look-pattern": look.coatPattern, "data-look-collar": look.collarColor };
}

/** The avatar colors a look sets, as Design_Token references (never raw colors). */
export function lookColors(look: SurvivorLook | PetLook): Readonly<Record<string, string>> {
  if ("skinTone" in look) {
    return { "--av-skin": `var(--${look.skinTone})`, "--av-cloth": `var(--${look.outfitColor})`, "--av-hair": `var(--hair-${look.hairColor})` };
  }
  return { "--av-fur": `var(--coat-${look.coatColor})` };
}

/** "adult 1", "dog 2": a generated label, numbered per type, capitalized. Typed names come in through `setLabels`. */
export function castLabels(avatars: readonly SceneAvatar[]): ReadonlyMap<string, string> {
  const seen = new Map<string, number>();
  const out = new Map<string, string>();
  for (const a of avatars) {
    const n = (seen.get(a.type) ?? 0) + 1;
    seen.set(a.type, n);
    const word = "skinTone" in a.look ? t(`survivor.type.${a.type}`) : t(`pet.type.${a.type}`);
    out.set(a.memberId, capitalizeLabel(`${word} ${n}`));
  }
  return out;
}

/** A cane or wheelchair drawn beside the avatar, so each mobility aid has its own silhouette (Requirement 32.6). */
function aidMarkup(aid: SurvivorLook["mobilityAid"]): string {
  if (aid === "cane") {
    return `<svg class="cast__aid cast__aid--cane" viewBox="0 0 24 60" aria-hidden="true" focusable="false" data-decorative><path class="av-cane" d="M8 6c0-4 10-4 10 2v50"/></svg>`;
  }
  if (aid === "wheelchair") {
    return `<svg class="cast__aid cast__aid--wheelchair" viewBox="0 0 60 40" aria-hidden="true" focusable="false" data-decorative><circle class="av-cane" cx="24" cy="26" r="12"/><circle class="av-cane" cx="48" cy="34" r="4"/><path class="av-cane" d="M14 4v22h30"/></svg>`;
  }
  return "";
}

interface Slot {
  readonly item: HTMLLIElement;
  readonly art: HTMLElement;
  readonly name: HTMLElement;
  readonly state: HTMLElement;
  shown: string;
  react: string | null;
}

export interface SimpleStage extends HouseRenderer {
  /** Typed names for the Cast_Strip labels, by member id. Members without one keep their generated label. */
  setLabels(labels: Readonly<Record<string, string>>): void;
}

export function createSimpleStage(): SimpleStage {
  const world = h("div", { class: "simple-stage__world" });
  for (const room of STAGE_ROOM_IDS) {
    const tile = h("div", { class: "simple-stage__tile", "data-room": room });
    tile.style.gridColumn = String(SIMPLE_ROOM_GRID[room].col + 1);
    tile.style.gridRow = String(SIMPLE_ROOM_GRID[room].row + 1);
    tile.append(fromMarkup(ALL_ROOM_ART[room]));
    world.append(tile);
  }
  // Decorative scene: hidden from screen readers, with an empty text alternative.
  const scene = h("div", { class: "simple-stage__scene", "aria-hidden": "true", role: "presentation" }, world);
  const roomName = h("p", { class: "simple-stage__room", "data-testid": "simple-stage-room" });
  const list = h("ul", { class: "cast", "data-testid": "cast-strip", "aria-label": t("stage.cast.label") });
  const more = h("p", { class: "cast__more", "data-testid": "cast-more", hidden: true });
  const cast = h("div", { class: "simple-stage__cast" }, list, more);
  const root = h("div", { class: "simple-stage", "data-simple-stage": "", "data-windows": "lit", "data-view": "room" }, scene, roomName, cast);

  let slots: Slot[] = [];
  let listKey = "";
  let typed: Readonly<Record<string, string>> = {};
  let last: SceneState | null = null;

  function buildSlots(avatars: readonly SceneAvatar[]): void {
    slots = avatars.slice(0, CAST_MAX).map(() => {
      const art = h("span", { class: "cast__art avatar__art", "aria-hidden": "true" });
      const name = h("span", { class: "cast__label avatar__label" });
      const state = h("span", { class: "visually-hidden" });
      const item = h("li", { class: "cast__member avatar" }, art, name, state);
      return { item, art, name, state, shown: "", react: null };
    });
    list.replaceChildren(...slots.map((s) => s.item));
  }

  function paint(scene2: SceneState): void {
    const avatars = scene2.avatars;
    const key = avatars.map((a) => `${a.memberId}:${a.type}`).join("|");
    if (key !== listKey) {
      listKey = key;
      buildSlots(avatars);
    }
    const labels = castLabels(avatars);
    const reduced = scene2.motion === "reduced";
    slots.forEach((slot, i) => {
      const a = avatars[i]!;
      const el = slot.item;
      el.dataset["member"] = a.memberId;
      el.dataset["type"] = a.type;
      el.dataset["reaction"] = a.reaction;
      for (const [k, v] of Object.entries(lookAttributes(a.look))) el.setAttribute(k, v);
      slot.name.textContent = capitalizeLabel(typed[a.memberId] ?? labels.get(a.memberId) ?? "");
      slot.state.textContent = t(`avatar.state.${a.reaction}`);
      const signature = `${a.reaction}|${JSON.stringify(a.look)}`;
      if (signature !== slot.shown) {
        const changedReaction = slot.shown.split("|")[0] !== a.reaction;
        slot.shown = signature;
        const frag = fromMarkup(avatarSvg(a.type, a.reaction));
        const svg = frag.firstElementChild;
        if (svg instanceof SVGElement) {
          // The zombified avatar keeps its green skin or fur; every other reaction shows the saved look.
          for (const [k, v] of Object.entries(lookColors(a.look))) {
            if (a.reaction === "zombified" && (k === "--av-skin" || k === "--av-fur")) continue;
            svg.style.setProperty(k, v);
          }
        }
        slot.art.replaceChildren(frag);
        if ("mobilityAid" in a.look && a.look.mobilityAid !== "none") slot.art.append(fromMarkup(aidMarkup(a.look.mobilityAid)));
        if (changedReaction || reduced) {
          if (slot.react !== null) slot.art.classList.remove(slot.react);
          const motion = avatarMotion(a.reaction, reduced);
          slot.react = motion.react;
          if (motion.react !== null) {
            void slot.art.offsetWidth;
            slot.art.classList.add(motion.react);
          }
          el.classList.toggle("avatar--bob", motion.bob !== null);
        }
      }
    });
    const extra = Math.max(0, avatars.length - CAST_MAX);
    more.hidden = extra === 0;
    more.textContent = extra === 0 ? "" : t("avatars.more", { n: extra });
  }

  return {
    kind: "simple",
    mount: (panel) => void panel.append(root),
    moveTo: (panel) => void panel.append(root),
    setState(state) {
      const first = last === null;
      const moved = last !== null && last.room !== state.room;
      last = state;
      const { col, row } = SIMPLE_ROOM_GRID[state.room];
      // The first draw, the same room and the reduced-motion preference all show at once; only a real move slides.
      root.classList.toggle("simple-stage--cut", first || !moved || state.motion === "reduced");
      world.style.setProperty("--stage-col", String(col));
      world.style.setProperty("--stage-row", String(row));
      root.dataset["room"] = state.room;
      root.dataset["windows"] = state.windows;
      root.dataset["farWindows"] = state.farWindows;
      root.dataset["lights"] = state.lights;
      root.dataset["motion"] = state.motion;
      roomName.textContent = t("stage.room", { room: t(`stage.room.${state.room}`) });
      paint(state);
    },
    setLabels(labels) {
      typed = labels;
      if (last !== null) paint(last);
    },
    // The room view slides one room in front of the viewer; hero and exterior show the whole cross-section.
    setView(view) {
      root.dataset["view"] = view;
    },
    counters: () => ZERO,
    unmount: () => root.remove(),
    dispose: () => root.remove(),
  };
}
