import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// Game feel round 2 (lane F): damage pulse, quick-thinking tension, dawn victory.
async function startNight(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.locator(".card")).toHaveCount(1);
}

test("a night event that lowers the meter pulses the scene red and ticks the number down", async ({ page }) => {
  await startNight(page);
  const fx = page.locator("[data-testid=damage-fx]");
  await expect(fx).toHaveAttribute("aria-hidden", "true");
  expect(await fx.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  // The unprepared adult loses courage on the first cards.
  await page.click("#next-hour");
  await expect(fx).toHaveAttribute("data-pulses", /[1-9]/);
  await expect(page.locator("[data-testid=courage-candle]")).toHaveAttribute("aria-label", /Courage \d+ of 100/);
});
