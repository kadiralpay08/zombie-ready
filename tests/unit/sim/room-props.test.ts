import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { PROP_IDS, ROOM_PROPS, propsOf } from "../../../src/sim/room-props.ts";

// Requirement 2.2 to 2.9: the Props each Room_Illustration shows.
describe("room props", () => {
  it("lists the Props of Requirement 2 for every Stage_Room", () => {
    expect(propsOf("kitchen")).toEqual(["stove", "fridge", "table"]);
    expect(propsOf("garage")).toEqual(["car", "generator", "tool-wall"]);
    expect(propsOf("basement")).toEqual(["stairs", "shelves", "water-heater"]);
    expect(propsOf("bedroom")).toEqual(["bed", "lamp"]);
    expect(propsOf("bathroom")).toEqual(["tub"]);
    expect(propsOf("livingRoom")).toEqual(["sofa", "tv", "window"]);
    expect(propsOf("frontDoor")).toEqual(["door", "coat-hooks"]);
    expect(propsOf("yard")).toEqual(["fence", "trees", "moon"]);
  });

  it("covers exactly the eight rooms, with unique kebab-case Prop ids", () => {
    expect(Object.keys(ROOM_PROPS).sort()).toEqual([...STAGE_ROOM_IDS].sort());
    expect(PROP_IDS).toHaveLength(20);
    expect(new Set(PROP_IDS).size).toBe(PROP_IDS.length);
    for (const id of PROP_IDS) expect(id).toMatch(/^[a-z]+(?:-[a-z]+)*$/);
  });
});
