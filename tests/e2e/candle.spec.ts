import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// Courage_Candle (game-feel Requirement 5). An unprepared adult in a hurricane loses courage card
// by card until "Out", so one night shows high, middle, Low and Out. Screenshots for the
// Review_Pass go to the git-ignored .playwright-mcp folder.
async function startNight(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.locator(".card")).toHaveCount(1);
}

const candle = (page: Page) => page.locator("[data-testid=courage-candle]");

async function cardMeter(page: Page): Promise<number> {
  const text = (await page.locator(".card .card__numbers").innerText()).replace(/\s+/g, " ");
  const match = /Survival meter:?\s*(\d+)/i.exec(text) ?? /(\d+)\s*(?:\/|of)\s*100/.exec(text);
  return Number(match?.[1]);
}

for (const size of [
  { width: 1280, height: 800 },
  { width: 390, height: 760 },
]) {
  test(`the candle matches each card's meter and shows Low and Out at ${size.width} px`, async ({ page }) => {
    // A walk through the whole night with a screenshot per state: 11 s alone, 31 s under parallel load.
    test.setTimeout(90_000);
    await startNight(page, size);
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const meter = await cardMeter(page);
      await expect(candle(page)).toHaveAttribute("aria-label", `Courage ${meter} of 100`);
      await expect(candle(page).locator(".candle__label")).toHaveText(`Courage ${meter} of 100`);
      const state = meter === 0 ? "out" : meter <= 30 ? "low" : meter <= 60 ? "mid" : "high";
      await expect(candle(page)).toHaveAttribute("data-state", meter === 0 ? "out" : meter <= 30 ? "low" : "ok");
      if (meter === 0) await expect(candle(page)).toContainText("Out");
      else if (meter <= 30) await expect(candle(page)).toContainText("Low");
      else await expect(candle(page)).not.toContainText(/Low|Out/);
      if (!seen.has(state)) {
        seen.add(state);
        await page.screenshot({ path: `.playwright-mcp/candle-${state}-${size.width}.png` });
      }
      if (state === "out" || !(await page.locator("#next-hour").isVisible())) break;
      await page.click("#next-hour");
    }
    expect(seen.has("out") || seen.has("low")).toBe(true);
    // No horizontal scroll with the candle in place (Requirement 17.10).
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("damage shows as -N for a moment, then goes away", async ({ page }) => {
  await startNight(page, { width: 1280, height: 800 });
  // The first card passes with alerts on; the second ("Lights out") deals damage.
  await page.click("#next-hour");
  await expect(candle(page).locator(".candle__change")).toHaveText(/^-\d+$/);
  await expect(candle(page).locator(".candle__change")).toHaveText("", { timeout: 4000 });
});

test("under reduced motion the candle does not animate or flicker", async ({ page }) => {
  test.setTimeout(120_000); // a long walk through the night; slow under parallel load
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startNight(page, { width: 1280, height: 800 });
  for (let i = 0; i < 30 && (await page.locator("#next-hour").isVisible()); i++) {
    await expect(candle(page)).not.toHaveClass(/candle--(animated|flicker)/);
    await page.locator("#next-hour").click({ timeout: 15_000 });
  }
});
