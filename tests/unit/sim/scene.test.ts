import { describe, expect, it } from "vitest";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { noFlags } from "../../../src/model/household.ts";
import { emptyInventory } from "../../../src/model/inventory.ts";
import { defaultPetLook, defaultSurvivorLook } from "../../../src/model/look.ts";
import type { SurvivorLook } from "../../../src/model/look.ts";
import { cutawayFor } from "../../../src/sim/house-layout.ts";
import { dawnMix } from "../../../src/sim/lighting.ts";
import { ROOM_PROPS } from "../../../src/sim/room-props.ts";
import { DEFAULT_ROOM, buildSceneState, forRenderer } from "../../../src/sim/scene.ts";
import type { SceneInput } from "../../../src/sim/scene.ts";
import { stageItemProps } from "../../../src/sim/stage-items.ts";
import { parseScene, serializeScene } from "../../../src/sim/scene-mirror.ts";

const savedLook: SurvivorLook = { skinTone: "skin-5", hairStyle: "curly", hairColor: "auburn", outfitColor: "outfit-3", accessory: "glasses", mobilityAid: "wheelchair" };

const base: SceneInput = {
  renderer: "3d",
  household: {
    survivors: [
      { id: "s1", type: "adult", name: "Secret Name", flags: noFlags(), look: savedLook },
      { id: "s2", type: "infant", name: null, flags: noFlags(), look: defaultSurvivorLook("s2", "infant") },
    ],
    pets: [{ id: "p1", type: "dog", look: defaultPetLook("p1", "dog") }],
  },
  inventory: { ...emptyInventory(), flashlights: 2 },
  threat: "hurricane",
  roomMap: { "lights-out": "livingRoom", "the-generator-in-the-garage": "garage" },
  card: null,
  dawnCelebration: false,
  hour: 0,
  presentedEventIds: [],
  fallHour: null,
  reduced: false,
  aspect: 1.6,
  quality: "high",
  cameraMoving: false,
  contextLost: false,
};

describe("buildSceneState", () => {
  it("lists all eight rooms with their Props and focuses the Room_Map room of the card", () => {
    const s = buildSceneState({ ...base, card: { kind: "event", eventId: "the-generator-in-the-garage", passed: true, meterAfter: 80 } });
    expect(s.rooms.map((r) => r.room)).toEqual([...STAGE_ROOM_IDS]);
    for (const r of s.rooms) expect(r.props).toEqual(ROOM_PROPS[r.room]);
    expect(s.room).toBe("garage");
    expect(s.liftedWalls).toEqual(cutawayFor("garage", 1.6));
    expect(buildSceneState(base).room).toBe(DEFAULT_ROOM);
  });

  it("uses the saved look when present and the Default_Look otherwise", () => {
    const s = buildSceneState(base);
    expect(s.avatars.map((a) => a.memberId)).toEqual(["s1", "s2", "p1"]);
    expect(s.avatars[0]!.look).toEqual(savedLook);
    expect(s.avatars[1]!.look).toEqual(defaultSurvivorLook("s2", "infant"));
    expect(s.avatars[2]!.look).toEqual(defaultPetLook("p1", "dog"));
  });

  it("sets reactions and the Wick expression from the card", () => {
    const pass = buildSceneState({ ...base, card: { kind: "event", eventId: "lights-out", passed: true, meterAfter: 90 } });
    expect(pass.avatars.every((a) => a.reaction === "cheer")).toBe(true);
    expect(pass.wick.expression).toBe("cheer");
    const fall = buildSceneState({ ...base, card: { kind: "event", eventId: "lights-out", passed: false, meterAfter: 0 } });
    expect(fall.avatars[0]!.reaction).toBe("zombified");
    expect(fall.wick.expression).toBe("wince");
    const wrong = buildSceneState({ ...base, card: { kind: "decision", room: "kitchen", answer: "wrong" } });
    expect(wrong.room).toBe("kitchen");
    expect(wrong.avatars[0]!.reaction).toBe("shrug");
    expect(buildSceneState({ ...base, dawnCelebration: true }).avatars[0]!.reaction).toBe("celebrate");
  });

  it("turns the lights out and shows the beam only after Lights out with a flashlight", () => {
    const before = buildSceneState(base);
    expect([before.lights, before.windows, before.flashlight, before.flashlightBeam]).toEqual(["on", "lit", "off", "off"]);
    const after = buildSceneState({ ...base, hour: 3, presentedEventIds: ["the-warning", "lights-out"] });
    expect([after.lights, after.windows, after.flashlight, after.flashlightBeam]).toEqual(["off", "dark", "on", "on"]);
    const none = buildSceneState({ ...base, hour: 3, presentedEventIds: ["lights-out"], inventory: emptyInventory() });
    expect([none.flashlight, none.flashlightBeam]).toEqual(["off", "off"]);
  });

  it("darkens the far windows from hour 0 under a power outage only", () => {
    expect(buildSceneState({ ...base, threat: "powerOutage" }).farWindows).toBe("dark");
    expect(buildSceneState(base).farWindows).toBe("lit");
  });

  it("under Simple: no beam, no lifted walls, quality simple", () => {
    const s = buildSceneState({ ...base, renderer: "simple", presentedEventIds: ["lights-out"] });
    expect(s.flashlight).toBe("on");
    expect(s.flashlightBeam).toBe("off");
    expect(s.liftedWalls).toEqual([]);
    expect(s.quality).toBe("simple");
  });

  it("starts weather, particles and preview at their neutral values and takes items from stageItemProps and holds dawn at the Fall_Hour", () => {
    const s = buildSceneState({ ...base, hour: 72, fallHour: 50, reduced: true, cameraMoving: true });
    expect([s.weather, s.particles, s.shakeCount, s.waterLevel, s.preview]).toEqual([[], 0, 0, 0, null]);
    expect(s.items).toEqual(stageItemProps(base.household, base.inventory));
    expect(s.dawnMix).toBe(Math.round(dawnMix(50) * 100) / 100);
    expect([s.motion, s.camera]).toEqual(["reduced", "still"]);
  });
});

