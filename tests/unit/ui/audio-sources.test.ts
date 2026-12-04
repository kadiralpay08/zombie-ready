import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, listFiles } from "../helpers/source-files.ts";

// Soundtrack spec, Requirement 10: no audio file, no network request, no dependency, plain Web Audio nodes.
const files = [
  ...listFiles(resolve(ROOT, "src/ui/audio"), [".ts"]),
  ...listFiles(resolve(ROOT, "src/sim"), [".ts"]).filter((f) => /[\\/]music(-[\w-]+)?\.ts$/.test(f)),
];

describe("soundtrack sources", () => {
  it("covers the Sequencer and the audio folder", () => {
    const names = files.map((f) => relative(ROOT, f).replace(/\\/g, "/"));
    for (const name of ["src/sim/music.ts", "src/sim/music-ambience.ts", "src/sim/music-mix.ts", "src/ui/audio/scheduler.ts", "src/ui/audio/soundtrack.ts"]) {
      expect(names).toContain(name);
    }
  });

  it("make no network request and load no audio file (Requirement 10.1)", () => {
    for (const file of files) {
      const code = readFileSync(file, "utf8");
      const name = relative(ROOT, file);
      expect(code, name).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|sendBeacon|new Audio\s*\(|<audio|https?:\/\/|decodeAudioData|MediaElementSource/);
      expect(code, name).not.toMatch(/\.(mp3|wav|ogg|m4a|aac|flac)\b/i);
    }
  });

  it("import nothing from outside the project (Requirement 10.2)", () => {
    for (const file of files) {
      const specs = [...readFileSync(file, "utf8").matchAll(/from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1] ?? m[2] ?? "");
      for (const spec of specs) expect(spec.startsWith("."), `${relative(ROOT, file)} imports ${spec}`).toBe(true);
    }
  });

  it("use only oscillators, noise buffers, filters, gains and dynamics nodes (Requirement 10.3)", () => {
    const allowed = new Set(["createGain", "createBiquadFilter", "createDynamicsCompressor", "createOscillator", "createBufferSource", "createBuffer"]);
    for (const file of files) {
      for (const m of readFileSync(file, "utf8").matchAll(/\.(create[A-Z]\w*)\(/g)) {
        const call = m[1] ?? "";
        if (call.startsWith("create") && !/^create[A-Z]\w*(Mixer|Scheduler|Ambience|Soundtrack|Watcher|Rows|Board)$/.test(call)) expect(allowed.has(call), `${relative(ROOT, file)} calls ${call}`).toBe(true);
      }
    }
  });
});
