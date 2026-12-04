import { expect } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";

export type RendererPath = "3d" | "simple";

/**
 * The Quality_Hold of showtime task 3.38 (`sessionStorage["zr-quality-test"]`): fixes the Quality_Level at
 * `high`, so a slow software or CI GPU does not step the quality down mid-test. Lane B's shared fixture
 * replaces this at the merge of task 3.41.
 */
export async function holdQuality(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      window.sessionStorage.setItem("zr-quality-test", JSON.stringify({ hold: "high" }));
    } catch {
      // Storage is not available: the test runs without the hold.
    }
  });
}

/**
 * Wait for the Scene_Mirror, read `data-renderer`, push the annotation `renderer-path` (`3d` or `simple`)
 * and return the path. Tests never skip: on `simple` they assert the fallback with `expectSimpleFallback`.
 */
export async function rendererPath(page: Page, testInfo: TestInfo): Promise<RendererPath> {
  const mirror = page.locator("#scene-mirror");
  await expect(mirror).toHaveAttribute("data-renderer", /^(3d|simple)$/, { timeout: 60_000 });
  const value = await mirror.getAttribute("data-renderer");
  const path: RendererPath = value === "3d" ? "3d" : "simple";
  testInfo.annotations.push({ type: "renderer-path", description: path });
  return path;
}

/** The fallback of Requirement 48.7: the text, the Simple renderer and the Simple quality, and no Three_Chunk request. */
export async function expectSimpleFallback(page: Page, chunkRequests: readonly string[]): Promise<void> {
  const mirror = page.locator("#scene-mirror");
  await expect(page.getByText("3D graphics are not available on this device.")).toBeVisible();
  await expect(mirror).toHaveAttribute("data-renderer", "simple");
  await expect(mirror).toHaveAttribute("data-quality", "simple");
  expect(chunkRequests, "Three_Chunk requests on the simple path").toHaveLength(0);
}

/** The URL pattern the Three_Chunk is served from (dev modules and the built chunk). */
export const THREE_CHUNK = /\/src\/ui\/three\/|\/node_modules\/(?:\.vite\/deps\/)?three\b|\/assets\/(?:proof|three)-[^/]*\.js/;

/** Record the URL of every request to the Three_Chunk from now on. */
export function watchChunk(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (r) => {
    if (THREE_CHUNK.test(new URL(r.url()).pathname)) seen.push(r.url());
  });
  return seen;
}
