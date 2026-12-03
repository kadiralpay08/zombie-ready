import { readFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { isProofQuery } from "../../../src/ui/proof-entry.ts";
import { ROOT, listFiles } from "../helpers/source-files.ts";

// Showtime task 1.13 (Requirements 51.3, 51.4, 54.2): the 3D_Proof opens only at ?proof=3d, and
// the main entry reaches src/ui/three/ only through a dynamic import(), so three.js stays in the
// Three_Chunk.
describe("3D_Proof entry", () => {
  it("opens only for proof=3d", () => {
    expect(isProofQuery("?proof=3d")).toBe(true);
    expect(isProofQuery("?a=1&proof=3d")).toBe(true);
    expect(isProofQuery("")).toBe(false);
    expect(isProofQuery("?proof=2d")).toBe(false);
    expect(isProofQuery("?proof")).toBe(false);
    expect(isProofQuery("?notproof=3d")).toBe(false);
  });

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
    expect(readFileSync(resolve(ROOT, "src/ui/proof-entry.ts"), "utf8")).toMatch(/import\(\s*["']\.\/three\/proof\.ts["']\s*\)/);
  });
});
