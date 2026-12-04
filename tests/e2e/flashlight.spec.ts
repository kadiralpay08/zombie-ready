import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// Flashlight_Moment at "Lights out" (game-feel task 11.2; Requirements 9.1 to 9.11).

/** Start a hurricane night for this many adults who hold this many flashlights. */
async function startNight(page: Page, adults: number, flashlights: number, size = { width: 1280, height: 800 }): Promise<void> {
  await page.setViewportSize(size);
  await skipTitle(page);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  for (let i = 0; i < adults; i++) await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  if (flashlights > 0) {
    await page.click("#item-flashlights");
    await page.keyboard.type(String(flashlights));
  }
  await page.click("#start-night");
}

/** Press Next until the Flashlight_Moment or the "Lights out" card is on screen. */
async function reachLightsOut(page: Page): Promise<Locator> {
  const card = page.locator(".card");
  for (let i = 0; i < 12; i++) {
    if ((await card.getAttribute("data-moment")) === "flashlight" || (await card.getAttribute("data-event")) === "lights-out") return card;
    await page.click("#next-hour");
  }
  throw new Error("Never reached Lights out");
}

const num = async (card: Locator, name: string): Promise<number> => Number(await card.getAttribute(name));

/** Walk the beam to the kit with arrow keys only. */
async function findByKeys(page: Page, card: Locator): Promise<number> {
  const kit = { x: await num(card, "data-kit-x"), y: await num(card, "data-kit-y") };
  let presses = 0;
  for (let i = 0; i < 40 && (await card.getAttribute("data-moment")) === "flashlight"; i++) {
    const dx = kit.x - (await num(card, "data-beam-x"));
    const dy = kit.y - (await num(card, "data-beam-y"));
    const key = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : dy > 0 ? "ArrowDown" : "ArrowUp";
    await page.keyboard.press(key);
    presses++;
  }
  return presses;
}

test("with enough flashlights the lights go out, focus moves to the heading and the start is announced", async ({ page }) => {
  await startNight(page, 1, 1);
  const moment = await reachLightsOut(page);
  await expect(moment).toHaveAttribute("data-moment", "flashlight");
  await expect(moment.locator("h3")).toBeFocused();
  await expect(moment.locator("h3")).toHaveText("Lights out: find the kit");
  await expect(page.locator("#night-stage")).toHaveClass(/night-stage--dark/);
  await expect(page.locator("[role=status][aria-live=polite]")).toContainText("The lights went out. Move the beam");
  await expect(page.locator("[data-testid=flashlight-status]")).toContainText("s left");
  await page.screenshot({ path: `.playwright-mcp/flashlight-dark-1280.png` });
});

test("the arrow keys move the beam by a fixed step and finding the kit shows the Lights out card", async ({ page }) => {
  await startNight(page, 1, 1);
  const moment = await reachLightsOut(page);
  const x0 = await num(moment, "data-beam-x");
  await page.keyboard.press("ArrowRight");
  expect(await num(moment, "data-beam-x")).toBe(x0 + 6);
  await page.keyboard.press("ArrowLeft");
  expect(await num(moment, "data-beam-x")).toBe(x0);
  await findByKeys(page, moment);
  const card = page.locator('.card[data-event="lights-out"]');
  await expect(card).toBeVisible();
  await expect(card.locator("h3")).toBeFocused();
  await expect(page.locator("[role=status][aria-live=polite]")).toContainText("You found the kit.");
  await expect(page.locator("#night-stage")).not.toHaveClass(/night-stage--dark/);
});

test("the pointer moves the beam too", async ({ page }) => {
  await startNight(page, 1, 1);
  const moment = await reachLightsOut(page);
  await page.locator("[data-testid=flashlight-arena]").scrollIntoViewIfNeeded();
  const box = (await page.locator("[data-testid=flashlight-arena]").boundingBox())!;
  const kit = { x: await num(moment, "data-kit-x"), y: await num(moment, "data-kit-y") };
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.mouse.move(box.x + (kit.x / 100) * box.width, box.y + (kit.y / 60) * box.height, { steps: 4 });
  await expect(page.locator('.card[data-event="lights-out"]')).toBeVisible();
});

test("the skip control works by keyboard and Next ends the moment too", async ({ page }) => {
  await startNight(page, 1, 1);
  await reachLightsOut(page);
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-testid=flashlight-skip]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator('.card[data-event="lights-out"]')).toBeVisible();
  await expect(page.locator("[role=status][aria-live=polite]")).toContainText("Search skipped.");

  await startNight(page, 1, 1);
  await reachLightsOut(page);
  await page.click("#next-hour");
  await expect(page.locator('.card[data-event="lights-out"]')).toBeVisible();
});

