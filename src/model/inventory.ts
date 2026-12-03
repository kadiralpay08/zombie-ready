// Household inventory: four counted items and the yes/no items of the Item_Catalog. Pure.
// Item ids are fixed here; the catalog loader checks that items.json uses exactly these ids.

export const COUNT_ITEM_IDS = ["flashlights", "water", "daysOfFood", "blankets"] as const;
export type CountItemId = (typeof COUNT_ITEM_IDS)[number];

export const BOOLEAN_ITEM_IDS = [
  "radio",
  "extraBatteries",
  "powerBank",
  "infantSupplies",
  "canOpener",
  "firstAidKit",
  "spareGlasses",
  "medicationPlanConfirmed",
  "refrigeratedMedicinePlanConfirmed",
  "devicePowerPlanConfirmed",
  "wrenchOrPliers",
  "goBag",
  "localMaps",
  "cash",
  "importantDocuments",
  "petFoodAndWater",
  "dustMasks",
  "shelterInPlaceKit",
  "changeOfClothes",
  "sanitationSupplies",
  "soapOrSanitizer",
  "whistle",
] as const;
export type BooleanItemId = (typeof BOOLEAN_ITEM_IDS)[number];

export type ItemId = CountItemId | BooleanItemId;

/** Upper bound for every count the user types (Requirement 2.5). */
export const MAX_COUNT = 9999;

export interface Inventory {
  /** Water in US gallons at full precision. Never rounded in storage (Requirement 2.4). */
  readonly waterGallons: number;
  readonly flashlights: number;
  readonly daysOfFood: number;
  readonly blankets: number;
  readonly has: Readonly<Record<BooleanItemId, boolean>>;
}

export function emptyInventory(): Inventory {
  const has = Object.fromEntries(BOOLEAN_ITEM_IDS.map((id) => [id, false])) as Record<BooleanItemId, boolean>;
  return { waterGallons: 0, flashlights: 0, daysOfFood: 0, blankets: 0, has };
}

export function isCountItemId(value: unknown): value is CountItemId {
  return typeof value === "string" && (COUNT_ITEM_IDS as readonly string[]).includes(value);
}

export function isBooleanItemId(value: unknown): value is BooleanItemId {
  return typeof value === "string" && (BOOLEAN_ITEM_IDS as readonly string[]).includes(value);
}

export function setHas(inventory: Inventory, id: BooleanItemId, value: boolean): Inventory {
  return { ...inventory, has: { ...inventory.has, [id]: value } };
}

/** Set a whole-number count. Water is set through setWaterGallons instead. */
export function setCount(inventory: Inventory, id: Exclude<CountItemId, "water">, value: number): Inventory {
  return { ...inventory, [id]: value };
}

export function setWaterGallons(inventory: Inventory, gallons: number): Inventory {
  return { ...inventory, waterGallons: gallons };
}