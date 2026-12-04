// The end-to-end port (Requirement 57). Each git worktree runs its suite on its own port
// (Lane A 5173, Lane B 5174, Lane C 5175), so parallel suites never test each other's server.
// Shared by playwright.config.ts and, once task 3.20 creates it, playwright.perf.config.ts.
// Pure: reads only the env object it is given, so it is unit-testable without Playwright.

export const DEFAULT_E2E_PORT = 5173;
const MIN_PORT = 1024;
const MAX_PORT = 65535;

/**
 * Returns the port from `env.E2E_PORT`, or 5173 when it is not set.
 * Throws for anything that is not a whole number from 1024 to 65535 (an empty string included).
 */
export function readE2EPort(env: Readonly<Record<string, string | undefined>> = process.env): number {
  const raw = env.E2E_PORT;
  if (raw === undefined) return DEFAULT_E2E_PORT;
  const port = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) {
    throw new Error(`E2E_PORT must be a whole number from ${MIN_PORT} to ${MAX_PORT} (got "${raw}")`);
  }
  return port;
}

/** The origin the App is served on for a given port: used for `use.baseURL` and `webServer.url`. */
export function e2eOrigin(port: number): string {
  return `http://localhost:${port}`;
}

/** The Vite dev server command. `--strictPort` makes a busy port fail instead of moving on. */
export function e2eServerCommand(port: number): string {
  return `npm run dev -- --port ${port} --strictPort`;
}
