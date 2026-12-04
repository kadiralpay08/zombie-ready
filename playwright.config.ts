import { defineConfig, devices } from "@playwright/test";
import { e2eOrigin, e2eServerCommand, readE2EPort } from "./e2e-port";
// E2E_PORT picks the port (default 5173) so each worktree runs its own server (Requirement 57).
// An invalid value throws here, before any server starts.
const PORT = readE2EPort();
const ORIGIN = e2eOrigin(PORT);
// Specs under tests/e2e/3d/ need WebGL and run only in the chromium-3d project (Requirement 55.3).
const THREE_D_DIR = "**/e2e/3d/**";
const THREE_D_SPECS = "**/e2e/3d/**/*.spec.ts";
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: ORIGIN,
    trace: "retain-on-failure",
  },
  projects: [
    // Default project: every spec except the 3D ones. Capped at 4 workers: the default of half the
    // CPU threads (8 on the 16-thread dev machine), plus the SwiftShader worker and the Vite server,
    // oversubscribed the CPU so long night walks and axe scans ran past their timeouts. Measured
    // (showtime task 1.15): 8 workers took 8.1 min for the full suite, 4 workers took 5.9 min.
    //
    // WebGL is off here (task 3.11, carried by task 3.17), so every spec in this project runs on the Simple renderer
    // and never pays for a software GL context: the Night_Stage loads House_3D whenever WebGL2 exists.
    {
      name: "chromium",
      testIgnore: THREE_D_DIR,
      workers: 4,
      use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--disable-webgl", "--disable-3d-apis"] } },
    },
    // WebGL through software rendering (SwiftShader). These tests read only the Scene_Mirror and
    // the DOM and make no pixel comparison. SwiftShader is CPU-bound, so the project runs on one
    // worker with longer timeouts, which keeps it stable and leaves the CPU to the default project
    // running alongside it (two SwiftShader workers pushed the slow axe scans past their timeout).
    {
      name: "chromium-3d",
      testMatch: THREE_D_SPECS,
      workers: 1,
      timeout: 90_000,
      expect: { timeout: 20_000 },
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
      },
    },
    // Safari's engine through the same Scene_Mirror and DOM reads, no pixel comparison (Requirement 55.12):
    // only the tests tagged @webkit-smoke run here, on one worker. WebKit may reach the simple path where
    // WebGL2 is missing, so each tagged test asserts that fallback instead of skipping.
    {
      name: "webkit-3d",
      testMatch: THREE_D_SPECS,
      grep: /@webkit-smoke/,
      workers: 1,
      timeout: 90_000,
      expect: { timeout: 20_000 },
      use: { ...devices["Desktop Safari"] },
    },
  ],
  webServer: {
    command: e2eServerCommand(PORT),
    url: ORIGIN,
    // Reuses only a server already on this exact port; --strictPort keeps Vite from moving to another.
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
