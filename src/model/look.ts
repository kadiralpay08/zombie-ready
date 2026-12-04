// Survivor_Look and Pet_Look: the option lists, the look types, the Default_Look and the look
// validation. Pure. Requirements 34.1 to 34.4, 34.6, 27.7. Color options are Design_Token ids,
// never hex values: `skin-N`, `outfit-N` and `collar-N` name tokens directly, and the hair and
// coat color names map to tokens of the same name when the renderers read them.
import type { PetType, SurvivorType } from "./household.ts";

/** 8 natural skin tones, from very light (skin-1) to dark brown (skin-8). */
export const SKIN_TONES = ["skin-1", "skin-2", "skin-3", "skin-4", "skin-5", "skin-6", "skin-7", "skin-8"] as const;
export const HAIR_STYLES = ["short-crop", "curly", "long", "ponytail", "bun", "braids", "coily", "bald"] as const;
/** 7 natural hair colors. */
export const HAIR_COLORS = ["black", "dark-brown", "brown", "auburn", "blonde", "gray", "white"] as const;
export const OUTFIT_COLORS = ["outfit-1", "outfit-2", "outfit-3", "outfit-4", "outfit-5", "outfit-6"] as const;
export const ACCESSORIES = ["none", "glasses", "hat", "headphones", "bow"] as const;
export const MOBILITY_AIDS = ["none", "cane", "wheelchair"] as const;

export const COAT_COLORS = ["cream", "brown", "black", "gray", "orange", "white"] as const;
export const COAT_PATTERNS = ["solid", "spots", "patches", "stripes", "socks", "tuxedo"] as const;
export const COLLAR_COLORS = ["collar-1", "collar-2", "collar-3", "collar-4", "collar-5", "collar-6"] as const;

export type SkinTone = (typeof SKIN_TONES)[number];
export type HairStyle = (typeof HAIR_STYLES)[number];
export type HairColor = (typeof HAIR_COLORS)[number];
export type OutfitColor = (typeof OUTFIT_COLORS)[number];
export type Accessory = (typeof ACCESSORIES)[number];
export type MobilityAid = (typeof MOBILITY_AIDS)[number];
export type CoatColor = (typeof COAT_COLORS)[number];
export type CoatPattern = (typeof COAT_PATTERNS)[number];
export type CollarColor = (typeof COLLAR_COLORS)[number];

export interface SurvivorLook {
  readonly skinTone: SkinTone;
  readonly hairStyle: HairStyle;
  readonly hairColor: HairColor;
  readonly outfitColor: OutfitColor;
  readonly accessory: Accessory;
  readonly mobilityAid: MobilityAid;
}

export interface PetLook {
  readonly coatColor: CoatColor;
  readonly coatPattern: CoatPattern;
  readonly collarColor: CollarColor;
}

/** Each Survivor_Look field with its option list, in display order. */
export const SURVIVOR_LOOK_OPTIONS = {
  skinTone: SKIN_TONES,
  hairStyle: HAIR_STYLES,
  hairColor: HAIR_COLORS,
  outfitColor: OUTFIT_COLORS,
  accessory: ACCESSORIES,
  mobilityAid: MOBILITY_AIDS,
} as const satisfies { readonly [K in keyof SurvivorLook]: readonly SurvivorLook[K][] };

/** Each Pet_Look field with its option list, in display order. */
export const PET_LOOK_OPTIONS = {
  coatColor: COAT_COLORS,
  coatPattern: COAT_PATTERNS,
  collarColor: COLLAR_COLORS,
} as const satisfies { readonly [K in keyof PetLook]: readonly PetLook[K][] };

// --- Default_Look (Requirement 34.6) ---
// model imports nothing from sim, so this file keeps its own small string hash.

/** 32-bit FNV-1a with a final avalanche step, so short sequential ids ("s1", "s2") spread well. */
function lookHash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** One option of `list`, picked by the member id and the field name. */
function pick<T>(list: readonly T[], id: string, field: string): T {
  return list[lookHash(`${id}:${field}`) % list.length]!;
}

/**
 * The Default_Look of a Survivor: a pure function of the id and type. Each field is picked
 * from its own option list by a hash of the id, so different ids usually look different.
 * The type only applies the infant rule (Requirement 34.4), so a type change keeps the look.
 */
export function defaultSurvivorLook(id: string, type: SurvivorType): SurvivorLook {
  return {
    skinTone: pick(SKIN_TONES, id, "skinTone"),
    hairStyle: pick(HAIR_STYLES, id, "hairStyle"),
    hairColor: pick(HAIR_COLORS, id, "hairColor"),
    outfitColor: pick(OUTFIT_COLORS, id, "outfitColor"),
    accessory: pick(ACCESSORIES, id, "accessory"),
    mobilityAid: type === "infant" ? "none" : pick(MOBILITY_AIDS, id, "mobilityAid"),
  };
}

/** The Default_Look of a Pet: a pure function of the id. The type is accepted for the design's signature. */
export function defaultPetLook(id: string, _type: PetType): PetLook {
  return {
    coatColor: pick(COAT_COLORS, id, "coatColor"),
    coatPattern: pick(COAT_PATTERNS, id, "coatPattern"),
    collarColor: pick(COLLAR_COLORS, id, "collarColor"),
  };
}

// --- Look validation ---

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function fieldsValid(v: Record<string, unknown>, options: Readonly<Record<string, readonly string[]>>): boolean {
  return Object.entries(options).every(([field, list]) => typeof v[field] === "string" && list.includes(v[field]));
}

/**
 * True when `v` has every Survivor_Look field with a value from its option list.
 * When `type` is given and is infant, the mobility aid must also be `none` (Requirement 34.4).
 */
export function isValidSurvivorLook(v: unknown, type?: SurvivorType): v is SurvivorLook {
  if (!isRecord(v) || !fieldsValid(v, SURVIVOR_LOOK_OPTIONS)) return false;
  return type !== "infant" || v["mobilityAid"] === "none";
}

/** True when `v` has every Pet_Look field with a value from its option list. */
export function isValidPetLook(v: unknown): v is PetLook {
  return isRecord(v) && fieldsValid(v, PET_LOOK_OPTIONS);
}
