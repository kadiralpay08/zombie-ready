import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { defaultPetLook, defaultSurvivorLook } from "../../../src/model/look.ts";
import { ROOM_PROPS } from "../../../src/sim/room-props.ts";
import type { SceneAvatar } from "../../../src/sim/scene.ts";
import { CAST_MAX, SIMPLE_ROOM_GRID, castLabels, lookAttributes, lookColors } from "../../../src/ui/components/simple-stage.ts";
import { ALL_ROOM_ART, roomArt, roomPropIds } from "../../../src/ui/svg/rooms.ts";

const count = (markup: string, pattern: RegExp): number => (markup.match(pattern) ?? []).length;
const shapeCount = (markup: string): number => count(markup, /<(rect|circle|ellipse|path|g|svg)\b/g);

describe("Simple_Stage room art", () => {
  it("draws exactly the Props of Requirement 2 in every room, each marked data-prop", () => {
    for (const room of STAGE_ROOM_IDS) {
      const markup = roomArt(room);
      const drawn = [...markup.matchAll(/data-prop="([^"]+)"/g)].map((m) => m[1]);
      expect(drawn, room).toEqual([...ROOM_PROPS[room]]);
      expect(roomPropIds(room)).toEqual(ROOM_PROPS[room]);
    }
  });

  it("is decorative, holds no text and no raw colors", () => {
    for (const room of STAGE_ROOM_IDS) {
      const markup = ALL_ROOM_ART[room];
      expect(markup).toContain('aria-hidden="true"');
      expect(markup).toContain("data-decorative");
      expect(markup).not.toMatch(/<(text|title|desc)\b/);
      expect(markup).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(|fill="|stroke="/);
    }
  });

  it("uses rounded shapes only: no polygons, and every furniture rect is rounded", () => {
    for (const room of STAGE_ROOM_IDS) {
      const markup = ALL_ROOM_ART[room];
      expect(markup).not.toMatch(/<(polygon|polyline)\b/);
      for (const rect of (markup.match(/<rect\b[^>]*>/g) ?? []).filter((r) => !/class="r-(wall|floor)"/.test(r))) expect(rect, `${room}: ${rect}`).toMatch(/\brx="/);
    }
  });

  it("keeps all eight rooms far under the 1200-element Simple budget", () => {
    const total = STAGE_ROOM_IDS.reduce((sum, room) => sum + shapeCount(ALL_ROOM_ART[room]), 0);
    expect(total).toBeLessThan(400);
  });

  it("gives every room a lit-or-dark window or a window Prop", () => {
    for (const room of STAGE_ROOM_IDS) {
      if (room === "yard" || room === "garage" || room === "basement") continue;
      expect(ALL_ROOM_ART[room], room).toContain("r-window");
    }
  });
});

describe("Simple_Stage grid", () => {
  it("places the eight rooms on distinct cells of the 4 x 2 grid", () => {
    const cells = STAGE_ROOM_IDS.map((r) => `${SIMPLE_ROOM_GRID[r].col},${SIMPLE_ROOM_GRID[r].row}`);
    expect(new Set(cells).size).toBe(8);
  });
});

describe("Cast_Strip helpers", () => {
  const survivor = (id: string, type: "adult" | "infant"): SceneAvatar => ({ memberId: id, type, reaction: "idle", look: defaultSurvivorLook(id, type) });
  const dog: SceneAvatar = { memberId: "p1", type: "dog", reaction: "idle", look: defaultPetLook("p1", "dog") };

  it("numbers generated labels per type and capitalizes them", () => {
    const labels = castLabels([survivor("a", "adult"), survivor("b", "adult"), survivor("c", "infant"), dog]);
    expect([...labels.values()]).toEqual(["Adult 1", "Adult 2", "Infant 1", "Dog 1"]);
  });

  it("carries the look attributes of Requirement 32.5", () => {
    const s = lookAttributes(defaultSurvivorLook("a", "adult"));
    expect(Object.keys(s).sort()).toEqual(
      ["data-look-accessory", "data-look-hair-color", "data-look-hair-style", "data-look-mobility", "data-look-outfit", "data-look-skin"],
    );
    expect(Object.keys(lookAttributes(defaultPetLook("p1", "dog"))).sort()).toEqual(["data-look-coat", "data-look-collar", "data-look-pattern"]);
  });

  it("maps look colors to Design_Token references, never to raw colors", () => {
    const survivorColors = Object.values(lookColors(defaultSurvivorLook("a", "adult")));
    const petColors = Object.values(lookColors(defaultPetLook("p1", "dog")));
    for (const v of [...survivorColors, ...petColors]) expect(v).toMatch(/^var\(--[a-z0-9-]+\)$/);
  });

  it("shows at most eight avatars", () => {
    expect(CAST_MAX).toBe(8);
  });
});