describe("dawnMix", () => {
  it("is 0 up to hour 40, 1 at hour 72 and never decreases", () => {
    expect(dawnMix(0)).toBe(0);
    expect(dawnMix(40)).toBe(0);
    expect(dawnMix(72)).toBe(1);
    expect(dawnMix(100)).toBe(1);
    let last = 0;
    for (let h = 0; h <= 80; h += 0.5) {
      expect(dawnMix(h)).toBeGreaterThanOrEqual(last);
      last = dawnMix(h);
    }
  });
});

describe("Scene_Mirror", () => {
  it("round-trips the Scene_State, including lifted walls, beam, quality, items and preview", () => {
    const s = buildSceneState({ ...base, hour: 56, presentedEventIds: ["lights-out"], card: { kind: "event", eventId: "the-generator-in-the-garage", passed: false, meterAfter: 12 } });
    expect(parseScene(serializeScene(s))).toEqual(s);
    const extra = {
      ...s,
      weather: ["fog", "rain"],
      items: [{ itemId: "flashlights", spot: "kitchen-drawer", room: "kitchen" as const, held: true }],
      preview: { memberId: "s1", type: "adult" as const, renderer: "3d" as const, look: savedLook, turntable: "paused" as const },
    };
    expect(parseScene(serializeScene(extra))).toEqual(extra);
    const simple = buildSceneState({ ...base, renderer: "simple" });
    expect(parseScene(serializeScene(simple))).toEqual(simple);
  });

  it("writes the root attributes of Requirement 50 with zero counters under Simple", () => {
    const s = buildSceneState({ ...base, presentedEventIds: ["lights-out"], hour: 60 });
    const m = serializeScene(s, { frames: 9, drawCalls: 80, triangles: 5000, dpr: 2 });
    expect(m.attrs["data-flashlight-beam"]).toBe("on");
    expect(m.attrs["data-lifted-walls"]).toBe(s.liftedWalls.join(" "));
    expect(m.attrs["data-quality"]).toBe("high");
    expect(m.attrs["data-dawn-mix"]).toBe(s.dawnMix.toFixed(2));
    expect(m.attrs["data-draw-calls"]).toBe("80");
    const sm = serializeScene(buildSceneState({ ...base, renderer: "simple" }), { frames: 9, drawCalls: 80, triangles: 5000, dpr: 2 });
    expect([sm.attrs["data-frames"], sm.attrs["data-draw-calls"], sm.attrs["data-triangles"]]).toEqual(["0", "0", "0"]);
    expect(sm.attrs["data-lifted-walls"]).toBe("");
    expect(sm.attrs["data-quality"]).toBe("simple");
  });

  it("holds member ids and look attributes, never typed names", () => {
    const m = serializeScene(buildSceneState(base));
    const text = JSON.stringify(m);
    expect(text).not.toContain("Secret Name");
    const s1 = m.children.find((c) => c.attrs["data-member"] === "s1")!;
    expect(s1.attrs["data-look-hair-style"]).toBe("curly");
    expect(s1.attrs["data-look-mobility"]).toBe("wheelchair");
    const p1 = m.children.find((c) => c.attrs["data-member"] === "p1")!;
    expect(p1.attrs["data-look-coat"]).toBeDefined();
    expect(m.children.filter((c) => "data-preview" in c.attrs)).toEqual([]);
  });

  it("rejects an invalid mirror loudly", () => {
    const m = serializeScene(buildSceneState(base));
    expect(() => parseScene({ ...m, attrs: { ...m.attrs, "data-quality": "ultra" } })).toThrow(/data-quality/);
  });
});

describe("forRenderer (the switch keeps every value, Requirement 48.2)", () => {
  const card = { kind: "event", eventId: "the-generator-in-the-garage", passed: true, meterAfter: 80 } as const;
  const lit = { ...base, card, presentedEventIds: ["lights-out"] };

  it("matches buildSceneState for the other renderer, field by field", () => {
    const threeD = buildSceneState({ ...lit, renderer: "3d" });
    const simple = buildSceneState({ ...lit, renderer: "simple" });
    expect(forRenderer(threeD, "simple", "high", base.aspect)).toEqual(simple);
    expect(forRenderer(simple, "3d", "high", base.aspect)).toEqual(threeD);
  });

  it("applies the Simple rules: no lifted wall, no beam, Quality_Level simple", () => {
    const s = forRenderer(buildSceneState({ ...lit, renderer: "3d" }), "simple", "medium", 1.6);
    expect(s.liftedWalls).toEqual([]);
    expect(s.flashlightBeam).toBe("off");
    expect(s.quality).toBe("simple");
    expect(s.flashlight).toBe("on");
  });

  it("gives the 3D renderer the Cutaway of the focus and the level it runs at (simple counts as high)", () => {
    const simple = buildSceneState({ ...lit, renderer: "simple" });
    expect(forRenderer(simple, "3d", "low", 1.6).quality).toBe("low");
    expect(forRenderer(simple, "3d", "simple", 1.6).quality).toBe("high");
    expect(forRenderer(simple, "3d", "high", 1.6).liftedWalls).toEqual([...cutawayFor("garage", 1.6)]);
    expect(forRenderer(simple, "3d", "high", 1.6).flashlightBeam).toBe("on");
  });
});
