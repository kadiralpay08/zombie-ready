// Token names that House_3D reads, and a parser for their CSS values. Pure: no DOM, no three.
// Every House_3D color is a Design_Token of src/ui/styles/tokens.css (Requirements 42.4, 53.4);
// this module only names them. tokens.ts reads the values from the computed custom properties.
import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { COAT_COLORS, COLLAR_COLORS, HAIR_COLORS, OUTFIT_COLORS, SKIN_TONES } from "../../model/look.ts";
import type { CoatColor, CollarColor, HairColor, OutfitColor, SkinTone } from "../../model/look.ts";

/** Scene tokens used by the 3D kit, without the leading "--". */
export const SCENE_TOKENS = [
  "scene-outline",
  "scene-sky-night",
  "scene-sky-storm",
  "scene-sky-dawn",
  "scene-fog-night",
  "scene-fog-storm",
  "scene-fog-dawn",
  "scene-moonlight",
  "scene-moonlight-dawn",
  "scene-hemi-sky",
  "scene-hemi-ground",
  "scene-lightning",
  "scene-sky-flash",
  "scene-moon",
  "scene-moon-shade",
  "scene-ground",
  "scene-soil",
  "scene-street",
  "scene-street-line",
  "scene-far-house",
  "scene-far-roof",
  "scene-roof",
  "scene-brick",
  "scene-window-dark",
  "scene-glass",
  "scene-wood",
  "scene-wood-dark",
  "scene-metal",
  "scene-metal-dark",
  "scene-appliance",
  "scene-screen",
  "scene-fabric-1",
  "scene-fabric-2",
  "scene-fabric-3",
  "scene-linen",
  "scene-car",
  "scene-tire",
  "scene-generator",
  "scene-leaf",
  "scene-water",
  "scene-rain",
  "scene-blush",
  // Shared with the DOM palette.
  "candle-amber",
  "flashlight-yellow",
  "ghost-green",
  "night-text",
  "color-paper",
  "color-white",
] as const;

export type SceneToken = (typeof SCENE_TOKENS)[number];
export type RoomSurface = "floor" | "wall" | "trim";
export const ROOM_SURFACES: readonly RoomSurface[] = ["floor", "wall", "trim"];

/** Any token name the kit may read. */
export type TokenName = string;

const kebab = (id: string): string => id.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** The floor, wall or trim token of a Stage_Room, e.g. `room-living-room-floor` (Requirement 2.11). */
export function roomToken(room: StageRoomId, surface: RoomSurface): TokenName {
  return `room-${kebab(room)}-${surface}`;
}
export const skinToken = (tone: SkinTone): TokenName => tone;
export const hairToken = (color: HairColor): TokenName => `hair-${color}`;
export const outfitToken = (outfit: OutfitColor): TokenName => outfit;
export const collarToken = (collar: CollarColor): TokenName => collar;
export const coatToken = (coat: CoatColor): TokenName => `coat-${coat}`;

/** Every token name the 3D kit can read, without duplicates. */
export function kitTokenNames(): readonly TokenName[] {
  const names = new Set<TokenName>(SCENE_TOKENS);
  for (const room of STAGE_ROOM_IDS) for (const s of ROOM_SURFACES) names.add(roomToken(room, s));
  for (const t of SKIN_TONES) names.add(skinToken(t));
  for (const c of HAIR_COLORS) names.add(hairToken(c));
  for (const o of OUTFIT_COLORS) names.add(outfitToken(o));
  for (const c of COLLAR_COLORS) names.add(collarToken(c));
  for (const c of COAT_COLORS) names.add(coatToken(c));
  return [...names];
}

/** sRGB channels from 0 to 1. */
export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB_FN = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/i;

/**
 * Parse a token value as the browser returns it for a custom property: `#rgb`, `#rrggbb`,
 * `rgb(r g b)` or `rgb(r, g, b)`. Returns null for anything else, so a missing or malformed
 * token can fail loudly.
 */
export function parseCssColor(value: string): Rgb | null {
  const v = value.trim();
  const hex = HEX.exec(v);
  if (hex) {
    const h = hex[1] ?? "";
    const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
    const n = (i: number): number => parseInt(full.slice(i, i + 2), 16) / 255;
    return { r: n(0), g: n(2), b: n(4) };
  }
  const fn = RGB_FN.exec(v);
  if (fn) {
    const ch = [fn[1], fn[2], fn[3]].map((c) => Number(c));
    if (ch.some((c) => c > 255)) return null;
    return { r: (ch[0] ?? 0) / 255, g: (ch[1] ?? 0) / 255, b: (ch[2] ?? 0) / 255 };
  }
  return null;
}
