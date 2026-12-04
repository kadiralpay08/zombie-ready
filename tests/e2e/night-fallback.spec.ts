import { expect, test } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// The Night_Stage without WebGL2, in the default project (showtime tasks 1.14 and 3.11, Requirements 48.7, 49.1,
// 51.6, 50.7). The default project launches Chromium with WebGL off (task 3.17), and an init script also makes
// getContext("webgl2") return null, so the check holds when a browser has WebGL anyway. The Night_Stage then
// shows the Simple renderer, the Scene_Mirror says so, no canvas exists and the Three_Chunk is never requested.

/** Requests for the Three_Chunk: House_3D's modules or three.js, in dev (Vite) or built form. */
const THREE_CHUNK = /\/src\/ui\/three\/|\/node_modules\/(?:\.vite\/deps\/)?three\b|\/assets\/(?:proof|three|house3d-renderer)-[^/]*\.js/;

test("the Night_Stage shows Simple graphics and loads no Three_Chunk without WebGL2", async ({ page }) => {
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

  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  const mirror = page.locator("#scene-mirror");
  await expect(mirror).toHaveAttribute("data-renderer", "simple");
  await expect(mirror).toHaveAttribute("data-context-lost", "false");
  await expect(mirror).toHaveAttribute("data-quality", "simple");
  await expect(mirror).toHaveAttribute("data-lifted-walls", "");
  await expect(mirror).toHaveAttribute("data-flashlight-beam", "off");
  await expect(mirror).toHaveAttribute("data-frames", "0");
  await expect(mirror).toHaveAttribute("data-draw-calls", "0");
  await expect(mirror).toHaveAttribute("data-triangles", "0");
  await expect(mirror).toHaveAttribute("aria-hidden", "true");
  await expect(mirror).toBeHidden();
  await expect(page.locator("canvas")).toHaveCount(0);
  // The Simple renderer draws the cross-section, and the status area stays hidden: nothing was too slow.
  await expect(page.locator(".simple-stage__scene svg")).toHaveCount(8);
  await expect(page.locator("#quality-simple")).toBeHidden();
  await page.waitForLoadState("networkidle");
  expect(threeRequests, "Three_Chunk requests").toEqual([]);
});
