import { describe, expect, it } from "vitest";
import itemsJson from "../../../src/data/items.json";
import searchSpotsJson from "../../../src/data/search-spots.json";
import en from "../../../src/i18n/en.json";
import {
  applicableItemsOf,
  bundledCatalogs,
  itemsOf,
  roomOf,
  searchSpots,
  spotOf,
} from "../../../src/data/catalogs.ts";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import {
  MEETING_ITEM_IDS,
  PHYSICAL_ITEM_IDS,
  loadSearchSpots,
} from "../../../src/data/loaders/search-spots.loader.ts";
import { CatalogValidationError } from "../../../src/data/loaders/validate.ts";
import { EMPTY_HOUSEHOLD, addPet, addSurvivor } from "../../../src/model/household.ts";

const strings: Record<string, string> = en;
type RawSpot = { id: unknown; room: unknown; itemIds: unknown[] } & Record<string, unknown>;
const clone = (): RawSpot[] => structuredClone(searchSpotsJson) as RawSpot[];
const spot = (raw: RawSpot[], id: string): RawSpot => raw.find((s) => s.id === id)!;

function rejection(raw: unknown): CatalogValidationError {
  try {
    loadSearchSpots(raw);
  } catch (e) {
    expect(e).toBeInstanceOf(CatalogValidationError);
    const err = e as CatalogValidationError;
    expect(err.catalogName).toBe("searchSpotMap");
    expect(err.message).toContain("searchSpotMap");
    return err;
  }
  throw new Error("expected the Search_Spot_Map to be rejected");
}

const REQUIRED: Record<string, [string, string[]]> = {
  pantry: ["kitchen", ["water", "daysOfFood", "canOpener"]],
  junkDrawer: ["kitchen", ["extraBatteries", "whistle"]],
  petCorner: ["kitchen", ["petFoodAndWater"]],
  hallShelf: ["frontDoor", ["flashlights", "radio"]],
  hallCloset: ["frontDoor", ["goBag"]],
  chargingShelf: ["livingRoom", ["powerBank"]],
  blanketBasket: ["livingRoom", ["blankets"]],
  bedsideTable: ["bedroom", ["spareGlasses", "cash"]],
  dresser: ["bedroom", ["changeOfClothes", "infantSupplies"]],
  deskDrawer: ["bedroom", ["importantDocuments"]],
  medicineCabinet: ["bathroom", ["firstAidKit", "soapOrSanitizer"]],
  underSink: ["bathroom", ["sanitationSupplies"]],
  toolWall: ["garage", ["wrenchOrPliers"]],
  car: ["garage", ["localMaps"]],
  basementShelves: ["basement", ["dustMasks"]],
  gardenShed: ["yard", ["shelterInPlaceKit"]],
};

