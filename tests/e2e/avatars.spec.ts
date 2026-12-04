import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { addPet, addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// Family_Avatars on the Night_Stage and the Result screen (game-feel Requirement 3).
async function startNight(page: Page, members: { survivors: number; pets: number }): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await skipTitle(page);
  await page.goto("/");
  for (let i = 0; i < members.survivors; i++) await addSurvivor(page, "adult");
  for (let i = 0; i < members.pets; i++) await addPet(page, "dog");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.locator(".card")).toHaveCount(1);
}

test("one hidden avatar and one visible label per member, reacting to the card", async ({ page }) => {
  await startNight(page, { survivors: 1, pets: 1 });
  const items = page.locator("[data-testid=avatars] .avatar");
  await expect(items).toHaveCount(2);
  await expect(items.locator(".avatar__label")).toHaveText(["Adult 1", "dog 1"].map((s) => new RegExp(`^${s}$`, "i")));
  await expect(items.locator(".avatar__label").first()).toBeVisible();
  expect(await items.locator("svg[aria-hidden=true]").count()).toBe(2);
  expect(await items.locator(".avatar__art[aria-hidden=true]").count()).toBe(2);
  // An unprepared family fails "The warning": the avatars wince, and the card says FAIL in text.
  await expect(page.locator(".card")).toHaveAttribute("data-outcome", "fail");
  await expect(items.first()).toHaveAttribute("data-reaction", "wince");
  // The night ends zombified: the avatars turn into silly zombies, and the page says so in text.
  while (await page.locator("#next-hour").isVisible()) await page.click("#next-hour");
  await expect(items.first()).toHaveAttribute("data-reaction", "zombified");
  await expect(page.locator("#night-outcome")).toContainText("zombified");
  await page.click("#see-result");
  await expect(page.locator("[data-testid=avatars] .avatar")).toHaveCount(2);
  await expect(page.locator("[data-testid=avatars] .avatar").first()).toHaveAttribute("data-reaction", "zombified");
});

test("more than 8 members show 8 avatars and '+N more'", async ({ page }) => {
  await startNight(page, { survivors: 8, pets: 2 });
  await expect(page.locator("[data-testid=avatars] .avatar")).toHaveCount(8);
  await expect(page.locator("[data-testid=avatars-more]")).toHaveText("+2 more");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("reactions last 600 ms or less, and reduced motion adds no motion class", async ({ page }) => {
  await startNight(page, { survivors: 1, pets: 0 });
  const art = page.locator("[data-testid=avatars] .avatar__art").first();
  await expect(art).toHaveClass(/avatar--react-wince/);
  const ms = await art.evaluate((el) => parseFloat(getComputedStyle(el).animationDuration) * 1000);
  expect(ms).toBeLessThanOrEqual(600);
  await expect(page.locator("[data-testid=avatars] .avatar").first()).toHaveClass(/avatar--bob/);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await page.click("#next-hour");
  const reduced = page.locator("[data-testid=avatars] .avatar").first();
  await expect(reduced).toHaveAttribute("data-reaction", /cheer|wince/);
  await expect(reduced).not.toHaveClass(/avatar--bob/);
  expect(await reduced.locator(".avatar__art").getAttribute("class")).not.toMatch(/avatar--react/);
});
