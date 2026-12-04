import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { SurvivorLook } from "../../../src/model/look.ts";
import { createHouseScene } from "../../../src/ui/three/house-scene.ts";
import type { TokenSource } from "../../../src/ui/three/tokens.ts";
import { ROOT, stripCssComments } from "../helpers/source-files.ts";

// The wall fade of the game camera step: lifted walls drop over a short time, or at once when the fade is 0.
const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const values = new Map([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
const tokens: TokenSource = (name) => values.get(name) ?? "";
const LOOK: SurvivorLook = { skinTone: "skin-6", hairStyle: "curly", hairColor: "black", outfitColor: "outfit-3", accessory: "glasses", mobilityAid: "wheelchair" };
const make = () => createHouseScene({ tokens, look: LOOK, room: "kitchen", viewportWidth: 1280, seed: 7 });

describe("wall fade", () => {
  it("switches walls at once by default (fade 0)", () => {
    const view = make();
    view.setLiftedWalls(["outer:livingRoom:left"]);
    expect(view.house.walls.get("outer:livingRoom:left")?.visible).toBe(false);
    expect(view.wallsAnimating).toBe(false);
    view.setLiftedWalls([]);
    expect(view.house.walls.get("outer:livingRoom:left")?.visible).toBe(true);
    view.dispose();
  });

  it("drops a wall over the fade time and brings it back, then rests", () => {
    const view = make();
    view.setWallFade(150);
    const id = "outer:livingRoom:left";
    const wall = view.house.walls.get(id);
    if (!wall) throw new Error("no left wall");
    view.setLiftedWalls([id]);
    expect(view.wallsAnimating).toBe(true);
    expect(wall.visible).toBe(true);
    view.tickWalls(75);
    expect(wall.scale.y).toBeLessThan(1);
    expect(wall.scale.y).toBeGreaterThan(0);
    expect(view.tickWalls(100)).toBe(false);
    expect(wall.visible).toBe(false);
    view.setLiftedWalls([]);
    expect(view.wallsAnimating).toBe(true);
    expect(wall.visible).toBe(true);
    view.tickWalls(200);
    expect(wall.visible).toBe(true);
    expect(wall.scale.y).toBe(1);
    expect(wall.position.y).toBe(0);
    expect(view.wallsAnimating).toBe(false);
    view.dispose();
  });

  it("jumps to the final state when the fade is turned off mid-way (reduced motion)", () => {
    const view = make();
    view.setWallFade(150);
    const id = "outer:bedroom:left";
    view.setLiftedWalls([id]);
    view.tickWalls(50);
    view.setWallFade(0);
    expect(view.house.walls.get(id)?.visible).toBe(false);
    expect(view.wallsAnimating).toBe(false);
    view.dispose();
  });
});
