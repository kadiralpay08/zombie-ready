import { expect, test } from "@playwright/test";

// The dev-only Art_Gallery without WebGL2, in the default project (art-pass task 5.3, Requirement
// 13.5): the fallback text of showtime Requirement 48.7, a Simple Scene_Mirror and no Three_Chunk.

/** Requests for the Three_Chunk: three.js or the gallery module, in dev (Vite). */
const THREE_CHUNK = /\/src\/ui\/three\/|\/node_modules\/(?:\.vite\/deps\/)?three\b/;

test("the Art_Gallery shows the fallback text and loads no Three_Chunk without WebGL2", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === "webgl2") return null;
      return (original as (this: HTMLCanvasElement, type: string, ...args: unknown[]) => RenderingContext | null).call(this, type, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const threeRequests: string[] = [];
  page.on("request", (request) => {
    if (THREE_CHUNK.test(new URL(request.url()).pathname)) threeRequests.push(request.url());
  });

  await page.goto("/?gallery=art");
  await expect(page.locator("#gallery-fallback")).toHaveText("3D graphics are not available on this device.");
  await expect(page.locator("#scene-mirror")).toHaveAttribute("data-renderer", "simple");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator("#gallery-controls")).toBeHidden();
  await page.waitForLoadState("networkidle");
  expect(threeRequests, "Three_Chunk requests").toEqual([]);
});
