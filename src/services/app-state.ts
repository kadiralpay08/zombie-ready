// The persisted App state and its validator, shared by Storage and export/import so that
// both accept exactly the same data (Requirement 9). No DOM access.
import { EMPTY_HOUSEHOLD, SURVIVOR_FLAGS, isPetType, isSurvivorType } from "../model/household.ts";
import { BADGE_IDS, isBadgeId } from "../sim/badges.ts";
import type { BadgeId } from "../sim/badges.ts";
import type { Household, Pet, Survivor, SurvivorFlags } from "../model/household.ts";
import { BOOLEAN_ITEM_IDS, MAX_COUNT, emptyInventory } from "../model/inventory.ts";
import type { Inventory } from "../model/inventory.ts";
import { PLAN_ITEM_IDS, PLAN_NOTE_MAX_LENGTH, emptyPlan } from "../model/plan.ts";
import type { Plan } from "../model/plan.ts";
import { isThreatId } from "../model/threat.ts";
import type { ThreatId } from "../model/threat.ts";
import type { UnitSystem } from "../model/units.ts";
import { NAME_MAX_LENGTH } from "../model/validation.ts";
import { DEFAULT_MUSIC_ON, DEFAULT_MUSIC_VOLUME } from "../sim/music-mix.ts";

export const STATE_VERSION = 1;

export interface AppState {
  readonly v: typeof STATE_VERSION;
  readonly household: Household;
  readonly inventory: Inventory;
  readonly plan: Plan;
  readonly threat: ThreatId | null;
  readonly unitSystem: UnitSystem;
  /** Hours survived on the last run, so the replay delta still works after a reload. */
  readonly lastResult: { readonly hoursSurvived: number } | null;
  /** Earned Badges, a sorted list without duplicates. */
  readonly badges: readonly BadgeId[];
  readonly settings: Settings;
}

export interface Settings {
  readonly soundOn: boolean;
  readonly noTimer: boolean;
  /** Music_Toggle (soundtrack spec, Lane F). Missing means the default: on. */
  readonly musicOn?: boolean;
  /** Music_Volume in percent, a whole number from 0 to 100. Missing means the default: 35. */
  readonly musicVolume?: number;
}

export const DEFAULT_SETTINGS: Settings = { soundOn: false, noTimer: false };

export function emptyState(): AppState {
  return {
    v: STATE_VERSION,
    household: EMPTY_HOUSEHOLD,
    inventory: emptyInventory(),
    plan: emptyPlan(),
    threat: null,
    unitSystem: "us",
    lastResult: null,
    badges: [],
    settings: DEFAULT_SETTINGS,
  };
}

export type StateProblemCode = "parse" | "version" | "shape" | "range" | "tooLarge";

/** The first problem found, with the path of the offending value (for example "household.survivors[1].name"). */
export interface StateProblem {
  readonly code: StateProblemCode;
  readonly path: string;
}

export type StateCheck = { readonly ok: true; readonly state: AppState } | { readonly ok: false; readonly problem: StateProblem };

class Problem extends Error {
  readonly problem: StateProblem;
  constructor(code: StateProblemCode, path: string) {
    super(`${code} at ${path}`);
    this.problem = { code, path };
  }
}

const fail = (code: StateProblemCode, path: string): never => {
  throw new Problem(code, path);
};
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const obj = (v: unknown, path: string): Record<string, unknown> => (isObj(v) ? v : fail("shape", path));
const bool = (v: unknown, path: string): boolean => (typeof v === "boolean" ? v : fail("shape", path));
const str = (v: unknown, path: string): string => (typeof v === "string" ? v : fail("shape", path));

function wholeNumber(v: unknown, path: string, max: number): number {
  if (typeof v !== "number") return fail("shape", path);
  if (!Number.isInteger(v) || v < 0 || v > max) return fail("range", path);
  return v;
}

function survivor(raw: unknown, path: string): Survivor {
  const s = obj(raw, path);
  const id = str(s.id, `${path}.id`);
  if (id === "") fail("range", `${path}.id`);
  if (!isSurvivorType(s.type)) return fail("range", `${path}.type`);
  let name: string | null = null;
  if (s.name !== null) {
    name = str(s.name, `${path}.name`);
    if (name.trim() !== name || name === "" || [...name].length > NAME_MAX_LENGTH) fail("range", `${path}.name`);
  }
  const f = obj(s.flags, `${path}.flags`);
  const flags = Object.fromEntries(SURVIVOR_FLAGS.map((k) => [k, bool(f[k], `${path}.flags.${k}`)])) as SurvivorFlags;
  if (flags.medicationNeedsRefrigeration && !flags.takesMedication) fail("range", `${path}.flags.takesMedication`);
  return { id, type: s.type, name, flags };
}

function pet(raw: unknown, path: string): Pet {
  const p = obj(raw, path);
  const id = str(p.id, `${path}.id`);
  if (id === "") fail("range", `${path}.id`);
  if (!isPetType(p.type)) return fail("range", `${path}.type`);
  return { id, type: p.type };
}

function list<T>(raw: unknown, path: string, item: (v: unknown, p: string) => T & { id: string }): T[] {
  if (!Array.isArray(raw)) return fail("shape", path);
  const out = raw.map((v, i) => item(v, `${path}[${i}]`));
  const ids = new Set<string>();
  out.forEach((v, i) => {
    if (ids.has(v.id)) fail("range", `${path}[${i}].id`);
    ids.add(v.id);
  });
  return out;
}

