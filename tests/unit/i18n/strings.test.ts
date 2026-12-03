import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../../../src/i18n/en.json";
import { hasString, t } from "../../../src/i18n/index.ts";
import { ROOT, listFiles } from "../helpers/source-files.ts";

const strings: Record<string, string> = en;

describe("string accessor", () => {
  it("fills placeholders and leaves unknown ones in place", () => {
    expect(t("result.zombified", { hours: 14 })).toBe("Your family survived 14 of 72 hours");
    expect(t("result.dawn")).toBe("You saw dawn on day 3");
    expect(t("night.hour", {})).toBe("Hour {hour}");
    expect(t("no.such.key")).toBe("no.such.key");
    expect(hasString("app.title")).toBe(true);
  });

  it("every string is non-empty", () => {
    for (const [k, v] of Object.entries(strings)) expect(v.trim(), k).not.toBe("");
  });
});

// Requirement 11.9: no user-facing copy is hard-coded in src/ui.
// Patterns: text assigned to a text property, a text attribute set to a literal, and words
// between tags inside a template literal. Strings without letters (ids, classes, "/") pass.
const TEXT_PROP = /\.(?:textContent|innerText|placeholder|title|alt|ariaLabel|label)\s*=\s*(["'`])(?=[^"'`]*[A-Za-z])[^"'`]*\1/g;
const TEXT_ATTR = /setAttribute\(\s*["'](?:aria-label|aria-description|title|alt|placeholder)["']\s*,\s*(["'`])(?=[^"'`]*[A-Za-z])[^"'`]*\1/g;
const MARKUP_TEXT = />\s*[A-Za-z][A-Za-z ,.!?'-]{1,}\s*</g;
const TEXT_KEY = /(?:\btext|"aria-label"|"aria-description"|\btitle|\balt|\bplaceholder)\s*:\s*(["'`])(?=[^"'`]*[A-Za-z])[^"'`]*\1/g;

export function hardCodedCopy(code: string): string[] {
  return [...code.matchAll(TEXT_PROP), ...code.matchAll(TEXT_ATTR), ...code.matchAll(MARKUP_TEXT), ...code.matchAll(TEXT_KEY)].map((m) => m[0]);
}

describe("no hard-coded copy in src/ui", () => {
  it("the scanner flags copy and ignores code", () => {
    expect(hardCodedCopy('el.textContent = "Hello";')).toHaveLength(1);
    expect(hardCodedCopy('el.setAttribute("aria-label", "Close");')).toHaveLength(1);
    expect(hardCodedCopy("html`<p>Run now</p>`")).toHaveLength(1);
    expect(hardCodedCopy('h("p", { text: "Run now" })')).toHaveLength(1);
    expect(hardCodedCopy('h("button", { "aria-label": "Close" })')).toHaveLength(1);
    expect(hardCodedCopy('el.textContent = t("app.title"); el.className = "card"; el.setAttribute("aria-hidden", "true"); h("p", { text: t("x"), class: "card" });')).toEqual([]);
  });

  it("src/ui has none", () => {
    const hits: string[] = [];
    for (const file of listFiles(resolve(ROOT, "src/ui"), [".ts"])) {
      for (const h of hardCodedCopy(readFileSync(file, "utf8"))) hits.push(`${relative(ROOT, file)}: ${h}`);
    }
    expect(hits).toEqual([]);
  });
});

// Requirement 10.8, 10.9, 10.11, 10.13 and 4.11.
const AGENCY = /\b(FEMA|CDC|Red Cross|NWS|National Weather Service|Ready\.gov|NOAA)\b/;
const GORE = /\b(blood\w*|gore|gory|guts|dismember\w*|decapitat\w*|corpse\w*|severed|entrails|mutilat\w*|gash\w*|bleed\w*)\b/i;

describe("copy rules", () => {
  it("the title, tagline and headings name no agency", () => {
    for (const [k, v] of Object.entries(strings)) {
      if (k.startsWith("app.") || k.endsWith(".heading") || k.endsWith(".intro")) expect(v, k).not.toMatch(AGENCY);
    }
  });

  it("agency names appear only in the notice and in guidance-derived real-life text", () => {
    const allowed = (k: string) =>
      k === "notice.unofficial" || k.endsWith(".realLife") || k.endsWith(".fix") || k.startsWith("item.");
    for (const [k, v] of Object.entries(strings)) if (AGENCY.test(v)) expect(allowed(k), `${k}: ${v}`).toBe(true);
  });

  it("no string contains gore", () => {
    for (const [k, v] of Object.entries(strings)) expect(v, k).not.toMatch(GORE);
  });

  it("the unofficial notice disclaims every agency and points to local officials", () => {
    const notice = strings["notice.unofficial"]!;
    expect(notice).toMatch(/not affiliated with or endorsed by/i);
    for (const name of ["FEMA", "CDC", "the Red Cross", "any agency"]) expect(notice).toContain(name);
    expect(notice).toMatch(/follow local officials/i);
  });
});