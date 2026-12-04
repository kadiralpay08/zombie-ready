import { expect, test } from "@playwright/test";
import { addSurvivor, skipTitle, startHunt } from "./helpers";

test("the page never scrolls: Space with the scene focused leaves scrollY at 0", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult", "Ada");
  await startHunt(page, "real");
  await page.locator("#scene-panel").focus().catch(() => undefined);
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const noScroll = await page.evaluate(() => getComputedStyle(document.documentElement).overflow === "hidden" && getComputedStyle(document.body).overflow === "hidden");
  expect(noScroll).toBe(true);
});

test("the title and the HUD screens fit the viewport with no page scroll", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Start" }).click();
  await page.click("#nav-threat");
  await expect(page.locator("#main.hud-panel")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
});
