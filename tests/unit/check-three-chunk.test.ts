import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";

// Requirements 55.2, 47.7, 47.8, 47.16: the post-build Three_Chunk check.
// Each test writes a small fixture build folder and runs the real script on it.
const SCRIPT = resolve(import.meta.dirname, "../../scripts/check-three-chunk.mjs");
const root = mkdtempSync(join(tmpdir(), "three-chunk-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

// A minified-looking stand-in for three.js code: it carries the devtools hook
// and the revision marker that real three.js builds keep.
const THREE_CODE =
  'var R="187";class S{constructor(){typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}}' +
  'typeof window<"u"&&(window.__THREE__?console.warn("Multiple"):window.__THREE__=R);export{S as Scene};';

// Deterministic text that gzip cannot shrink much, so a chunk can exceed 300 kB gzip.
function noise(bytes: number): string {
  let x = 123456789;
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  while (out.length < bytes) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    out += chars[(x >>> 16) % chars.length];
  }
  return out;
}

let count = 0;
function fixture(files: Record<string, string>, preloads: string[] = []): string {
  const dir = join(root, `build-${count++}`);
  mkdirSync(join(dir, "assets"), { recursive: true });
  const links = preloads.map((p) => `<link rel="modulepreload" crossorigin href="/assets/${p}">`).join("");
  writeFileSync(
    join(dir, "index.html"),
    `<!doctype html><html><head><script type="module" crossorigin src="/assets/index-AbC.js"></script>${links}</head><body></body></html>`,
  );
  for (const [name, code] of Object.entries(files)) writeFileSync(join(dir, "assets", name), code);
  return dir;
}

function run(dir: string) {
  const r = spawnSync(process.execPath, [SCRIPT, dir], { encoding: "utf8" });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

const kb = (bytes: number) => `${(bytes / 1000).toFixed(2)} kB`;

describe("scripts/check-three-chunk.mjs", () => {
  it("fails and names the main entry chunk when it contains three.js code", () => {
    const code = `console.log("app");${THREE_CODE}`;
    const dir = fixture({ "index-AbC.js": code });
    const { status, out } = run(dir);
    expect(status).toBe(1);
    expect(out).toContain(
      `FAIL: the main entry chunk assets/index-AbC.js contains three.js code, ${kb(gzipSync(code).length)} gzip`,
    );
  });

  it("fails when three.js sits in a chunk the main entry loads statically", () => {
    const dir = fixture({ "index-AbC.js": 'import "./vendor-X.js";', "vendor-X.js": THREE_CODE }, ["vendor-X.js"]);
    const { status, out } = run(dir);
    expect(status).toBe(1);
    expect(out).toContain("main entry chunk assets/index-AbC.js contains three.js code (through its static import assets/vendor-X.js)");
  });

  it("passes and logs the Three_Chunk name and gzip size when three.js is in a lazy chunk", () => {
    const code = `${THREE_CODE}${noise(2000)}`;
    const dir = fixture({ "index-AbC.js": 'import("./house3d-Q.js");', "house3d-Q.js": code });
    const { status, out } = run(dir);
    expect(status).toBe(0);
    expect(out).toContain(`Three_Chunk assets/house3d-Q.js: ${kb(gzipSync(code).length)} gzip (target 300.00 kB or less)`);
    expect(out).not.toContain("WARNING");
  });

  it("warns with the chunk, its size and the target, but passes, above 300 kB gzip", () => {
    const code = `${THREE_CODE}${noise(450_000)}`;
    const gz = gzipSync(code).length;
    expect(gz).toBeGreaterThan(300_000);
    const dir = fixture({ "index-AbC.js": 'import("./house3d-Q.js");', "house3d-Q.js": code });
    const { status, out } = run(dir);
    expect(status).toBe(0);
    expect(out).toContain(`Three_Chunk assets/house3d-Q.js: ${kb(gz)} gzip`);
    expect(out).toContain(`WARNING: Three_Chunk assets/house3d-Q.js is ${kb(gz)} gzip, over the 300.00 kB target`);
  });

  it("passes and says so when no Three_Chunk exists yet", () => {
    const dir = fixture({ "index-AbC.js": 'console.log("app");' });
    const { status, out } = run(dir);
    expect(status).toBe(0);
    expect(out).toContain("No Three_Chunk found");
  });
});
