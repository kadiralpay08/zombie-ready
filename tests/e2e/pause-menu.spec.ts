import { expect, test } from "@playwright/test";
import { addSurvivor, skipTitle } from "./helpers";

test("Escape opens the pause menu, traps focus and closes back to where it was", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult", "Ada");
  await page.click("#nav-threat");
  await page.keyboard.press("Escape");
  const menu = page.locator("#pause-menu");
  await expect(menu).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-pause-open", "");
  await expect(page.locator("#pause-resume")).toBeFocused();
  for (let i = 0; i < 5; i++) await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.getElementById("pause-menu")?.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-pause-open", "");
});

test("the pause button opens the menu, Controls shows the key map and Back returns", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await page.click("#pause-button");
  await page.click("#pause-controls");
  await expect(page.getByRole("dialog", { name: "Controls" })).toBeVisible();
  await expect(page.locator(".keycap").first()).toBeVisible();
  await page.click("#controls-back");
  await expect(page.locator("#pause-menu")).toBeVisible();
  await page.click("#pause-resume");
  await expect(page.locator("#pause-menu")).toHaveCount(0);
  await expect(page.locator("#pause-button")).toBeFocused();
  await page.keyboard.press("h");
  await expect(page.getByRole("dialog", { name: "Controls" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#controls-card")).toHaveCount(0);
});

test("Back to title leaves the game, and Settings opens the settings panel", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await page.keyboard.press("Escape");
  await page.click("#pause-settings");
  await expect(page.locator("#settings-panel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#settings-panel")).toBeHidden();
  await expect(page.locator("#pause-menu")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.click("#pause-title");
  await expect(page.locator("#title-start")).toBeVisible();
});

test("chapter cards show on a step change when asked for and never block the screen", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/?chapters=on");
  await addSurvivor(page, "adult", "Ada");
  await page.click("#nav-threat");
  await expect(page.getByTestId("chapter-card")).toContainText("Chapter 3");
  await expect(page.locator("#main h2").first()).toBeVisible();
  await page.keyboard.press("x");
  await expect(page.getByTestId("chapter-card")).toHaveCount(0);
});