function household(raw: unknown): Household {
  const h = obj(raw, "household");
  return { survivors: list(h.survivors, "household.survivors", survivor), pets: list(h.pets, "household.pets", pet) };
}

function inventory(raw: unknown): Inventory {
  const i = obj(raw, "inventory");
  const water = i.waterGallons;
  if (typeof water !== "number") fail("shape", "inventory.waterGallons");
  if (!Number.isFinite(water) || (water as number) < 0 || (water as number) > MAX_COUNT) fail("range", "inventory.waterGallons");
  const has = obj(i.has, "inventory.has");
  return {
    waterGallons: water as number,
    flashlights: wholeNumber(i.flashlights, "inventory.flashlights", MAX_COUNT),
    daysOfFood: wholeNumber(i.daysOfFood, "inventory.daysOfFood", MAX_COUNT),
    blankets: wholeNumber(i.blankets, "inventory.blankets", MAX_COUNT),
    // A yes/no item added in a later version is missing from older saves; it starts unchecked.
    has: Object.fromEntries(
      BOOLEAN_ITEM_IDS.map((k) => [k, has[k] === undefined ? false : bool(has[k], `inventory.has.${k}`)]),
    ) as Inventory["has"],
  };
}

function plan(raw: unknown): Plan {
  const p = obj(raw, "plan");
  const items = obj(p.items, "plan.items");
  const notes = obj(p.notes, "plan.notes");
  const note = (k: "meetingPlace" | "outOfAreaContact"): string => {
    const v = str(notes[k], `plan.notes.${k}`);
    return [...v].length > PLAN_NOTE_MAX_LENGTH ? fail("range", `plan.notes.${k}`) : v;
  };
  return {
    items: Object.fromEntries(PLAN_ITEM_IDS.map((k) => [k, bool(items[k], `plan.items.${k}`)])) as Plan["items"],
    notes: { meetingPlace: note("meetingPlace"), outOfAreaContact: note("outOfAreaContact") },
  };
}

/** Badges and settings are missing from older saves: a missing field takes its default, a wrong one is a problem. */
function badges(raw: unknown): BadgeId[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return fail("shape", "badges");
  raw.forEach((b, i) => {
    if (!isBadgeId(b)) fail("range", `badges[${i}]`);
  });
  return BADGE_IDS.filter((id) => raw.includes(id)).sort();
}

function settings(raw: unknown): Settings {
  if (raw === undefined) return DEFAULT_SETTINGS;
  const s = obj(raw, "settings");
  return {
    soundOn: s.soundOn === undefined ? false : bool(s.soundOn, "settings.soundOn"),
    noTimer: s.noTimer === undefined ? false : bool(s.noTimer, "settings.noTimer"),
    ...musicFields(s),
  };
}

/** The music settings (soundtrack spec, Requirement 8.5): copied only when present, so older states round-trip unchanged. */
function musicFields(s: Record<string, unknown>): Pick<Settings, "musicOn" | "musicVolume"> {
  const out: { musicOn?: boolean; musicVolume?: number } = {};
  if (s.musicOn !== undefined) out.musicOn = bool(s.musicOn, "settings.musicOn");
  if (s.musicVolume !== undefined) out.musicVolume = wholeNumber(s.musicVolume, "settings.musicVolume", 100);
  return out;
}

/** The Music_Toggle and Music_Volume with their defaults filled in. */
export function musicSettings(settings: Settings): { readonly musicOn: boolean; readonly musicVolume: number } {
  return { musicOn: settings.musicOn ?? DEFAULT_MUSIC_ON, musicVolume: settings.musicVolume ?? DEFAULT_MUSIC_VOLUME };
}

/** Validate any parsed value as an AppState. Unknown extra fields are ignored. */
export function checkState(raw: unknown): StateCheck {
  try {
    const s = obj(raw, "(root)");
    if (s.v !== STATE_VERSION) fail("version", "v");
    if (s.threat !== null && !isThreatId(s.threat)) fail("range", "threat");
    if (s.unitSystem !== "us" && s.unitSystem !== "metric") fail("range", "unitSystem");
    let lastResult: AppState["lastResult"] = null;
    if (s.lastResult !== null && s.lastResult !== undefined) {
      const r = obj(s.lastResult, "lastResult");
      lastResult = { hoursSurvived: wholeNumber(r.hoursSurvived, "lastResult.hoursSurvived", 72) };
    }
    const state: AppState = {
      v: STATE_VERSION,
      household: household(s.household),
      inventory: inventory(s.inventory),
      plan: plan(s.plan),
      threat: s.threat as ThreatId | null,
      unitSystem: s.unitSystem as UnitSystem,
      lastResult,
      badges: badges(s.badges),
      settings: settings(s.settings),
    };
    return { ok: true, state };
  } catch (e) {
    if (e instanceof Problem) return { ok: false, problem: e.problem };
    throw e;
  }
}

/** Parse JSON text and validate it as an AppState. */
export function parseState(text: string): StateCheck {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, problem: { code: "parse", path: "(root)" } };
  }
  return checkState(raw);
}