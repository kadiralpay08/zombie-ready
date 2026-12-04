import { readFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, listFiles } from "../helpers/source-files.ts";

// Showtime tasks 1.13 and 3.11 (Requirements 51.3, 54.2): the main entry reaches src/ui/three/ only through a
// dynamic import(), so three.js stays in the Three_Chunk, and the HouseView is the one place that asks for it.
describe("Three_Chunk entry", () => {
  it("no module outside src/ui/three/ imports a three/ module statically", () => {
    const threeDir = resolve(ROOT, "src/ui/three") + sep;
    const staticImport = /^\s*(?:import|export)\s+(?!type\b)[^"';]*?from\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']/gm;
    const hits: string[] = [];
    for (const file of listFiles(resolve(ROOT, "src"), [".ts"])) {
      if (file.startsWith(threeDir)) continue;
      for (const m of readFileSync(file, "utf8").matchAll(staticImport)) {
        const spec = m[1] ?? m[2] ?? "";
        if (spec.startsWith(".") && resolve(dirname(file), spec).startsWith(threeDir)) hits.push(`${relative(ROOT, file)}: ${spec}`);
      }
    }
    expect(hits).toEqual([]);
    expect(readFileSync(resolve(ROOT, "src/ui/components/house-view.ts"), "utf8")).toMatch(/import\(\s*["']\.\.\/three\/house3d-renderer\.ts["']\s*\)/);
  });
});
