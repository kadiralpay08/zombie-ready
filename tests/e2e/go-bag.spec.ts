import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { nextUntilEvent, prepareEverythingAndRestart, startNight } from "./decision-helpers.ts";

// Go_Bag_Game and Go_Bag_Report (game-feel tasks 12.3 and 12.4; Requirements 10.1 to 10.15).
// Each test prepares a household and plays to hour 36, which runs near the 30 s default under load.
test.describe.configure({ timeout: 90_000 });

/** A fully prepared night, advanced to the "Evacuation order" card. */
async function reachEvacuation(page: Page, size = { width: 1280, height: 800 }): Promise<Locator> {
  await startNight(page, { adults: 2, threat: "hurricane", size });
  await prepareEverythingAndRestart(page);
  return nextUntilEvent(page, "evacuation-order");
}

const game = (page: Page): Locator => page.locator('.card[data-moment="gobag"]');
const report = (page: Page): Locator => page.locator('.card[data-moment="gobag-report"]');

/** Inventory and plan as saved in the browser, so a test can tell that nothing changed. */
async function savedSupplies(page: Page): Promise<string> {
  return page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("zombie-ready:state") ?? "{}") as { inventory?: unknown; plan?: unknown };
    return JSON.stringify({ inventory: state.inventory, plan: state.plan });
  });
}

/** The card after "Evacuation order" is on screen: neither the game, the report nor the evacuation card. */
async function expectMovedOn(page: Page): Promise<void> {
  await expect(page.locator(".card:not([data-moment])")).toBeVisible();
  await expect(page.locator(".card")).not.toHaveAttribute("data-event", "evacuation-order");
}

/** Focus a control and press Enter, as a keyboard user does. */
async function press(locator: Locator): Promise<void> {
  await locator.focus();
  await locator.page().keyboard.press("Enter");
}

test("advancing from Evacuation order starts the game; it is played by keyboard and ends in a report", async ({ page }) => {
  const evac = await reachEvacuation(page);
  const cardText = await evac.innerText();
  const before = await savedSupplies(page);
  await page.click("#next-hour");

  const card = game(page);
  await expect(card).toBeVisible();
  await expect(card.locator("h3")).toBeFocused();
  await expect(page.locator("[role=status][aria-live=polite]")).toContainText("The evacuation order came");
  await expect(page.locator("#night-stage")).toHaveAttribute("data-room", "frontDoor");
  const items = card.locator("[data-testid=gobag-item]");
  await expect(items).toHaveCount(12);
  await expect(card.locator('[data-kind="item"]')).toHaveCount(8);
  await expect(card.locator('[data-kind="decoy"]')).toHaveCount(4);
  await expect(card.locator("[data-testid=gobag-countdown]")).toBeVisible();
  await expect(card.locator("[data-testid=gobag-countdown-text]")).toContainText("s left");
  await page.screenshot({ path: ".playwright-mcp/gobag-game-1280.png" });

  // Tab order: every item is a button with a name; Enter packs it.
  await page.keyboard.press("Tab");
  await expect(items.first()).toBeFocused();
  for (let i = 0; i < 12; i++) expect(((await items.nth(i).innerText()) ?? "").trim().length).toBeGreaterThan(0);
  const kit = card.locator('[data-kind="item"]');
  await press(kit.nth(0));
  await expect(kit.nth(0)).toContainText("Packed");
  await expect(kit.nth(0)).toHaveAttribute("aria-pressed", "true");
  await press(kit.nth(1));
  await expect(card.locator("[data-testid=gobag-count]")).toHaveText("Packed 2 of 8");
  const decoy = card.locator('[data-kind="decoy"]').first();
  await press(decoy);
  await expect(decoy).toContainText("Silly");
  await expect(card.locator("[data-testid=gobag-reaction]")).toContainText("does not belong");
  await page.screenshot({ path: ".playwright-mcp/gobag-game-packed-1280.png" });

  await press(card.locator("[data-testid=gobag-done]"));
  const result = report(page);
  await expect(result).toBeVisible();
  await expect(result.locator("h3")).toBeFocused();
  await expect(page.locator("[role=status][aria-live=polite]")).toContainText("Packed 2 of 8, missed 6");
  await expect(result.locator("[data-testid=gobag-summary]")).toHaveText("Packed 2 of 8. Missed 6.");
  await expect(result.locator("[data-testid=gobag-decoys]")).toHaveText("Silly grabs: 1");
  await expect(result.locator('[data-status="packed"]')).toHaveCount(2);
  await expect(result.locator('[data-status="missed"]')).toHaveCount(6);
  await expect(result).toContainText("Do you actually have these at home?");
  await expect(result.locator("[data-testid=gobag-row] .icon")).toHaveCount(8);
  await page.screenshot({ path: ".playwright-mcp/gobag-report-1280.png" });

  // The game changed nothing real: same supplies, and Next goes on to the card after the evacuation order.
  expect(await savedSupplies(page)).toBe(before);
  await page.click("#next-hour");
  await expectMovedOn(page);
  expect(await savedSupplies(page)).toBe(before);
  expect(cardText).toContain("Evacuation");
});

