// Look controls of the Character_Creator: one radio group per look field. Each option is a large swatch
// (color options) or a thumbnail (shape options) with visible text and a check mark on the selected one.
// The real radio inputs stay in the page, visually hidden, so keyboard and screen readers work as for any form.
import type { PetType, SurvivorType } from "../../model/household.ts";
import { PET_LOOK_OPTIONS, SURVIVOR_LOOK_OPTIONS } from "../../model/look.ts";
import type { PetLook, SurvivorLook } from "../../model/look.ts";
import { t } from "../../i18n/index.ts";
import { fromMarkup, h } from "../dom.ts";
import { petPortrait, survivorPortrait } from "./look-portrait.ts";

type SurvivorField = keyof SurvivorLook;
type PetField = keyof PetLook;

/** The token that colors a swatch, or null for shape options that get a thumbnail. */
function swatchToken(field: string, value: string): string | null {
  switch (field) {
    case "skinTone":
    case "outfitColor":
    case "collarColor":
      return `--${value}`;
    case "hairColor":
      return `--hair-${value}`;
    case "coatColor":
      return `--coat-${value}`;
    default:
      return null;
  }
}

/** The en.json key of an option's text. */
function optionKey(field: string, value: string): string {
  switch (field) {
    case "skinTone":
      return `look.skin.${value}`;
    case "hairStyle":
      return `look.hairStyle.${value}`;
    case "hairColor":
      return `look.hairColor.${value}`;
    case "outfitColor":
      return `look.outfit.${value}`;
    case "accessory":
      return `look.accessory.${value}`;
    case "mobilityAid":
      return `look.mobility.${value}`;
    case "coatColor":
      return `look.coat.${value}`;
    case "coatPattern":
      return `look.pattern.${value}`;
    default:
      return `look.collar.${value}`;
  }
}

const NEUTRAL_SURVIVOR: SurvivorLook = {
  skinTone: "skin-4",
  hairStyle: "short-crop",
  hairColor: "dark-brown",
  outfitColor: "outfit-6",
  accessory: "none",
  mobilityAid: "none",
};
const NEUTRAL_PET: PetLook = { coatColor: "cream", coatPattern: "solid", collarColor: "collar-2" };

/** A thumbnail for a shape option, drawn with the member's own colors so the choice reads at a glance. */
function thumbnail(field: string, value: string, type: SurvivorType | PetType, look: SurvivorLook | PetLook): string {
  const isPet = !("skinTone" in look);
  if (isPet) {
    const pet = { ...(look as PetLook), coatPattern: value as PetLook["coatPattern"] };
    return petPortrait(type as PetType, pet, "body");
  }
  const base = { ...NEUTRAL_SURVIVOR, skinTone: (look as SurvivorLook).skinTone, hairColor: (look as SurvivorLook).hairColor, outfitColor: (look as SurvivorLook).outfitColor };
  if (field === "hairStyle") return survivorPortrait("adult", { ...base, hairStyle: value as SurvivorLook["hairStyle"] }, "head");
  if (field === "accessory") return survivorPortrait("adult", { ...base, hairStyle: (look as SurvivorLook).hairStyle, accessory: value as SurvivorLook["accessory"] }, "head");
  return survivorPortrait("adult", { ...base, mobilityAid: value as SurvivorLook["mobilityAid"] }, "body");
}

const CHECK = `<svg viewBox="0 0 16 16" class="swatch__check-icon" focusable="false" aria-hidden="true"><path d="M3 8.5 L6.5 12 L13 4.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

interface GroupInit {
  readonly memberId: string;
  readonly field: string;
  readonly legend: string;
  readonly options: readonly string[];
  readonly selected: string;
  readonly type: SurvivorType | PetType;
  readonly look: SurvivorLook | PetLook;
  readonly onPick: (value: string) => void;
}

function group(init: GroupInit): HTMLFieldSetElement {
  const name = `look-${init.memberId}-${init.field}`;
  const options = init.options.map((value) => {
    const id = `${name}-${value}`;
    const token = swatchToken(init.field, value);
    const text = t(optionKey(init.field, value));
    const picture =
      token !== null
        ? h("span", { class: "swatch__chip", style: `background:var(${token})`, "aria-hidden": "true" })
        : h("span", { class: "swatch__thumb", "aria-hidden": "true" }, fromMarkup(thumbnail(init.field, value, init.type, init.look)));
    const input = h("input", {
      type: "radio",
      class: "swatch__input",
      id,
      name,
      value,
      checked: value === init.selected,
      onchange: () => init.onPick(value),
    });
    const check = h("span", { class: "swatch__check", "aria-hidden": "true" }, fromMarkup(CHECK));
    return h("label", { class: `swatch${token !== null ? " swatch--color" : " swatch--shape"}`, for: id }, input, picture, h("span", { class: "swatch__text", text }), check);
  });
  return h("fieldset", { class: "look-group", id: `${name}-group` }, h("legend", { text: init.legend }), h("div", { class: "look-group__options" }, ...options));
}

export interface SurvivorControlsInit {
  readonly id: string;
  readonly type: SurvivorType;
  readonly look: SurvivorLook;
  readonly onChange: (field: SurvivorField, value: string) => void;
}

/** The six Survivor_Look groups. An infant has no mobility aid group (Requirement 34.4). */
export function survivorLookControls(init: SurvivorControlsInit): HTMLElement {
  const fields = (Object.keys(SURVIVOR_LOOK_OPTIONS) as SurvivorField[]).filter((f) => !(f === "mobilityAid" && init.type === "infant"));
  return h(
    "div",
    { class: "look-controls", id: `look-controls-${init.id}` },
    ...fields.map((field) =>
      group({
        memberId: init.id,
        field,
        legend: t(`creator.group.${field}`),
        options: SURVIVOR_LOOK_OPTIONS[field],
        selected: init.look[field],
        type: init.type,
        look: init.look,
        onPick: (value) => init.onChange(field, value),
      }),
    ),
  );
}

export interface PetControlsInit {
  readonly id: string;
  readonly type: PetType;
  readonly look: PetLook;
  readonly onChange: (field: PetField, value: string) => void;
}

/** The three Pet_Look groups: coat, pattern and collar. */
export function petLookControls(init: PetControlsInit): HTMLElement {
  const fields = Object.keys(PET_LOOK_OPTIONS) as PetField[];
  return h(
    "div",
    { class: "look-controls", id: `look-controls-${init.id}` },
    ...fields.map((field) =>
      group({
        memberId: init.id,
        field,
        legend: t(`creator.group.${field}`),
        options: PET_LOOK_OPTIONS[field],
        selected: init.look[field],
        type: init.type,
        look: init.look,
        onPick: (value) => init.onChange(field, value),
      }),
    ),
  );
}

export const NEUTRAL_LOOKS = { survivor: NEUTRAL_SURVIVOR, pet: NEUTRAL_PET } as const;
