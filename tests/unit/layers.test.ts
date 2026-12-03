import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

// Enforces structure.md: only src/ui touches the DOM, and dependencies point one way.
const SRC = resolve(import.meta.dirname, "../../src");
type Layer = "model" | "sim" | "data" | "services" | "i18n" | "ui";

// Which layers each layer may import from (itself is always allowed).
const ALLOWED: Record<Layer, Layer[]> = {
  model: [],
  data: ["model"],
  i18n: [],
  sim: ["model", "data"],
  services: ["model", "sim", "data"],
  ui: ["model", "sim", "data", "services", "i18n"],
};

// Identifiers that mean DOM access. Web APIs that are not part of the DOM
// (fetch, localStorage, Blob, File, navigator) are allowed outside src/ui.
const DOM_PATTERNS: RegExp[] = [
  /\bdocument\b/,
  /\bwindow\b/,
  /\bHTML[A-Z]\w*Element\b/,
  /\bSVG[A-Z]\w*Element\b/,
  /\bHTMLElement\b/,
  /\bNodeList\b/,
  /\bShadowRoot\b/,
  /\bMutationObserver\b/,
  /\brequestAnimationFrame\b/,
  /\bmatchMedia\b/,
];

function listTs(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = resolve(dir, name);
    if (statSync(full).isDirectory()) out.push(...listTs(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out;
}

function layerOf(file: string): Layer | undefined {
  const first = relative(SRC, file).split(sep)[0] ?? "";
  return first in ALLOWED ? (first as Layer) : undefined;
}

// Remove comments and string contents so that prose such as "no document access"
// in a comment does not count as DOM access.
export function stripCommentsAndStrings(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1")
    .replace(/`(?:\\[\s\S]|[^`\\])*`/g, "``")
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""')
    .replace(/'(?:\\.|[^'\\\n])*'/g, "''");
}

function importsOf(code: string): string[] {
  const specs: string[] = [];
  const re = /(?:import|export)\s[^"']*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|import\s*["']([^"']+)["']/g;
  for (const m of code.matchAll(re)) specs.push(m[1] ?? m[2] ?? m[3] ?? "");
  return specs;
}

// True for the bare `three` package and any `three/...` subpath.
function isThreeSpecifier(spec: string): boolean {
  return spec === "three" || spec.startsWith("three/");
}

const files = listTs(SRC);

describe("layer boundaries", () => {
  it("src/ui is the only layer that references the DOM", () => {
    const violations: string[] = [];
    for (const file of files) {
      const layer = layerOf(file);
      if (layer === undefined || layer === "ui") continue;
      const code = stripCommentsAndStrings(readFileSync(file, "utf8"));
      for (const pattern of DOM_PATTERNS) {
        if (pattern.test(code)) violations.push(`${relative(SRC, file)} matches ${pattern}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("imports follow the one-way dependency graph", () => {
    const violations: string[] = [];
    for (const file of files) {
      const from = layerOf(file);
      if (from === undefined) continue;
      for (const spec of importsOf(readFileSync(file, "utf8"))) {
        if (!spec.startsWith(".")) continue;
        const target = resolve(dirname(file), spec);
        if (!target.startsWith(SRC)) {
          violations.push(`${relative(SRC, file)} imports outside src: ${spec}`);
          continue;
        }
        const to = layerOf(target);
        if (to === undefined || to === from) continue;
        if (!ALLOWED[from].includes(to)) violations.push(`${relative(SRC, file)} (${from}) imports ${to}: ${spec}`);
      }
    }
    expect(violations).toEqual([]);
  });

  // Requirement 27.2 and 55.2: three.js is imported only under src/ui/three/.
  it("only modules under src/ui/three/ import three", () => {
    const threeDir = resolve(SRC, "ui", "three") + sep;
    const violations: string[] = [];
    for (const file of files) {
      if (file.startsWith(threeDir)) continue;
      for (const spec of importsOf(readFileSync(file, "utf8"))) {
        if (isThreeSpecifier(spec)) violations.push(`${relative(SRC, file)} imports ${spec}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("the three specifier rule matches three and its subpaths only", () => {
    expect(["three", "three/addons/controls/OrbitControls.js", "three/webgpu"].every(isThreeSpecifier)).toBe(true);
    expect(["threejs-extra", "./three", "../three/scene.ts", "three-stdlib"].some(isThreeSpecifier)).toBe(false);
    expect(importsOf('import * as T from "three";\nconst m = await import("three/addons/x.js");')).toEqual([
      "three",
      "three/addons/x.js",
    ]);
  });

  it("the comment and string stripper keeps code and drops prose", () => {
    const code = 'const a = "window"; // document here\n/* HTMLElement */ const b = document;';
    const stripped = stripCommentsAndStrings(code);
    expect(stripped).not.toMatch(/window|HTMLElement/);
    expect(stripped).toMatch(/\bdocument\b/);
  });
});