test("packing every kit item and no decoy ends the game at once with a full report", async ({ page }) => {
  await reachEvacuation(page);
  await page.click("#next-hour");
  const kit = game(page).locator('[data-kind="item"]');
  for (let i = 0; i < 8; i++) await press(kit.nth(i));
  await expect(report(page)).toBeVisible();
  await expect(report(page).locator("[data-testid=gobag-summary]")).toHaveText("Packed 8 of 8. Missed 0.");
  await expect(report(page).locator("[data-testid=gobag-decoys]")).toHaveText("Silly grabs: 0");
});

test("a report link opens Supplies with focus on that item and the night resumes at the same card", async ({ page }) => {
  await reachEvacuation(page);
  await page.click("#next-hour");
  await press(page.locator("[data-testid=gobag-skip]"));
  const links = report(page).locator("[data-testid=gobag-link]");
  expect(await links.count()).toBeGreaterThan(0);
  const hourBefore = await page.locator("[data-testid=timeline-hour]").innerText();

  // Prefer a tick box, so the player can tick it there.
  const box = report(page).locator('[data-testid=gobag-link]:not([data-item-id=water]):not([data-item-id=daysOfFood]):not([data-item-id=flashlights]):not([data-item-id=blankets])').first();
  const itemId = (await box.getAttribute("data-item-id")) as string;
  await press(box);
  await expect(page.locator(`#item-${itemId}`)).toBeFocused();
  await expect(page.locator("#supplies-title")).toBeVisible();
  const back = page.locator("#back-to-night");
  await expect(back).toBeVisible();
  await page.locator(`#item-${itemId}`).uncheck();
  await page.locator(`#item-${itemId}`).check();
  await page.screenshot({ path: ".playwright-mcp/gobag-supplies-1280.png" });

  await press(back);
  await expect(report(page)).toBeVisible();
  await expect(page.locator("[data-testid=timeline-hour]")).toHaveText(hourBefore);
  await page.click("#next-hour");
  await expectMovedOn(page);
});

test("Next skips the game at once and the night goes on after the report", async ({ page }) => {
  await reachEvacuation(page);
  await page.click("#next-hour");
  await expect(game(page)).toBeVisible();
  await page.click("#next-hour");
  await expect(report(page)).toBeVisible();
  await expect(report(page).locator("[data-testid=gobag-summary]")).toHaveText("Packed 0 of 8. Missed 8.");
  await page.click("#next-hour");
  await expectMovedOn(page);
});

test("with the timer setting on there is no countdown and the game waits for Done", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await prepareEverythingAndRestart(page);
  await page.click("#stage-settings-open");
  await page.check("#stage-settings-timer");
  await page.click("#stage-settings-close");
  await nextUntilEvent(page, "evacuation-order");
  await page.click("#next-hour");
  const card = game(page);
  await expect(card.locator("[data-testid=gobag-countdown]")).toBeHidden();
  await expect(card.locator("[data-testid=gobag-no-countdown]")).toContainText("No time limit");
  await page.waitForTimeout(1500);
  await expect(card).toBeVisible();
  await press(card.locator("[data-testid=gobag-done]"));
  await expect(report(page)).toBeVisible();
});

test("under reduced motion the game is still, untimed and playable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await reachEvacuation(page);
  await page.click("#next-hour");
  const card = game(page);
  await expect(card.locator("[data-testid=gobag-countdown]")).toBeHidden();
  const first = card.locator('[data-kind="decoy"]').first();
  await press(first);
  expect(await first.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  await page.screenshot({ path: ".playwright-mcp/gobag-still-1280.png" });
  await press(card.locator("[data-testid=gobag-done]"));
  await expect(report(page).locator("[data-testid=gobag-decoys]")).toHaveText("Silly grabs: 1");
});

test("the countdown ends the game after 20 seconds", async ({ page }) => {
  test.setTimeout(60_000);
  await reachEvacuation(page);
  await page.click("#next-hour");
  await expect(game(page).locator("[data-testid=gobag-countdown-text]")).toContainText("s left");
  await expect(report(page)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("[role=status][aria-live=polite]")).toContainText("missed 8");
});

test("the game and the report fit a 390 px screen", async ({ page }) => {
  await reachEvacuation(page, { width: 390, height: 800 });
  await page.click("#next-hour");
  await page.screenshot({ path: ".playwright-mcp/gobag-game-390.png" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const next = (await page.locator("#next-hour").boundingBox())!;
  expect(next.y + next.height).toBeLessThanOrEqual(800);
  await press(game(page).locator("[data-testid=gobag-done]"));
  await expect(report(page)).toBeVisible();
  await page.screenshot({ path: ".playwright-mcp/gobag-report-390.png" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
