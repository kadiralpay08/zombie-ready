import { existsSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, listFiles, stripCssComments } from "./helpers/source-files.ts";

// Requirement 12.9 and 19.4: fonts come from the App's own origin, never a CDN.
const CDN_HOSTS = [
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "cdn.jsdelivr.net",
  "unpkg.com",
  "cdnjs.cloudflare.com",
  "use.typekit.net",
  "fonts.bunny.net",
];

const files = [resolve(ROOT, "index.html"), ...listFiles(resolve(ROOT, "src"), [".css", ".html", ".ts"])];

describe("bundled fonts", () => {
  it("no CSS, HTML or source file references a font CDN", () => {
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const host of CDN_HOSTS) if (text.includes(host)) hits.push(`${relative(ROOT, file)}: ${host}`);
    }
    expect(hits).toEqual([]);
  });

  it("every @font-face src is a same-origin path to a file that exists", () => {
    const css = stripCssComments(readFileSync(resolve(ROOT, "src/ui/styles/fonts.css"), "utf8"));
    const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1] ?? "");
    expect(urls.length).toBeGreaterThanOrEqual(2);
    for (const url of urls) {
      expect(url, url).toMatch(/^\/fonts\/[\w.-]+\.woff2$/);
      expect(existsSync(resolve(ROOT, "public", url.slice(1))), url).toBe(true);
    }
  });

  it("ships the license text of each font", () => {
    expect(existsSync(resolve(ROOT, "public/fonts/SpecialElite-LICENSE.txt"))).toBe(true);
    expect(existsSync(resolve(ROOT, "public/fonts/AtkinsonHyperlegible-OFL.txt"))).toBe(true);
  });
});