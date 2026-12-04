import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_E2E_PORT, e2eOrigin, e2eServerCommand, readE2EPort } from "../../e2e-port";

// Requirement 57: the e2e port comes from E2E_PORT, defaults to 5173 and fails fast when invalid.
describe("readE2EPort", () => {
  it("returns 5173 when E2E_PORT is not set", () => {
    expect(readE2EPort({})).toBe(5173);
    expect(DEFAULT_E2E_PORT).toBe(5173);
  });

  it("returns valid ports, including the Lane ports and both bounds", () => {
    for (const port of [1024, 5173, 5174, 5175, 5176, 65535]) {
      expect(readE2EPort({ E2E_PORT: String(port) })).toBe(port);
    }
  });

  it.each(["abc", "80", "70000", "5173.5", "", " 5174", "1023", "65536", "-5174", "5e3"])(
    "throws a message naming E2E_PORT and the value for %j",
    (value) => {
      expect(() => readE2EPort({ E2E_PORT: value })).toThrow(
        `E2E_PORT must be a whole number from 1024 to 65535 (got "${value}")`,
      );
    },
  );

  it("builds the origin and a strict-port Vite command from the port", () => {
    expect(e2eOrigin(5174)).toBe("http://localhost:5174");
    expect(e2eServerCommand(5174)).toBe("npm run dev -- --port 5174 --strictPort");
  });
});

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

// Requirement 57.5: e2e tests reach the App only through relative URLs on the baseURL.
describe("e2e tests hold no hard-coded default origin", () => {
  it("no file under tests/e2e/ contains localhost:5173 or 127.0.0.1:5173", () => {
    const files = filesUnder(join(process.cwd(), "tests", "e2e"));
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.filter((file) => {
      const text = readFileSync(file, "utf8");
      return text.includes("localhost:5173") || text.includes("127.0.0.1:5173");
    });
    expect(offenders).toEqual([]);
  });
});
