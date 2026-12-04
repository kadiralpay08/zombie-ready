import { expect, test } from "@playwright/test";

// The 3D_Proof without WebGL2, in the default project (showtime task 1.14, Requirements 48.7,
// 51.4, 51.6). An init script makes getContext("webgl2") return null; task 3.17 later replaces
// this stub by turning WebGL off for the whole default project.

/** Requests for the Three_Chunk: the proof module or three.js, in dev (Vite) or built form. */
const THREE_CHUNK = /\/src\/ui\/three\/|\/node_modules\/(?:\.vite\/deps\/)?three\b|\/assets\/proof-[^/]*\.js/;

test("the 3D_Proof shows the fallback text and loads no Three_Chunk without WebGL2", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // Return null for webgl2 only; every other context type keeps working.
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === "webgl2") return null;
      return (original as (this: HTMLCanvasElement, type: string, ...args: unknown[]) => RenderingContext | null).call(this, type, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const threeRequests: string[] = [];
  page.on("request", (request) => {
    if (THREE_CHUNK.test(new URL(request.url()).pathname)) threeRequests.push(request.url());
  });

  await page.goto("/?proof=3d");
  await expect(page.locator("#proof-fallback")).toHaveText("3D graphics are not available on this device.");
  await expect(page.locator("#proof-fallback")).toBeVisible();
  const mirror = page.locator("#scene-mirror");
  await expect(mirror).toHaveAttribute("data-renderer", "simple");
  await expect(mirror).toHaveAttribute("data-context-lost", "false");
  await expect(mirror).toHaveAttribute("data-lifted-walls", "");
  await expect(mirror).toHaveAttribute("data-flashlight-beam", "off");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator("#proof-controls")).toBeHidden();
  await page.waitForLoadState("networkidle");
  expect(threeRequests, "Three_Chunk requests").toEqual([]);
});
