import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { ROOM_PROPS } from "../../../src/sim/room-props.ts";

// The dev-only Art_Gallery at /?gallery=art (art-pass task 5.3, Requirements 13.1 to 13.4, 14.4),
// read through the Scene_Mirror and the DOM only. Runs in the chromium-3d project (SwiftShader).
// No pixel comparison: the art is judged in the Review_Pass screenshots.

const FRAME_DRAW_CALL_BUDGET = 250;

/** Open the gallery and wait until House_3D has drawn at least one frame. */
async function openGallery(page: Page, query = ""): Promise<Locator> {
  await page.goto(`/?gallery=art${query}`);
  const mirror = page.locator("#scene-mirror");
  await expect(mirror).toHaveAttribute("data-renderer", "3d", { timeout: 60_000 });
  await expect.poll(async () => Number(await mirror.getAttribute("data-frames")), { timeout: 30_000 }).toBeGreaterThan(0);
  await expect(page.locator("#gallery-controls")).toBeVisible();
  return mirror;
}

const frames = async (mirror: Locator): Promise<number> => Number(await mirror.getAttribute("data-frames"));

test.describe("Art_Gallery", () => {
  test("lists the eight rooms and their Props, with one aria-hidden canvas and a named heading", async ({ page }) => {
    const mirror = await openGallery(page);
    await expect(page.getByRole("heading", { level: 1, name: "Art gallery" })).toBeVisible();
    const rooms = mirror.locator(":scope > [data-room]");
    await expect(rooms).toHaveCount(Object.keys(ROOM_PROPS).length);
    for (const [room, props] of Object.entries(ROOM_PROPS)) {
      const listed = await mirror.locator(`:scope > [data-room="${room}"] [data-prop]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-prop")));
      expect(listed, `Props of ${room}`).toEqual([...props]);
    }
    const canvas = page.locator("canvas");
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    await expect(mirror).toHaveAttribute("aria-hidden", "true");
  });

  test("the room, Exterior and Title shot buttons change the view and keep the mirror in step", async ({ page }) => {
    const mirror = await openGallery(page);
    await page.getByRole("button", { name: "Garage close-up" }).click();
    await expect(mirror).toHaveAttribute("data-view", "room");
    await expect(mirror).toHaveAttribute("data-room", "garage");
    await expect(page.getByRole("button", { name: "Garage close-up" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Exterior" }).click();
    await expect(mirror).toHaveAttribute("data-view", "exterior");
    await expect(page.getByRole("button", { name: "Garage close-up" })).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "Title shot" }).click();
    await expect(mirror).toHaveAttribute("data-view", "hero");
    await expect(page.locator("#gallery-view")).toContainText("title shot");
    await page.getByRole("button", { name: "Kitchen close-up" }).click();
    await expect(mirror).toHaveAttribute("data-view", "room");
    await expect(mirror).toHaveAttribute("data-room", "kitchen");
  });

  test("the lights toggle changes the lights state in the mirror and in the text", async ({ page }) => {
    const mirror = await openGallery(page);
    await expect(mirror).toHaveAttribute("data-lights", "on");
    await page.getByRole("button", { name: "Lights out" }).click();
    await expect(mirror).toHaveAttribute("data-lights", "off");
    await expect(page.locator("#gallery-lights-state")).toContainText("Lights out");
    await page.getByRole("button", { name: "Lights on" }).click();
    await expect(mirror).toHaveAttribute("data-lights", "on");
  });

  test("the quality buttons change data-quality and the whole frame stays within 250 draw calls at every level", async ({ page }) => {
    const mirror = await openGallery(page, "&view=hero");
    // Software rendering starts at low: no post-processing there (showtime Requirement 56.5).
    await expect(mirror).toHaveAttribute("data-quality", "low");
    for (const level of ["high", "medium", "low"] as const) {
      await page.getByRole("button", { name: `Quality: ${level}` }).click();
      await expect(mirror).toHaveAttribute("data-quality", level);
      await expect(page.getByRole("button", { name: `Quality: ${level}` })).toHaveAttribute("aria-pressed", "true");
      const before = await frames(mirror);
      await expect.poll(() => frames(mirror), { timeout: 20_000 }).toBeGreaterThan(before);
      const calls = Number(await mirror.getAttribute("data-draw-calls"));
      expect(calls, `draw calls at ${level}`).toBeGreaterThan(0);
      expect(calls, `draw calls at ${level}`).toBeLessThanOrEqual(FRAME_DRAW_CALL_BUDGET);
    }
  });

  test("the Ambient motion toggle starts and stops the decoration loop", async ({ page }) => {
    const mirror = await openGallery(page);
    await expect(mirror).toHaveAttribute("data-ambient", "off");
    await page.getByRole("button", { name: "Ambient motion: off" }).click();
    await expect(mirror).toHaveAttribute("data-ambient", "on");
    const before = await frames(mirror);
    await expect.poll(() => frames(mirror), { timeout: 20_000 }).toBeGreaterThan(before + 2);
    await page.getByRole("button", { name: "Ambient motion: on" }).click();
    await expect(mirror).toHaveAttribute("data-ambient", "off");
    // An idle scene renders no frame (showtime Requirement 46.2).
    await page.waitForTimeout(500);
    const idle = await frames(mirror);
    await page.waitForTimeout(800);
    expect(await frames(mirror)).toBe(idle);
  });

  test("reduced motion holds the Ambient motion and the title shot still", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const mirror = await openGallery(page, "&view=hero&ambient=on");
    await expect(mirror).toHaveAttribute("data-motion", "reduced");
    await expect(page.locator("#gallery-view")).toContainText("held still");
    await expect(page.locator("#gallery-ambient-state")).toContainText("still picture");
    await page.waitForTimeout(500);
    const idle = await frames(mirror);
    await page.waitForTimeout(800);
    expect(await frames(mirror)).toBe(idle);
  });

  test("works by keyboard alone: every control is a focusable button", async ({ page }) => {
    await openGallery(page);
    const buttons = page.locator("#gallery-controls button");
    expect(await buttons.count()).toBeGreaterThanOrEqual(8 + 2 + 2 + 3);
    await page.getByRole("button", { name: "Bedroom close-up" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#scene-mirror")).toHaveAttribute("data-room", "bedroom");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Bathroom close-up" })).toBeFocused();
  });
});
