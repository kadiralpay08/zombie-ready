import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ART_TOKENS } from "../../../src/ui/three/art/art-tokens.ts";
import { parseCssColor } from "../../../src/ui/three/palette.ts";
import { ROOT, stripCssComments } from "../helpers/source-files.ts";

// Art-pass Requirement 7.5: every new 3D color is a Design_Token with a valid color value.
const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/tokens.css"), "utf8"));
const tokens = new Map([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));

describe("art-pass tokens", () => {
  it("defines every art token in tokens.css as a color", () => {
    const missing = ART_TOKENS.filter((name) => {
      const value = tokens.get(name);
      return value === undefined || parseCssColor(value) === null;
    });
    expect(missing).toEqual([]);
  });

  it("lists each art token once", () => {
    expect(new Set(ART_TOKENS).size).toBe(ART_TOKENS.length);
  });
});