test("after 8 seconds the moment ends on its own", async ({ page }) => {
  await startNight(page, 1, 1);
  await reachLightsOut(page);
  await expect(page.locator('.card[data-event="lights-out"]')).toBeVisible({ timeout: 12_000 });
  await expect(page.locator("[role=status][aria-live=polite]")).toContainText("Time is up.");
});

test("with the timer setting on there is no time limit and the beam stays playable", async ({ page }) => {
  await startNight(page, 1, 1);
  await page.click("#stage-settings-open");
  await page.check("#stage-settings-timer");
  await page.click("#stage-settings-close");
  const moment = await reachLightsOut(page);
  await expect(page.locator("[data-testid=flashlight-status]")).toContainText("No time limit");
  await page.waitForTimeout(8500);
  await expect(moment).toHaveAttribute("data-moment", "flashlight");
  await findByKeys(page, moment);
  await expect(page.locator('.card[data-event="lights-out"]')).toBeVisible();
});

test("with too few flashlights the scene stays nearly black, with no beam and no interlude", async ({ page }) => {
  await startNight(page, 2, 1);
  const card = await reachLightsOut(page);
  await expect(card).toHaveAttribute("data-event", "lights-out");
  await expect(page.locator("[data-moment=flashlight]")).toHaveCount(0);
  await expect(page.locator("[data-testid=flashlight-arena]")).toHaveCount(0);
  await expect(page.locator("#night-stage")).toHaveClass(/night-stage--dark/);
  await expect(card.locator("h3")).toBeFocused();
  await expect(page.locator("[data-testid=card-mount] .card")).toBeVisible();
  await page.screenshot({ path: `.playwright-mcp/flashlight-nearly-black-1280.png` });
  await page.click("#next-hour");
  await expect(page.locator("#night-stage")).not.toHaveClass(/night-stage--dark/);
});

test("under reduced motion the kit is lit and named in text, with no beam, no timer and Next to continue", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startNight(page, 1, 1);
  const moment = await reachLightsOut(page);
  await expect(moment).toHaveAttribute("data-state", "static");
  await expect(moment.locator("[data-testid=flashlight-kit-name]")).toContainText("The kit is lit: it is");
  await expect(moment.locator(".fl-rim")).toHaveCount(0);
  await expect(moment.locator("[data-testid=flashlight-status]")).toBeHidden();
  await expect(moment.locator("[data-testid=flashlight-skip]")).toHaveCount(0);
  await expect(moment.locator("h3")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  expect(await moment.getAttribute("data-beam-x")).toBeNull();
  await page.waitForTimeout(500);
  await expect(moment).toHaveAttribute("data-moment", "flashlight");
  await page.click("#next-hour");
  await expect(page.locator('.card[data-event="lights-out"]')).toBeVisible();
});

test("the Lights out result is the same whether the moment is found, skipped or not played", async ({ page }) => {
  const read = async (): Promise<string> => {
    const card = page.locator('.card[data-event="lights-out"]');
    await expect(card).toBeVisible();
    const numbers = (await card.locator(".card__numbers").innerText()).replace(/\s+/g, " ");
    const outcome = await card.getAttribute("data-outcome");
    const node = await page.locator('[data-testid=timeline] li[data-event="lights-out"]').getAttribute("data-outcome");
    return `${outcome}|${node}|${numbers}`;
  };
  await startNight(page, 1, 1);
  await findByKeys(page, await reachLightsOut(page));
  const found = await read();
  await startNight(page, 1, 1);
  await reachLightsOut(page);
  await page.click("[data-testid=flashlight-skip]");
  const skipped = await read();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startNight(page, 1, 1);
  await reachLightsOut(page);
  await page.click("#next-hour");
  const still = await read();
  expect(skipped).toBe(found);
  expect(still).toBe(found);
});

test("the dark states fit a 390 px screen", async ({ page }) => {
  await startNight(page, 1, 1, { width: 390, height: 800 });
  await reachLightsOut(page);
  await page.screenshot({ path: `.playwright-mcp/flashlight-dark-390.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const next = (await page.locator("#next-hour").boundingBox())!;
  expect(next.y + next.height).toBeLessThanOrEqual(800);
  await findByKeys(page, page.locator(".card"));
  await page.screenshot({ path: `.playwright-mcp/flashlight-found-390.png` });
  await startNight(page, 2, 1, { width: 390, height: 800 });
  await reachLightsOut(page);
  await page.screenshot({ path: `.playwright-mcp/flashlight-nearly-black-390.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
