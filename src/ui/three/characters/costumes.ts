// Halloween costumes (third-person Requirements 15 to 18): the fixed lists of Costume and Pet_Costume
// ids, their guards, and the plan each Survivor costume follows: what happens to the hair and each
// accessory, whether a Drape (cape or tail) hangs from it, which clothes tokens it swaps, and where
// the face sits. The meshes are built by costume-parts.ts; the builders read these plans. Friendly
// and silly only: rounded shapes, no spikes, no fangs, no blood, no gore. Only `applyCostume` and `applyPetCostume` touch three (they swap figures); the import cycle with the builders is safe because they run only after both modules loaded.
import { Mesh } from "three";
import type { Group } from "three";
import type { Accessory, HairStyle, PetLook, SurvivorLook } from "../../../model/look.ts";
import type { TokenName } from "../palette.ts";
import type { Kit } from "../primitives.ts";
import { buildPet } from "./pet.ts";
import type { PetFigure } from "./pet.ts";
import { buildCharacter } from "./survivor.ts";
import type { CharacterFigure } from "./survivor.ts";

/** Survivor costumes, in display order (Requirement 15.1). */
export const COSTUMES = ["none", "witch", "vampire", "pumpkin-head", "sheet-ghost", "superhero", "skeleton-pajamas", "cat", "robot-box"] as const;
export type CostumeId = (typeof COSTUMES)[number];

/** Pet costumes, in display order. */
export const PET_COSTUMES = ["none", "pumpkin-collar", "bat-wings", "witch-hat"] as const;
export type PetCostumeId = (typeof PET_COSTUMES)[number];

export function isCostumeId(v: unknown): v is CostumeId {
  return typeof v === "string" && (COSTUMES as readonly string[]).includes(v);
}
export function isPetCostumeId(v: unknown): v is PetCostumeId {
  return typeof v === "string" && (PET_COSTUMES as readonly string[]).includes(v);
}

/**
 * The `costume` field of a Survivor_Look if it holds a valid Costume id, else "none". Lane B adds the
 * optional field to `src/model/look.ts`; until then every look reads as "none".
 */
export function costumeOfLook(look: object): CostumeId {
  const v: unknown = (look as { readonly costume?: unknown }).costume;
  return isCostumeId(v) ? v : "none";
}
/** The `costume` field of a Pet_Look if it holds a valid Pet_Costume id, else "none". */
export function petCostumeOfLook(look: object): PetCostumeId {
  const v: unknown = (look as { readonly costume?: unknown }).costume;
  return isPetCostumeId(v) ? v : "none";
}

/** What a costume does to the hair: keep it, keep it and sit higher on tall styles, or cover it. */
export type HairRule = "show" | "lift" | "hide";
export type DrapeKind = "cape" | "tail";

export interface CostumePlan {
  readonly hair: HairRule;
  /**
   * Per accessory: the head-radius scale it is drawn at (1 on the face, more on top of a covering
   * costume), or null when the costume replaces it or covers it. It never cuts through the costume.
   */
  readonly accessory: Readonly<Record<Accessory, number | null>>;
  readonly drape: DrapeKind | null;
  /** Clothes token swaps; absent means the Survivor_Look's own outfit. */
  readonly shirt?: TokenName;
  readonly sleeve?: TokenName;
  readonly cuff?: TokenName;
  readonly pants?: TokenName;
  /** The trouser belt and the two shirt buttons (off for onesies and boxes). */
  readonly belt: boolean;
  readonly buttons: boolean;
  /** Cartoon bones on the sleeves and legs (the skeleton pajamas). */
  readonly bones: boolean;
  /** The face sits on a covering sheet of this head-radius scale (the eyes in eye holes). */
  readonly faceOnSurface?: number;
  /** The eyes move forward to this head-radius scale, so they show in front of a mask band. */
  readonly eyeForward?: number;
}

const ALL = (scale: number | null): Readonly<Record<Accessory, number | null>> => ({ none: null, glasses: scale, hat: scale, headphones: scale, bow: scale });
const NO_HAT: Readonly<Record<Accessory, number | null>> = { ...ALL(1), hat: null };
const GLASSES_ONLY: Readonly<Record<Accessory, number | null>> = { ...ALL(null), glasses: 1 };

/** Head-radius scale of the bedsheet ghost's sheet over the head. */
export const SHEET_HEAD_SCALE = 1.18;

