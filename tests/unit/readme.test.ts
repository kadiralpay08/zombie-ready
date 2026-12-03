import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT } from "./helpers/source-files.ts";

// Requirement 13.18 and tech.md: the README credits every library and data source with its license.
const README = readFileSync(resolve(ROOT, "README.md"), "utf8");
const pkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8")) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};
const LICENSE = /\b(MIT|MPL-2\.0|Apache-2\.0|ISC|BSD-[23]-Clause|SIL Open Font License|US government work|public domain)\b/;
/** Display names used in the README table, where they differ from the package name. */
const DISPLAY: Record<string, string> = { vite: "Vite", typescript: "TypeScript", vitest: "Vitest" };

const lineWith = (needle: string): string | undefined => README.split("\n").find((l) => l.includes(needle));

describe("README credits", () => {
  const packages = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });

  it.each(packages)("credits %s with its license", (name) => {
    const line = lineWith(`[${DISPLAY[name] ?? name}]`);
    expect(line, `${name} is missing from the README credits`).toBeDefined();
    expect(line).toMatch(LICENSE);
  });

  it.each(["| Griffy (Display_Font) |", "| Atkinson Hyperlegible |", "[Ready.gov]"])("credits %s with its license", (needle) => {
    expect(lineWith(needle)).toMatch(LICENSE);
  });

  it("states that the app is unofficial", () => {
    expect(README).toMatch(/not affiliated with or endorsed by FEMA, CDC, the Red Cross or any agency/);
    expect(README).toMatch(/follow local officials/);
  });
});