// Survivor_Look and Pet_Look, first part: the option lists and the look types. Pure.
// Requirements 34.1 to 34.3. Color options are Design_Token ids, never hex values: `skin-N`,
// `outfit-N` and `collar-N` name tokens directly, and the hair and coat color names map to
// tokens of the same name when the renderers read them.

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
