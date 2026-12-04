import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Mesh, MeshBasicMaterial } from "three";
import type { Object3D } from "three";
import { describe, expect, it } from "vitest";
import { BULB_GLOW, BULB_OFF } from "../../../src/ui/three/art/art-constants.ts";
import { ringAlpha, softGeometry } from "../../../src/ui/three/art/soft.ts";
import { MaterialCache } from "../../../src/ui/three/materials.ts";
import { PartSet, box, sphere } from "../../../src/ui/three/primitives.ts";
import type { Kit } from "../../../src/ui/three/primitives.ts";
import { createPalette } from "../../../src/ui/three/tokens.ts";
import type { TokenSource } from "../../../src/ui/three/tokens.ts";
import { ROOT, stripCssComments } from "../helpers/source-files.ts";

// Art-pass task 1.2: the kit extensions keep the showtime defaults and add shade, decor, bulbs,
// outline hand-over, the warm decor materials and the soft discs.
const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const values = new Map([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
const tokens: TokenSource = (name) => values.get(name) ?? "";
const makeKit = (): Kit => {
  const palette = createPalette(tokens);
  return { palette, materials: new MaterialCache(palette) };
};
const meshes = (root: Object3D): Mesh[] => {
  const out: Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof Mesh) out.push(o);
  });
  return out;
};
const firstColor = (mesh: Mesh | undefined): number[] => {
  const c = mesh?.geometry.getAttribute("color");
  return c ? [c.getX(0), c.getY(0), c.getZ(0)] : [];
};

describe("art-pass kit: PartSet", () => {
  it("keeps the showtime build when no new option is used", () => {
    const kit = makeKit();
    const g = new PartSet().add(box(1, 1, 1), "scene-wood").build(kit, "plain", { castShadow: true });
    expect(meshes(g).map((m) => m.name).sort()).toEqual(["plain:body", "plain:outline"]);
    const token = kit.palette.color("scene-wood");
    const got = firstColor(meshes(g).find((m) => m.name === "plain:body"));
    [token.r, token.g, token.b].forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
  });

  it("scales vertex colors by the part shade and the shade function", () => {
    const kit = makeKit();
    const g = new PartSet()
      .setShade(() => 0.5, { body: true })
      .add(box(1, 1, 1), "scene-wood", {}, { shade: 0.8 })
      .build(kit, "shaded");
    const token = kit.palette.color("scene-wood");
    const got = firstColor(meshes(g).find((m) => m.name === "shaded:body"));
    expect(got[0]).toBeCloseTo(token.r * 0.4, 6);
    expect(got[2]).toBeCloseTo(token.b * 0.4, 6);
  });

  it("builds decor parts as one vertex-colored mesh that casts no shadow", () => {
    const kit = makeKit();
    const g = new PartSet()
      .add(box(1, 1, 1), "scene-wood")
      .add(box(0.2, 0.2, 0.2), "art-rug-1", {}, { slot: "decor" })
      .add(sphere(0.1), "art-rug-2", {}, { slot: "decor" })
      .build(kit, "room", { castShadow: true });
    const decor = meshes(g).find((m) => m.name === "room:decor");
    expect(decor).toBeDefined();
    expect(decor?.castShadow).toBe(false);
    expect(decor?.receiveShadow).toBe(true);
    expect(decor?.material).toBe(kit.materials.get("vertex"));
    expect(meshes(g).find((m) => m.name === "room:body")?.castShadow).toBe(true);
  });

  it("hands outlines to another set with outlineInto", () => {
    const kit = makeKit();
    const room = new PartSet().add(box(2, 2, 2), "scene-wood");
    const prop = new PartSet().add(box(1, 1, 1), "scene-wood").build(kit, "prop", { outlineInto: room });
    expect(meshes(prop).map((m) => m.name)).toEqual(["prop:body"]);
    const built = room.build(kit, "room");
    const outline = meshes(built).find((m) => m.name === "room:outline");
    // Two boxes of 12 triangles each.
    expect(outline?.geometry.getAttribute("position").count).toBe(72);
  });

  it("gives bulbs vertex colors on the bulb material", () => {
    const kit = makeKit();
    const g = new PartSet().add(sphere(0.05), "art-bulb-orange", {}, { slot: "bulb" }).add(sphere(0.05), "art-bulb-purple", { at: [1, 0, 0] }, { slot: "bulb" }).build(kit, "lights");
    const bulbs = meshes(g).find((m) => m.name === "lights:bulb");
    expect(bulbs?.geometry.getAttribute("color")).toBeDefined();
    expect(bulbs?.material).toBe(kit.materials.get("bulb"));
    expect(meshes(g).some((m) => m.name === "lights:outline")).toBe(false);
  });
});

describe("art-pass kit: warm decor materials", () => {
  it("dims bulbs, darkens embers and hides Light_Pools at lights out, and back", () => {
    const kit = makeKit();
    const bulb = kit.materials.get("bulb") as MeshBasicMaterial;
    const ember = kit.materials.get("ember") as MeshBasicMaterial;
    const pool = kit.materials.get("pool") as MeshBasicMaterial;
    expect(bulb.color.r).toBeCloseTo(BULB_GLOW);
    const emberOn = ember.color.getHex();
    expect(pool.visible).toBe(true);

    kit.materials.setWarmLightsOn(false);
    expect(kit.materials.warmLightsOn).toBe(false);
    expect(bulb.color.r).toBeCloseTo(BULB_OFF);
    expect(ember.color.getHex()).toBe(kit.palette.color("art-ember-off").getHex());
    expect(pool.visible).toBe(false);
    kit.materials.setEmberLevel(0.8);
    expect(ember.color.getHex()).toBe(kit.palette.color("art-ember-off").getHex());

    kit.materials.setWarmLightsOn(true);
    expect(bulb.color.r).toBeCloseTo(BULB_GLOW);
    expect(ember.color.getHex()).toBe(emberOn);
    expect(pool.visible).toBe(true);
    kit.materials.setEmberLevel(0.8);
    expect(ember.color.r).toBeLessThan(new MeshBasicMaterial({ color: emberOn }).color.r + 1e-9);
  });

  it("makes materials made after lights out start dark", () => {
    const kit = makeKit();
    kit.materials.setWarmLightsOn(false);
    expect((kit.materials.get("bulb") as MeshBasicMaterial).color.r).toBeCloseTo(BULB_OFF);
    expect(kit.materials.get("pool").visible).toBe(false);
  });
});

describe("art-pass kit: soft discs", () => {
  it("fades from the center alpha to 0 at the edge", () => {
    expect(ringAlpha(0)).toBe(1);
    expect(ringAlpha(1)).toBe(0);
    expect(ringAlpha(0.5)).toBeGreaterThan(ringAlpha(0.8));
    const g = softGeometry([{ r: 2, at: [0, 0, 0], alpha: 0.4 }]);
    const color = g.getAttribute("color");
    const pos = g.getAttribute("position");
    expect(color.itemSize).toBe(4);
    let maxAlpha = 0;
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getZ(i));
      const a = color.getW(i);
      maxAlpha = Math.max(maxAlpha, a);
      if (r > 1.999) expect(a).toBeCloseTo(0, 6);
      expect(pos.getY(i)).toBeCloseTo(0, 6);
    }
    expect(maxAlpha).toBeCloseTo(0.4, 6);
  });
});
