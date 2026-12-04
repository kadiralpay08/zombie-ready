// Household model: survivors, pets, generated labels and flag coupling. Pure.
import { defaultPetLook, defaultSurvivorLook } from "./look.ts";
import type { PetLook, SurvivorLook } from "./look.ts";

export const SURVIVOR_TYPES = ["adult", "teen", "child", "infant", "olderAdult"] as const;
export type SurvivorType = (typeof SURVIVOR_TYPES)[number];

export const SURVIVOR_FLAGS = [
  "wearsGlassesOrContacts",
  "takesMedication",
  "medicationNeedsRefrigeration",
  "usesPoweredMedicalDevice",
] as const;
export type SurvivorFlag = (typeof SURVIVOR_FLAGS)[number];
export type SurvivorFlags = Record<SurvivorFlag, boolean>;

export const PET_TYPES = ["dog", "cat", "other"] as const;
export type PetType = (typeof PET_TYPES)[number];

export interface Survivor {
  readonly id: string;
  readonly type: SurvivorType;
  /** Trimmed name of 1 to 50 characters, or null when the survivor has no name. */
  readonly name: string | null;
  readonly flags: SurvivorFlags;
  /** The saved Survivor_Look (showtime Requirement 34). */
  readonly look: SurvivorLook;
}

export interface Pet {
  readonly id: string;
  readonly type: PetType;
  /** The saved Pet_Look (showtime Requirement 34). */
  readonly look: PetLook;
}

export interface Household {
  readonly survivors: readonly Survivor[];
  readonly pets: readonly Pet[];
}

export const EMPTY_HOUSEHOLD: Household = { survivors: [], pets: [] };

export function noFlags(): SurvivorFlags {
  return {
    wearsGlassesOrContacts: false,
    takesMedication: false,
    medicationNeedsRefrigeration: false,
    usesPoweredMedicalDevice: false,
  };
}

export function isSurvivorType(value: unknown): value is SurvivorType {
  return typeof value === "string" && (SURVIVOR_TYPES as readonly string[]).includes(value);
}

export function isPetType(value: unknown): value is PetType {
  return typeof value === "string" && (PET_TYPES as readonly string[]).includes(value);
}

/** Next free id with the given prefix, for example "s3" after "s1" and "s2". Deterministic. */
function nextId(prefix: string, ids: readonly string[]): string {
  let max = 0;
  for (const id of ids) {
    if (!id.startsWith(prefix)) continue;
    const n = Number(id.slice(prefix.length));
    if (Number.isInteger(n) && n > max) max = n;
  }
  return `${prefix}${max + 1}`;
}

export function addSurvivor(
  household: Household,
  input: { type: SurvivorType; name: string | null; flags?: Partial<SurvivorFlags>; look?: SurvivorLook },
): Household {
  const flags = coupleFlags({ ...noFlags(), ...input.flags });
  const id = nextId("s", household.survivors.map((s) => s.id));
  const survivor: Survivor = { id, type: input.type, name: input.name, flags, look: input.look ?? defaultSurvivorLook(id, input.type) };
  return { ...household, survivors: [...household.survivors, survivor] };
}

export function updateSurvivor(
  household: Household,
  id: string,
  changes: { type?: SurvivorType; name?: string | null; look?: SurvivorLook },
): Household {
  return {
    ...household,
    survivors: household.survivors.map((s) => {
      if (s.id !== id) return s;
      const next = { ...s, ...changes };
      // An infant uses no mobility aid; every other look field stays (Requirements 34.4, 34.8).
      return next.type === "infant" && next.look.mobilityAid !== "none" ? { ...next, look: { ...next.look, mobilityAid: "none" as const } } : next;
    }),
  };
}

export function removeSurvivor(household: Household, id: string): Household {
  return { ...household, survivors: household.survivors.filter((s) => s.id !== id) };
}

export function addPet(household: Household, type: PetType, look?: PetLook): Household {
  const id = nextId("p", household.pets.map((p) => p.id));
  const pet: Pet = { id, type, look: look ?? defaultPetLook(id, type) };
  return { ...household, pets: [...household.pets, pet] };
}

export function updatePet(household: Household, id: string, type: PetType): Household {
  return { ...household, pets: household.pets.map((p) => (p.id === id ? { ...p, type } : p)) };
}

/** Replace one Pet's Pet_Look. The type and every flag-like input stay as they are. */
export function updatePetLook(household: Household, id: string, look: PetLook): Household {
  return { ...household, pets: household.pets.map((p) => (p.id === id ? { ...p, look } : p)) };
}

export function removePet(household: Household, id: string): Household {
  return { ...household, pets: household.pets.filter((p) => p.id !== id) };
}

/** Refrigerated medication implies daily prescription medication (Requirement 1.8). */
function coupleFlags(flags: SurvivorFlags): SurvivorFlags {
  return flags.medicationNeedsRefrigeration ? { ...flags, takesMedication: true } : flags;
}

export type FlagRefusal = "refrigerationRequiresMedication";

export interface SetFlagResult {
  readonly household: Household;
  readonly refused: FlagRefusal | null;
}

/**
 * Set or clear one flag on one survivor and leave the other flags unchanged, except that
 * setting refrigeration also sets daily medication, and clearing daily medication while
 * refrigeration is set is refused.
 */
export function setSurvivorFlag(
  household: Household,
  id: string,
  flag: SurvivorFlag,
  value: boolean,
): SetFlagResult {
  const target = household.survivors.find((s) => s.id === id);
  if (target === undefined) return { household, refused: null };
  if (flag === "takesMedication" && !value && target.flags.medicationNeedsRefrigeration) {
    return { household, refused: "refrigerationRequiresMedication" };
  }
  const flags = coupleFlags({ ...target.flags, [flag]: value });
  return {
    household: {
      ...household,
      survivors: household.survivors.map((s) => (s.id === id ? { ...s, flags } : s)),
    },
    refused: null,
  };
}

/**
 * Number used in the generated label of an unnamed survivor ("child 1", "child 2").
 * Counts only unnamed survivors of the same type, in household order. Null for a named survivor.
 */
export function unnamedNumber(household: Household, id: string): number | null {
  const target = household.survivors.find((s) => s.id === id);
  if (target === undefined || target.name !== null) return null;
  let n = 0;
  for (const s of household.survivors) {
    if (s.name !== null || s.type !== target.type) continue;
    n += 1;
    if (s.id === id) return n;
  }
  return null;
}

/** Display label: the survivor's name, or "<type label> <n>" for an unnamed survivor. */
export function survivorLabel(
  household: Household,
  survivor: Survivor,
  typeLabel: (type: SurvivorType) => string,
): string {
  if (survivor.name !== null) return survivor.name;
  return `${typeLabel(survivor.type)} ${unnamedNumber(household, survivor.id) ?? 1}`;
}

export function survivorCount(household: Household): number {
  return household.survivors.length;
}

export function hasFlag(household: Household, flag: SurvivorFlag): boolean {
  return household.survivors.some((s) => s.flags[flag]);
}

export function hasType(household: Household, type: SurvivorType): boolean {
  return household.survivors.some((s) => s.type === type);
}