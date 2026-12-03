import { describe, expect, it } from "vitest";
import eventsJson from "../../../src/data/events.json";
import roomMapJson from "../../../src/data/room-map.json";
import en from "../../../src/i18n/en.json";
import { loadEvents } from "../../../src/data/loaders/events.loader.ts";
import { STAGE_ROOM_IDS, loadRoomMap } from "../../../src/data/loaders/room-map.loader.ts";
import { CatalogValidationError } from "../../../src/data/loaders/validate.ts";
import { bundledCatalogs } from "../../../src/data/catalogs.ts";

const strings: Record<string, string> = en;
const events = loadEvents(eventsJson, strings);
const clone = (): Record<string, unknown> => structuredClone(roomMapJson) as Record<string, unknown>;

function rejection(raw: unknown): CatalogValidationError {
  try {
    loadRoomMap(raw, events);
  } catch (e) {
    expect(e).toBeInstanceOf(CatalogValidationError);
    return e as CatalogValidationError;
  }
  throw new Error("expected the Room_Map to be rejected");
}

describe("room map", () => {
  it("assigns exactly one known room to every event", () => {
    const map = loadRoomMap(roomMapJson, events);
    expect(Object.keys(map).sort()).toEqual(events.map((e) => e.id).sort());
    for (const room of Object.values(map)) expect(STAGE_ROOM_IDS).toContain(room);
  });

  it("puts the hiss in the kitchen and the generator in the garage", () => {
    const map = loadRoomMap(roomMapJson, events);
    expect(map["hiss-in-the-kitchen"]).toBe("kitchen");
    expect(map["the-generator-in-the-garage"]).toBe("garage");
  });

  it("rejects an event with no room, naming the Room_Map and the event", () => {
    const c = clone();
    delete c["dinner-in-the-dark"];
    const e = rejection(c);
    expect(e.catalogName).toBe("roomMap");
    expect(e.entryId).toBe("dinner-in-the-dark");
    expect(e.message).toContain("roomMap");
  });

  it("rejects an unknown room, naming the Room_Map and the event", () => {
    const c = clone();
    c["bad-air"] = "attic";
    const e = rejection(c);
    expect(e.catalogName).toBe("roomMap");
    expect(e.entryId).toBe("bad-air");
    expect(e.reason).toContain("unknown room");
  });

  it("rejects an entry for an event that does not exist", () => {
    const c = clone();
    c["nope"] = "kitchen";
    expect(rejection(c).entryId).toBe("nope");
  });

  it("rejects moving the kitchen or garage events", () => {
    const a = clone();
    a["hiss-in-the-kitchen"] = "yard";
    expect(rejection(a).entryId).toBe("hiss-in-the-kitchen");
    const b = clone();
    b["the-generator-in-the-garage"] = "yard";
    expect(rejection(b).entryId).toBe("the-generator-in-the-garage");
  });

  it("rejects a root that is not an object", () => {
    expect(rejection([]).entryId).toBe("(root)");
  });

  it("every room has a name in en.json and the bundled catalogs expose the map", () => {
    for (const room of STAGE_ROOM_IDS) expect(strings[`room.${room}`]).toBeTruthy();
    expect(bundledCatalogs(strings).roomMap["hiss-in-the-kitchen"]).toBe("kitchen");
  });
});
