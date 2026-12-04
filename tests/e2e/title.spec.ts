import { expect, test } from "@playwright/test";
import { addSurvivor } from "./helpers.ts";

test("the Title_Screen shows first, fits the viewport, and Start opens the creator", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Zombie-Ready" })).toBeVisible();
  await expect(page.locator(".title__question")).toBeVisible();
  await expect(page.getByRole("note", { name: "Unofficial notice" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight || document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await expect(page.locator("#title-start")).toBeFocused();
  expect(await page.evaluate(() => performance.getEntriesByName("title-interactive").length)).toBe(1);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Who is hiding in your house?" })).toBeVisible();
});

test("Back to the title keeps the saved household", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await addSurvivor(page, "adult", "Ada");
  await expect(page.locator("#household-survivors, [data-lineup]").first()).toBeVisible();
  await page.getByRole("button", { name: "Back to the title screen" }).click();
  await expect(page.locator("#title-start")).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("Ada").first()).toBeVisible();
});

