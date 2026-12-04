import { defineConfig, devices } from "@playwright/test";
const PORT = 5173;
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
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    // Default project: every spec except the 3D ones.
    { name: "chromium", testIgnore: THREE_D_DIR, use: { ...devices["Desktop Chrome"] } },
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
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
