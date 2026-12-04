// The shared Quality_Hold fixture of the 3D projects (showtime task 3.38, Requirements 55.14,
// 56.13). Every chromium-3d and webkit-3d test imports `test` and `expect` from here instead of
// @playwright/test, so House_3D stays at `high` under SwiftShader and the software or slow GPUs of
// CI: before any page script runs, sessionStorage "zr-quality-test" is {"hold":"high"}.
// The adaptive-quality spec is the one exception: it imports from @playwright/test and sets its
// own hold (a synthetic `frameMs`).
import { test as base } from "@playwright/test";

export const QUALITY_HOLD_KEY = "zr-quality-test";
export const HOLD_HIGH = JSON.stringify({ hold: "high" });

/** Add the Quality_Hold to a page or context before its scripts run. */
export function qualityHoldScript([key, value]: readonly [string, string]): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Storage blocked: the App ignores a missing hold, and so does the test.
  }
}

export const test = base.extend<{ qualityHold: string }>({
  // Overridable per file with test.use({ qualityHold: ... }).
  qualityHold: [HOLD_HIGH, { option: true }],
  context: async ({ context, qualityHold }, use) => {
    await context.addInitScript(qualityHoldScript, [QUALITY_HOLD_KEY, qualityHold] as const);
    await use(context);
  },
});

export { expect } from "@playwright/test";
