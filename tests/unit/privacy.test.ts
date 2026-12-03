import { readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, listFiles } from "./helpers/source-files.ts";

// Requirement 11.7 and 9.11: no network calls, analytics or trackers in the app.
// src/services is excluded: Phase 2 adds the FEMA and NWS clients there, and the Phase 2
// privacy test (task 22.1) checks that folder instead.
const SERVICES = resolve(ROOT, "src/services") + sep;
const NETWORK = [
  /\bfetch\s*\(/,
  /\bXMLHttpRequest\b/,
  /\bsendBeacon\b/,
  /\bWebSocket\b/,
  /\bEventSource\b/,
  /\bimportScripts\b/,
  /new\s+Image\s*\(/,
];
const TRACKERS = /google-analytics|googletagmanager|gtag\(|\bga\(|plausible|matomo|segment\.(?:io|com)|mixpanel|hotjar|posthog|amplitude|sentry/i;

const files = [resolve(ROOT, "index.html"), ...listFiles(resolve(ROOT, "src"), [".ts", ".html", ".css"])].filter(
  (f) => !f.startsWith(SERVICES),
);

describe("privacy", () => {
  it("nothing outside src/services makes a network request", () => {
    const hits: string[] = [];
    for (const file of files) {
      const code = readFileSync(file, "utf8");
      for (const re of NETWORK) if (re.test(code)) hits.push(`${relative(ROOT, file)}: ${re}`);
    }
    expect(hits).toEqual([]);
  });

  it("no analytics or tracker code anywhere", () => {
    const all = [resolve(ROOT, "index.html"), ...listFiles(resolve(ROOT, "src"), [".ts", ".html", ".css"])];
    const hits = all.filter((f) => TRACKERS.test(readFileSync(f, "utf8"))).map((f) => relative(ROOT, f));
    expect(hits).toEqual([]);
  });

  it("the scan recognizes network calls", () => {
    expect(NETWORK.some((re) => re.test('await fetch("https://x")'))).toBe(true);
    expect(NETWORK.some((re) => re.test("navigator.sendBeacon(u)"))).toBe(true);
    expect(TRACKERS.test("https://www.googletagmanager.com/gtag/js")).toBe(true);
  });
});