import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// The Ghost_Guide and its Speech_Bubble on the Night_Stage (game-feel Requirement 4).
// Screenshots go to the git-ignored .playwright-mcp/ folder for the Review_Pass.
const SHOTS = ".playwright-mcp";

async function startNight(page: Page): Promise<void> {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.locator(".card")).toHaveCount(1);
}

async function shoot(page: Page, name: string): Promise<void> {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 800 });
    await page.screenshot({ path: `${SHOTS}/wick-${name}-${width}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

test("Wick winces on a fail, speaks real text, and is hidden from screen readers", async ({ page }) => {
  await startNight(page);
  await expect(page.locator(".card")).toHaveAttribute("data-outcome", "fail");
  const guide = page.getByTestId("ghost-guide");
  await expect(guide).toHaveAttribute("data-expression", "wince");
  await expect(guide.locator(".ghost-guide__art")).toHaveAttribute("aria-hidden", "true");
  const text = (await page.getByTestId("speech-bubble").locator(".speech-bubble__text").textContent()) ?? "";
  expect(text.length).toBeGreaterThanOrEqual(1);
  expect(text.length).toBeLessThanOrEqual(120);
  // One announcement holds the card text and the bubble text.
  await expect(page.locator("[role=status][aria-live=polite]").first()).toContainText(`Wick says: ${text}`);
  await shoot(page, "fail");
});

test("Wick cheers on a pass", async ({ page }) => {
  await startNight(page);
  await page.click("#skip-night");
  await page.locator('#autopsy li[data-event="the-warning"] input').check();
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.locator(".card")).toHaveAttribute("data-outcome", "pass");
  await expect(page.getByTestId("ghost-guide")).toHaveAttribute("data-expression", "cheer");
  await shoot(page, "pass");
});

test("Wick speaks a zombified line on the last card, and moves no more under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startNight(page);
  while (await page.locator("#next-hour").isVisible()) await page.click("#next-hour");
  await expect(page.getByTestId("ghost-guide")).toHaveAttribute("data-expression", "wince");
  await expect(page.locator(".card [data-testid=card-verdict]")).toHaveText(/zombified/i);
  await expect(page.locator(".ghost-guide__art--pop")).toHaveCount(0);
  await shoot(page, "zombified");
});
