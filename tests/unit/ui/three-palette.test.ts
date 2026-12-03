import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { kitTokenNames, parseCssColor, roomToken } from "../../../src/ui/three/palette.ts";
import { ROOT, listFiles, stripCssComments } from "../helpers/source-files.ts";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";

// Requirements 42.4 and 53.4: every House_3D color is a Design_Token, read at run time.
const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const tokens = new Map([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));

describe("House_3D palette", () => {
  it("defines every token the 3D kit reads as a color in tokens.css", () => {
    const missing = kitTokenNames().filter((name) => {
      const value = tokens.get(name);
      return value === undefined || parseCssColor(value) === null;
    });
    expect(missing).toEqual([]);
  });

  it("gives neighboring rooms different floor, wall and trim colors (Requirement 2.11)", () => {
    const neighbors = [
      ["livingRoom", "kitchen"],
      ["kitchen", "frontDoor"],
      ["frontDoor", "garage"],
      ["bedroom", "bathroom"],
      ["livingRoom", "bedroom"],
      ["kitchen", "bathroom"],
      ["livingRoom", "basement"],
    ] as const;
    for (const [a, b] of neighbors) {
      for (const s of ["floor", "wall", "trim"] as const) expect(tokens.get(roomToken(a, s)), `${a} vs ${b} ${s}`).not.toBe(tokens.get(roomToken(b, s)));
    }
    expect(STAGE_ROOM_IDS.map((r) => roomToken(r, "floor"))).toContain("room-living-room-floor");
  });

  it("parses the color forms a browser returns for a custom property", () => {
    expect(parseCssColor("#ffffff")).toEqual({ r: 1, g: 1, b: 1 });
    expect(parseCssColor(" #000 ")).toEqual({ r: 0, g: 0, b: 0 });
    expect(parseCssColor("rgb(255 0 0)")).toEqual({ r: 1, g: 0, b: 0 });
    expect(parseCssColor("rgb(0, 255, 0)")).toEqual({ r: 0, g: 1, b: 0 });
    expect(parseCssColor("")).toBeNull();
    expect(parseCssColor("red")).toBeNull();
    expect(parseCssColor("#12345")).toBeNull();
    expect(parseCssColor("rgb(300 0 0)")).toBeNull();
  });

  it("holds no color literal in the src/ui/three code", () => {
    const hits: string[] = [];
    for (const file of listFiles(resolve(ROOT, "src/ui/three"), [".ts"])) {
      // Comments may name the color forms (e.g. "rgb(r g b)"); only code is checked.
      const code = readFileSync(file, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      if (/#[0-9a-f]{3,8}\b|\b0x[0-9a-f]{6}\b|\brgba?\(/i.test(code)) hits.push(relative(ROOT, file));
    }
    expect(listFiles(resolve(ROOT, "src/ui/three"), [".ts"]).length).toBeGreaterThan(0);
    expect(hits).toEqual([]);
  });
});
