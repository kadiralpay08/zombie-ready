import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { addPet, addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// Regression tests for the playtest fixes found by using the app through Playwright MCP.

async function toSupplies(page: Page, threat = "hurricane"): Promise<void> {
  await chooseThreat(page, threat);
  await page.click("#nav-supplies");
}

test("1. the survival clock stays visible while scrolling and flashes the change", async ({ page }) => {
  for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 760 }]) {
    await page.setViewportSize(size);
    await skipTitle(page);
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await addSurvivor(page, "adult");
    await toSupplies(page);
    await page.locator("#start-night").scrollIntoViewIfNeeded();
    await expect(page.locator("[data-testid=survival-clock]")).toBeInViewport();
    await page.click("#item-water");
    await page.keyboard.type("3");
    if (size.width < 1024) {
      // The clock sticks to the top of the panel on every width, so a focused control must not sit under it.
      await page.focus("#item-whistle");
      const bar = await page.locator("[data-testid=survival-clock]").boundingBox();
      const field = await page.locator("#item-whistle").boundingBox();
      const underClock = field!.y < bar!.y + bar!.height && field!.y + field!.height > bar!.y;
      expect(underClock).toBe(false);
    } else {
      // On wide screens the clock is a sticky strip at the top of the panel, above the list.
      const clock = await page.locator("[data-testid=survival-clock]").boundingBox();
      const panel = await page.locator("#main").boundingBox();
      expect(clock!.y).toBeLessThanOrEqual(panel!.y + 32);
      expect(clock!.x).toBeGreaterThanOrEqual(panel!.x);
    }
    await expect(page.locator("[data-testid=clock-delta]")).toHaveText("Change: +6 hours");
    await expect(page.locator("[data-testid=clock-delta]")).toHaveClass(/clock__delta--show/);
    await expect(page.locator("[data-testid=clock-delta]")).not.toHaveClass(/clock__delta--show/, { timeout: 5000 });
  }
});

test("2. each new card comes into view with focus on its heading, and Next stays put", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await toSupplies(page, "powerOutage");
  await page.check("#item-radio");
  await page.click("#start-night");
  const next = page.locator("#next-hour");
  const first = await next.boundingBox();
  for (let i = 0; i < 3; i++) {
    await next.click();
    const heading = page.locator(".card h3").last();
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    const box = await next.boundingBox();
    expect(Math.abs(box!.y - first!.y)).toBeLessThan(2);
  }
});

test("3. items that cannot apply are hidden, and appear when they do", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await toSupplies(page);
  for (const id of ["petFoodAndWater", "petFriendlyDestination", "infantSupplies", "spareGlasses", "devicePowerPlanConfirmed", "medicationPlanConfirmed"]) {
    await expect(page.locator(`#item-${id}`)).toHaveCount(0);
  }
  await page.click("#nav-household");
  await addSurvivor(page, "infant");
  await addPet(page, "dog");
  await page.click("#nav-supplies");
  for (const id of ["petFoodAndWater", "petFriendlyDestination", "infantSupplies"]) await expect(page.locator(`#item-${id}`)).toHaveCount(1);
  await expect(page.locator("#item-spareGlasses")).toHaveCount(0);
});

test("4 and 5. a PASS card tells a passing story, and generated labels start sentences capitalized", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await expect(page.locator("[data-survivor] .label")).toHaveText("Adult 1");
  await toSupplies(page, "powerOutage");
  await page.check("#item-radio");
  await page.click("#start-night");
  const card = page.locator('.card[data-event="the-warning"]');
  await expect(card).toHaveAttribute("data-outcome", "pass");
  await expect(card.locator(".story")).not.toContainText(/no radio|no alerts/);
  await expect(card.locator(".story")).not.toContainText(/(^|[.!?] )adult 1/);
});

test("6. the autopsy shows only what is missing", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await toSupplies(page, "powerOutage");
  await page.click("#item-daysOfFood");
  await page.keyboard.type("3");
  await page.click("#item-flashlights");
  await page.keyboard.type("1");
  await page.click("#start-night");
  await page.click("#skip-night");
  const dinner = page.locator('#autopsy li[data-event="dinner-in-the-dark"] .missing__list');
  await expect(dinner).toHaveText("Manual can opener");
  const lights = page.locator('#autopsy li[data-event="lights-out"] .missing__list');
  await expect(lights).toHaveText("Extra batteries");
});

test("7. replays show the meter change once the hours stop moving", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await toSupplies(page, "powerOutage");
  await page.click("#start-night");
  await page.click("#skip-night");
  const left = page.locator("#autopsy input[type=checkbox]:not(:checked)");
  const changes: string[] = [];
  for (let n = await left.count(); n > 0; n--) {
    await left.first().click();
    await expect(left).toHaveCount(n - 1);
    changes.push((await page.locator("#replay-delta").textContent()) ?? "");
  }
  await expect(page.locator("#result-headline")).toHaveText("You saw dawn on day 3");
  expect(changes.some((c) => /\+0 hours, \+\d+ meter at dawn/.test(c))).toBe(true);
  expect(changes.every((c) => c !== "Replay: +0 hours")).toBe(true);
});

test("8. the app has an original ghost favicon", async ({ page, request }) => {
  await skipTitle(page);
  await page.goto("/");
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/favicon.svg");
  const res = await request.get("/favicon.svg");
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain("ghost");
});

test("9. lines that draw on two guidance sections link both", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await addSurvivor(page, "adult");
  await toSupplies(page, "earthquake");
  await page.click("#start-night");
  await page.click("#skip-night");
  const links = (id: string) => page.locator(`#autopsy li[data-event="${id}"] .sources a`);
  await expect(links("the-warning")).toHaveText(["www.ready.gov/kit", "www.ready.gov/plan"]);
  await expect(links("scattered")).toHaveText(["www.ready.gov/plan", "www.ready.gov/evacuation"]);
  await expect(links("hiss-in-the-kitchen")).toHaveText(["www.ready.gov/safety-skills", "www.ready.gov/kit"]);
  await expect(page.locator("#autopsy")).not.toContainText(/out-of-area|spare supply/);
});