import { expect, test } from "@playwright/test";
import { ROOM_PROPS } from "../../../src/sim/room-props.ts";
import { particleBudget } from "../../../src/sim/weather.ts";
import { expectSimpleFallback, holdQuality, rendererPath, watchChunk } from "./helpers.ts";

// The @webkit-smoke subset (showtime task 3.39): it runs in the `webkit-3d` project as well as in
// `chromium-3d`. It reads the Scene_Mirror and the DOM only, makes no pixel comparison and never skips:
// on a device without WebGL2 each test asserts the fallback of Requirement 48.7 instead.

test.beforeEach(async ({ page }) => {
  await holdQuality(page);
});

test.describe("3D smoke", () => {
  test("rooms and Props in the Scene_Mirror @webkit-smoke", async ({ page }, testInfo) => {
    const chunk = watchChunk(page);
    await page.goto("/?proof=3d");
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, chunk);
    const mirror = page.locator("#scene-mirror");
    await expect(mirror.locator(":scope > [data-room]")).toHaveCount(Object.keys(ROOM_PROPS).length);
    for (const [room, props] of Object.entries(ROOM_PROPS)) {
      const listed = await mirror.locator(`:scope > [data-room="${room}"] [data-prop]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-prop")));
      expect(listed, `Props of ${room}`).toEqual([...props]);
    }
    await expect(page.locator("canvas")).toHaveAttribute("aria-hidden", "true");
    expect(chunk.length, "Three_Chunk requests on the 3d path").toBeGreaterThan(0);
  });

  test("lights out turns the flashlight on @webkit-smoke", async ({ page }, testInfo) => {
    const chunk = watchChunk(page);
    await page.goto("/?proof=3d");
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, chunk);
    const mirror = page.locator("#scene-mirror");
    await expect(page.locator("#proof-controls")).toBeVisible();
    await expect(mirror).toHaveAttribute("data-flashlight", "off");
    await page.locator("#proof-lights").click();
    await expect(mirror).toHaveAttribute("data-lights", "off");
    await expect(mirror).toHaveAttribute("data-flashlight", "on");
    // The beam attribute of the Scene_Mirror arrives with Lane A's lighting work; read it when present.
    const beam = await mirror.getAttribute("data-flashlight-beam");
    if (beam !== null) expect(beam).not.toBe("");
  });

  test("weather Particles stay within particleBudget @webkit-smoke", async ({ page }, testInfo) => {
    const chunk = watchChunk(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/?proof=3d");
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, chunk);
    const mirror = page.locator("#scene-mirror");
    await expect(page.locator("#proof-controls")).toBeVisible();
    await page.locator("#proof-rain").click();
    await expect(mirror).toHaveAttribute("data-weather", "rain");
    await expect.poll(async () => Number(await mirror.getAttribute("data-particles"))).toBeGreaterThan(0);
    expect(Number(await mirror.getAttribute("data-particles"))).toBeLessThanOrEqual(particleBudget("3d", 1280));
  });

  test("reduced motion shows the still state @webkit-smoke", async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const chunk = watchChunk(page);
    await page.goto("/?proof=3d");
    const path = await rendererPath(page, testInfo);
    const mirror = page.locator("#scene-mirror");
    await expect(mirror).toHaveAttribute("data-motion", "reduced");
    if (path === "simple") return expectSimpleFallback(page, chunk);
    await page.locator("#proof-rain").click();
    await expect(page.locator("#proof-reduced-note")).toBeVisible();
    await page.waitForTimeout(1_500);
    await expect(mirror).toHaveAttribute("data-particles", "0");
    await expect(mirror).toHaveAttribute("data-lightning-count", "0");
  });

  test("the page makes only own-origin requests @webkit-smoke", async ({ page, baseURL }, testInfo) => {
    const origin = new URL(baseURL ?? "http://localhost").origin;
    const foreign: string[] = [];
    page.on("request", (r) => {
      const u = new URL(r.url());
      if (u.protocol === "data:" || u.protocol === "blob:" || u.protocol === "about:") return;
      if (u.origin !== origin) foreign.push(r.url());
    });
    await page.goto("/?proof=3d");
    await rendererPath(page, testInfo);
    await page.waitForTimeout(1_000);
    expect(foreign, "requests to another origin").toEqual([]);
  });
});
