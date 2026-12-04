import { expect, test } from "@playwright/test";
import { addPet, addSurvivor, chooseThreat, watchOutbound, skipTitle } from "./helpers.ts";

// Requirement 11.7, 11.8 and 9.11: a full session sends nothing to any other site.
test("a full session makes no requests to other origins and needs no account", async ({ page, baseURL }) => {
  const outbound = watchOutbound(page, baseURL!);
  await skipTitle(page);
  await page.goto("/");
  await expect(page.getByRole("note", { name: "Unofficial notice" })).toBeVisible();
  await addSurvivor(page, "adult", "Ana");
  await addPet(page, "cat");
  await chooseThreat(page, "wildfire");
  await page.click("#nav-supplies");
  await page.fill("#item-water", "3");
  await page.check("#item-radio");
  await page.click("#start-night");
  await page.click("#skip-night");
  await page.locator("#autopsy input[type=checkbox]").first().check();
  await page.click("#nav-manual");
  await page.reload();
  await expect(page.locator("[data-survivor]")).toHaveCount(1);
  expect(outbound).toEqual([]);
  await expect(page.getByText(/sign in|log in|create an account/i)).toHaveCount(0);
});