export const COSTUME_PLANS: Readonly<Record<CostumeId, CostumePlan>> = {
  none: { hair: "show", accessory: ALL(1), drape: null, belt: true, buttons: true, bones: false },
  witch: { hair: "lift", accessory: NO_HAT, drape: "cape", belt: true, buttons: true, bones: false },
  vampire: { hair: "show", accessory: ALL(1), drape: "cape", belt: true, buttons: false, bones: false },
  "pumpkin-head": { hair: "hide", accessory: GLASSES_ONLY, drape: null, belt: true, buttons: true, bones: false },
  "sheet-ghost": { hair: "hide", accessory: ALL(SHEET_HEAD_SCALE), drape: null, sleeve: "costume-sheet", cuff: "costume-sheet", belt: false, buttons: false, bones: false, faceOnSurface: SHEET_HEAD_SCALE },
  superhero: { hair: "show", accessory: ALL(1), drape: "cape", belt: true, buttons: false, bones: false, eyeForward: 0.98 },
  "skeleton-pajamas": { hair: "show", accessory: ALL(1), drape: null, shirt: "costume-suit", sleeve: "costume-suit", cuff: "costume-bone", pants: "costume-suit", belt: false, buttons: false, bones: true },
  cat: { hair: "lift", accessory: NO_HAT, drape: "tail", belt: true, buttons: true, bones: false },
  "robot-box": { hair: "hide", accessory: GLASSES_ONLY, drape: null, sleeve: "costume-robot", cuff: "costume-robot-dark", belt: false, buttons: false, bones: false },
};

/** How far a hat or ears sit above the usual head top for each hair style (head radius 0.3 units). */
export const HAIR_LIFT: Readonly<Record<HairStyle, number>> = {
  "short-crop": 0.01,
  curly: 0.05,
  long: 0.01,
  ponytail: 0,
  bun: 0.14,
  braids: 0,
  coily: 0.17,
  bald: -0.01,
};

/** The costume tokens (checked by a unit test). */
export const COSTUME_TOKENS = [
  "costume-witch",
  "costume-witch-band",
  "costume-cape-dark",
  "costume-cape-lining",
  "costume-pumpkin",
  "costume-pumpkin-dark",
  "costume-stem",
  "costume-sheet",
  "costume-hero",
  "costume-hero-mask",
  "costume-suit",
  "costume-bone",
  "costume-cat",
  "costume-robot",
  "costume-robot-dark",
  "costume-bat",
] as const;

/** Dispose the geometries of a figure (the shared materials stay with the kit's MaterialCache). */
function disposeGeometries(root: Group): void {
  root.traverse((o) => {
    if (o instanceof Mesh) o.geometry.dispose();
  });
}

/** Put `next` where `prev` is in its parent (same child index and transform), and drop `prev`. */
function swapFigure(prev: Group, next: Group): void {
  next.position.copy(prev.position);
  next.quaternion.copy(prev.quaternion);
  next.scale.copy(prev.scale);
  next.visible = prev.visible;
  next.renderOrder = prev.renderOrder;
  const parent = prev.parent;
  if (parent) {
    const index = parent.children.indexOf(prev);
    parent.remove(prev);
    parent.add(next);
    parent.children.splice(parent.children.indexOf(next), 1);
    parent.children.splice(index, 0, next);
  }
  disposeGeometries(prev);
}

/**
 * Dress a Survivor in another Costume: returns a new figure with the same look, Survivor_Type, name
 * and transform, in the old figure's place in its parent. The old figure's geometries are disposed,
 * so give the new figure a new FigureAnimator.
 */
export function applyCostume(figure: CharacterFigure, costume: CostumeId, kit: Kit): CharacterFigure {
  const data = figure.group.userData as { look: SurvivorLook };
  const next = buildCharacter(data.look, kit, { name: figure.group.name, type: figure.type, costume });
  swapFigure(figure.group, next.group);
  return next;
}

/** Dress a pet in another Pet_Costume (same rules as `applyCostume`). */
export function applyPetCostume(figure: PetFigure, costume: PetCostumeId, kit: Kit): PetFigure {
  const data = figure.group.userData as { look: PetLook };
  const next = buildPet(figure.type, data.look, kit, figure.group.name, costume);
  swapFigure(figure.group, next.group);
  return next;
}