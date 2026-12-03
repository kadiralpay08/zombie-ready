import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, listFiles } from "./helpers/source-files.ts";

// Requirement 13.18 and tech.md: the README credits every library and data source with its license.
const README = readFileSync(resolve(ROOT, "README.md"), "utf8");
const pkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8")) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};
const LICENSE = /\b(MIT|MPL-2\.0|Apache-2\.0|ISC|BSD-[23]-Clause|SIL Open Font License|US government work|public domain)\b/;
/** Display names used in the README table, where they differ from the package name. */
const DISPLAY: Record<string, string> = { vite: "Vite", typescript: "TypeScript", vitest: "Vitest", three: "three.js" };

const lineWith = (needle: string): string | undefined => README.split("\n").find((l) => l.includes(needle));

describe("README credits", () => {
  const packages = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });

  it.each(packages)("credits %s with its license", (name) => {
    const line = lineWith(`[${DISPLAY[name] ?? name}]`);
    expect(line, `${name} is missing from the README credits`).toBeDefined();
    expect(line).toMatch(LICENSE);
  });

  // Showtime Requirement 54.1, 54.6 and 54.7: three.js is the one runtime dependency, pinned
  // exactly, and credited with its MIT license and the copyright notice of the installed package.
  it("credits three.js with its pinned version, MIT license and copyright notice", () => {
    const version = pkg.dependencies?.["three"];
    expect(version, "three must be a runtime dependency").toMatch(/^\d+\.\d+\.\d+$/);
    expect(pkg.devDependencies?.["@types/three"], "@types/three must match three exactly").toBe(version);
    const line = lineWith("[three.js]");
    expect(line).toContain(`| ${version} |`);
    expect(line).toMatch(/\bMIT\b/);
    const notice = readFileSync(resolve(ROOT, "node_modules/three/LICENSE"), "utf8")
      .split("\n")
      .find((l) => l.startsWith("Copyright"));
    expect(notice, "node_modules/three/LICENSE has no copyright line").toBeDefined();
    expect(README).toContain(notice?.trim());
    expect(README).toMatch(/Permission is hereby granted, free of charge/);
    const assets = readFileSync(resolve(ROOT, "docs/assets.md"), "utf8");
    expect(assets).toMatch(/\| three\.js .*\| three\.js authors \| MIT/);
    expect(assets).toMatch(/All 3D art is built in code with no models or textures/);
  });

  it.each(["| Griffy (Display_Font) |", "| Atkinson Hyperlegible |", "[Ready.gov]"])("credits %s with its license", (needle) => {
    expect(lineWith(needle)).toMatch(LICENSE);
  });

  // Task 17.3: the Service_Worker (main spec task 23.1) is not set up yet. Until then the
  // guarantee is that every shipped static file lives in public/ (Vite copies it to dist/),
  // is recorded in the Asset_Record, and every WOFF2 is referenced by fonts.css.
  it("records every file shipped from public/ in the Asset_Record", () => {
    const assets = readFileSync(resolve(ROOT, "docs/assets.md"), "utf8");
    const shipped = listFiles(resolve(ROOT, "public"), [".woff2", ".svg", ".png", ".jpg", ".webp", ".mp3", ".ogg", ".wav"]);
    expect(shipped.length).toBeGreaterThan(0);
    for (const file of shipped) {
      const rel = file.slice(resolve(ROOT, "public").length + 1).replaceAll("\\", "/");
      const base = rel.split("/").pop() ?? rel;
      if (base.endsWith(".woff2")) {
        const family = base.split("-")[0] ?? "";
        expect(assets.toLowerCase(), `${rel} is not in docs/assets.md`).toContain(family);
      } else {
        expect(assets, `${rel} is not in docs/assets.md`).toContain(base);
      }
    }
  });

  it("every WOFF2 in public/fonts is used by fonts.css", () => {
    const css = readFileSync(resolve(ROOT, "src/ui/styles/fonts.css"), "utf8");
    for (const f of listFiles(resolve(ROOT, "public/fonts"), [".woff2"])) {
      expect(css).toContain(f.split(/[\\/]/).pop() ?? "");
    }
  });

  it("states that the app is unofficial", () => {
    expect(README).toMatch(/not affiliated with or endorsed by FEMA, CDC, the Red Cross or any agency/);
    expect(README).toMatch(/follow local officials/);
  });
});