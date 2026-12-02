import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The hackathon requires the .kiro folder in the repository, and docs/ holds the
// guidance and logs. No .gitignore rule may hide either folder.
const root = resolve(import.meta.dirname, "../..");
const PROTECTED = [".kiro", "docs"];

function rules(): string[] {
  return readFileSync(resolve(root, ".gitignore"), "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#") && !line.startsWith("!"));
}

// Strip anchors and trailing slashes so ".kiro", "/.kiro" and ".kiro/" compare equal.
function normalize(rule: string): string {
  return rule.replace(/^\/+/, "").replace(/\/+$/, "").replace(/^\*\*\//, "");
}

// A rule hides a top-level folder if it names it, or if it is a catch-all
// pattern that matches it (for example "*", ".*", "**" or ".k*").
function hidesFolder(rule: string, folder: string): boolean {
  const r = normalize(rule);
  if (r === folder) return true;
  if (r.includes("/")) return false;
  const pattern = new RegExp(
    "^" + r.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*+/g, ".*").replace(/\?/g, ".") + "$",
  );
  return pattern.test(folder);
}

describe(".gitignore", () => {
  it.each(PROTECTED)("never ignores %s", (folder) => {
    const offending = rules().filter((rule) => hidesFolder(rule, folder));
    expect(offending, `rules that ignore ${folder}`).toEqual([]);
  });

  it.each(PROTECTED)("the %s folder exists", (folder) => {
    expect(existsSync(resolve(root, folder))).toBe(true);
  });

  it("detects the rules it is meant to catch", () => {
    for (const rule of [".kiro", ".kiro/", "/.kiro", "**/.kiro", "*", ".*", ".k*"]) {
      expect(hidesFolder(rule, ".kiro"), rule).toBe(true);
    }
    for (const rule of ["docs", "docs/", "/docs/", "d*"]) {
      expect(hidesFolder(rule, "docs"), rule).toBe(true);
    }
    for (const rule of ["node_modules/", "dist/", ".cache/", "*.log", ".env.*", "docs/tmp/"]) {
      expect(hidesFolder(rule, ".kiro") || hidesFolder(rule, "docs"), rule).toBe(false);
    }
  });
});