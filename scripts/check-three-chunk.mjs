// Post-build check for the Three_Chunk (Requirements 47.7, 47.8, 47.16).
//
// Usage: node scripts/check-three-chunk.mjs [distDir]   (default: dist)
//
// - Fails (exit 1) with a message naming the main entry chunk when the main
//   entry chunk, or a chunk it loads statically, contains three.js code.
// - Logs the name and gzip size of every Three_Chunk against the 300 kB target.
// - Warns, but still passes, when the Three_Chunk is over the target.
//   Size alone never fails the build.
//
// The main entry chunk is read from the built index.html (its module script),
// and the chunks it loads statically from its modulepreload links. This keeps
// the check independent of a build manifest, which would otherwise be deployed.
//
// This file uses Node APIs and is never imported from src/.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

export const TARGET_BYTES = 300 * 1000;

// Identifiers that three.js keeps after minification: the devtools hook in the
// renderer, scene and object constructors, and the global revision marker.
const THREE_SIGNATURES = [/__THREE_DEVTOOLS__/, /__THREE__/];

export function containsThree(code) {
  return THREE_SIGNATURES.some((re) => re.test(code));
}

export function formatKb(bytes) {
  return `${(bytes / 1000).toFixed(2)} kB`;
}

function listJs(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listJs(full));
    else if (full.endsWith(".js") || full.endsWith(".mjs")) out.push(full);
  }
  return out;
}

// Turns an href or src from index.html into a path inside distDir.
function hrefToPath(distDir, href) {
  const clean = href.split(/[?#]/)[0] ?? "";
  const rel = posix.normalize(clean.replace(/^\.?\//, ""));
  return resolve(distDir, ...rel.split("/"));
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i"));
  return m ? m[1] : undefined;
}

// Returns the main entry chunk and the chunks index.html preloads with it.
function readEntry(distDir) {
  const htmlPath = join(distDir, "index.html");
  if (!existsSync(htmlPath)) return { entry: undefined, preloads: [] };
  const html = readFileSync(htmlPath, "utf8");
  let entry;
  for (const tag of html.match(/<script\b[^>]*>/gi) ?? []) {
    const src = attr(tag, "src");
    if (src && /\btype\s*=\s*["']module["']/i.test(tag)) {
      entry = hrefToPath(distDir, src);
      break;
    }
  }
  const preloads = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const href = attr(tag, "href");
    if (href && /\brel\s*=\s*["']modulepreload["']/i.test(tag)) preloads.push(hrefToPath(distDir, href));
  }
  return { entry, preloads };
}

/**
 * Runs the check on a build folder. Pure apart from reading files and calling
 * the logger, so tests can run it on fixture folders.
 * @param {string} distDir
 * @param {{ log: (msg: string) => void, warn: (msg: string) => void, error: (msg: string) => void }} [logger]
 * @returns {{ ok: boolean, entry: string | undefined, threeChunks: { name: string, gzipBytes: number }[], totalGzipBytes: number, overTarget: boolean }}
 */
export function checkThreeChunk(distDir, logger = console) {
  const root = resolve(distDir);
  const name = (file) => relative(root, file).split(sep).join("/");
  const { entry, preloads } = readEntry(root);

  if (entry === undefined || !existsSync(entry)) {
    logger.error(`[three-chunk] FAIL: no main entry chunk found in ${join(distDir, "index.html")}.`);
    return { ok: false, entry: undefined, threeChunks: [], totalGzipBytes: 0, overTarget: false };
  }

  const entryName = name(entry);
  const eager = new Set([entry, ...preloads.filter((p) => existsSync(p))]);
  let ok = true;

  for (const file of eager) {
    const code = readFileSync(file);
    if (!containsThree(code.toString("utf8"))) continue;
    ok = false;
    const where = file === entry ? "" : ` (through its static import ${name(file)})`;
    logger.error(
      `[three-chunk] FAIL: the main entry chunk ${entryName} contains three.js code${where}, ` +
        `${formatKb(gzipSync(code).length)} gzip. Import three only under src/ui/three/ and load it with a dynamic import().`,
    );
  }

  const threeChunks = [];
  for (const file of listJs(root)) {
    if (eager.has(file)) continue;
    const code = readFileSync(file);
    if (!containsThree(code.toString("utf8"))) continue;
    threeChunks.push({ name: name(file), gzipBytes: gzipSync(code).length });
  }
  threeChunks.sort((a, b) => a.name.localeCompare(b.name));

  const totalGzipBytes = threeChunks.reduce((sum, c) => sum + c.gzipBytes, 0);
  const overTarget = totalGzipBytes > TARGET_BYTES;

  if (threeChunks.length === 0) {
    logger.log(
      ok
        ? "[three-chunk] No Three_Chunk found (nothing loads three.js yet)."
        : "[three-chunk] No separate Three_Chunk found: three.js is loaded with the main entry chunk.",
    );
  } else {
    for (const c of threeChunks) {
      logger.log(`[three-chunk] Three_Chunk ${c.name}: ${formatKb(c.gzipBytes)} gzip (target ${formatKb(TARGET_BYTES)} or less).`);
    }
    const label = threeChunks.map((c) => c.name).join(" + ");
    if (threeChunks.length > 1) {
      logger.log(`[three-chunk] Three_Chunk total ${label}: ${formatKb(totalGzipBytes)} gzip.`);
    }
    if (overTarget) {
      logger.warn(
        `[three-chunk] WARNING: Three_Chunk ${label} is ${formatKb(totalGzipBytes)} gzip, ` +
          `over the ${formatKb(TARGET_BYTES)} target. The build still passes; record the size in docs/blockers.md.`,
      );
    }
  }

  if (ok) logger.log(`[three-chunk] OK: the main entry chunk ${entryName} has no three.js code.`);
  return { ok, entry: entryName, threeChunks, totalGzipBytes, overTarget };
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (invokedDirectly) {
  const result = checkThreeChunk(process.argv[2] ?? "dist");
  process.exitCode = result.ok ? 0 : 1;
}
