import { readFileSync } from "node:fs";
import { basename, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, listFiles, stripCssComments } from "./helpers/source-files.ts";

// Requirement 12.3: colors, font sizes and spacing come only from tokens.css.
// Allowed literal values: 0, auto, inherit, percentages, unitless line heights,
// 1px hairlines and keywords. Everything else must be var(--token).
const TOKEN_FILE = "tokens.css";
const COLOR_LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklch|oklab)\(/i;
const SIZE_PROPS = /^(?:font-size|margin|margin-(?:top|right|bottom|left|block|inline)(?:-start|-end)?|padding|padding-(?:top|right|bottom|left|block|inline)(?:-start|-end)?|gap|row-gap|column-gap)$/;
const UNIT_LENGTH = /(?<![\w-])-?\d*\.?\d+(?:px|rem|em|pt|vh|vw)\b/g;

function declarations(css: string): Array<{ prop: string; value: string }> {
  const out: Array<{ prop: string; value: string }> = [];
  for (const m of stripCssComments(css).matchAll(/([a-z-]+)\s*:\s*([^;{}]+);/gi)) {
    out.push({ prop: (m[1] ?? "").toLowerCase(), value: (m[2] ?? "").trim() });
  }
  return out;
}

export function violationsIn(css: string): string[] {
  const out: string[] = [];
  for (const { prop, value } of declarations(css)) {
    if (prop.startsWith("--")) continue;
    if (COLOR_LITERAL.test(value)) out.push(`${prop}: ${value}`);
    if (SIZE_PROPS.test(prop)) {
      const lengths = (value.replace(/var\([^)]*\)/g, "").match(UNIT_LENGTH) ?? []).filter((v) => v !== "1px");
      if (lengths.length > 0) out.push(`${prop}: ${value}`);
    }
  }
  return out;
}

const cssFiles = listFiles(resolve(ROOT, "src/ui"), [".css"]);

describe("design token usage", () => {
  it("defines the tokens in exactly one file", () => {
    expect(cssFiles.filter((f) => basename(f) === TOKEN_FILE)).toHaveLength(1);
  });

  it("no stylesheet hard-codes a color, font size or spacing value", () => {
    const hits: string[] = [];
    for (const file of cssFiles) {
      if (basename(file) === TOKEN_FILE) continue;
      for (const v of violationsIn(readFileSync(file, "utf8"))) hits.push(`${relative(ROOT, file)}: ${v}`);
    }
    expect(hits).toEqual([]);
  });

  it("the scanner flags literals and accepts tokens", () => {
    expect(violationsIn("a { color: #fff; }")).toHaveLength(1);
    expect(violationsIn("a { background: rgb(0 0 0); }")).toHaveLength(1);
    expect(violationsIn("a { font-size: 14px; }")).toHaveLength(1);
    expect(violationsIn("a { margin: 0 1rem; }")).toHaveLength(1);
    expect(violationsIn("a { color: var(--color-ink); margin: 0 auto; padding: var(--space-2); border: 1px solid var(--color-ink); }")).toEqual([]);
    expect(violationsIn("a { --local: #fff; line-height: 1.5; }")).toEqual([]);
  });
});