describe("Search_Spot_Map", () => {
  it("holds exactly the 16 spots and items of Requirement 35.3", () => {
    const map = loadSearchSpots(searchSpotsJson);
    expect(map).toHaveLength(16);
    expect(Object.fromEntries(map.map((s) => [s.id, [s.room, [...s.itemIds]]]))).toEqual(REQUIRED);
  });

  it("splits items.json into 23 Physical_Items and 10 Meeting_Items", () => {
    const ids = itemsJson.map((i) => i.id);
    expect(PHYSICAL_ITEM_IDS).toHaveLength(23);
    expect(MEETING_ITEM_IDS).toHaveLength(10);
    expect([...PHYSICAL_ITEM_IDS, ...MEETING_ITEM_IDS].sort()).toEqual([...ids].sort());
  });

  it("gives every Physical_Item one spot and lookups agree", () => {
    for (const item of PHYSICAL_ITEM_IDS) {
      const s = spotOf(item);
      expect(itemsOf(s)).toContain(item);
      expect(roomOf(item)).toBe(REQUIRED[s]![0]);
    }
    for (const item of MEETING_ITEM_IDS) expect(() => spotOf(item)).toThrow(/no spot/);
    expect(searchSpots()).toHaveLength(16);
    expect(bundledCatalogs(strings).searchSpots).toHaveLength(16);
  });

  it("keeps the counted items in their spots", () => {
    expect(spotOf("flashlights")).toBe("hallShelf");
    expect(spotOf("water")).toBe("pantry");
    expect(spotOf("daysOfFood")).toBe("pantry");
    expect(spotOf("blankets")).toBe("blanketBasket");
  });

  it("lists only the applicable items of a spot", () => {
    const plain = addSurvivor(EMPTY_HOUSEHOLD, { type: "adult", name: null });
    expect(applicableItemsOf("petCorner", plain)).toEqual([]);
    expect(applicableItemsOf("dresser", plain)).toEqual(["changeOfClothes"]);
    expect(applicableItemsOf("bedsideTable", plain)).toEqual(["cash"]);
    const full = addPet(
      addSurvivor(addSurvivor(plain, { type: "infant", name: null }), {
        type: "adult",
        name: null,
        flags: { wearsGlassesOrContacts: true },
      }),
      "dog",
    );
    expect(applicableItemsOf("petCorner", full)).toEqual(["petFoodAndWater"]);
    expect(applicableItemsOf("dresser", full)).toEqual(["changeOfClothes", "infantSupplies"]);
    expect(applicableItemsOf("bedsideTable", full)).toEqual(["spareGlasses", "cash"]);
  });

  it("names every spot in en.json with a go-and-check line and no numbers", () => {
    for (const s of searchSpots()) {
      expect(strings[`spot.${s.id}.name`], s.id).toBeTruthy();
      const check = strings[`spot.${s.id}.check`];
      expect(check, s.id).toMatch(/^Go and /);
      expect(check, s.id).not.toMatch(/\d/);
    }
    for (const room of STAGE_ROOM_IDS) expect(strings[`room.${room}`]).toBeTruthy();
  });

  it("rejects an item with no spot, naming the item", () => {
    const raw = clone().filter((s) => s.id !== "car");
    const e = rejection(raw);
    expect(e.entryId).toBe("localMaps");
    expect(e.reason).toContain("no spot");
  });

  it("rejects an item in several spots, naming the item", () => {
    const raw = clone();
    spot(raw, "car").itemIds.push("whistle");
    const e = rejection(raw);
    expect(e.entryId).toBe("whistle");
    expect(e.reason).toContain("several spots");
  });

  it("rejects a Meeting_Item with a spot", () => {
    const raw = clone();
    spot(raw, "car").itemIds.push("carHalfFull");
    expect(rejection(raw).entryId).toBe("carHalfFull");
  });

  it("rejects an empty spot, naming the spot", () => {
    const raw = clone();
    spot(raw, "petCorner").itemIds = [];
    const e = rejection(raw);
    expect(e.entryId).toBe("petCorner");
    expect(e.reason).toContain("empty");
  });

  it("rejects an unknown room, naming the spot", () => {
    const raw = clone();
    spot(raw, "gardenShed").room = "attic";
    const e = rejection(raw);
    expect(e.entryId).toBe("gardenShed");
    expect(e.reason).toContain("unknown room");
  });

  it("rejects a room without an always-applicable item, naming the room", () => {
    const raw = clone();
    // The kitchen keeps only the pet corner; the pantry and junk drawer move to the yard.
    spot(raw, "pantry").room = "yard";
    spot(raw, "junkDrawer").room = "yard";
    const e = rejection(raw);
    expect(e.entryId).toBe("kitchen");
    expect(e.reason).toContain("always-applicable");
  });

  it("rejects unknown items, duplicate spots, extra fields and a bad root", () => {
    const a = clone();
    spot(a, "car").itemIds.push("jetpack");
    expect(rejection(a).entryId).toBe("jetpack");
    const b = clone();
    b.push({ id: "car", room: "garage", itemIds: ["localMaps"] });
    expect(rejection(b).reason).toMatch(/duplicate id|several spots/);
    const c = clone();
    spot(c, "car").quantity = 2;
    expect(rejection(c).entryId).toBe("car");
    expect(rejection({}).entryId).toBe("(root)");
  });
});
