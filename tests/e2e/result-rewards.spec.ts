import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answer, startNight } from "./decision-helpers.ts";

// Stars and the Badge_Shelf on the Result screen (game-feel task 14.7; Requirements 11.4, 11.7, 12.7, 12.8, 22.13).
//
// Fixtures: two adults, hurricane, nothing prepared at first (zombified at hour 14, 0 stars). Then every fix
// is applied except some, and a fresh night is played with no answers:
//   all fixes                      -> meter 100 -> 3 stars
//   all but "signal-the-rescuers"  -> 95        -> 2 stars  (5 damage)
//   all but scattered, phone, cut  -> 65        -> 1 star   (15 + 10 + 10 damage)
// Found by running the engine on this household, then confirmed by these tests.

/** From the Night screen: skip, apply every fix except the given events, then start a fresh night. */
async function prepareExcept(page: Page, except: readonly string[]): Promise<void> {
  await page.click("#skip-night");
  const events = await page.locator("#autopsy li[data-event]").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-event") ?? ""));
  for (const event of events.filter((id) => !except.includes(id))) {
    const box = page.locator(`#autopsy li[data-event="${event}"] input[type=checkbox]`);
    await box.check();
    await expect(page.locator(`#autopsy li[data-event="${event}"]`)).toHaveAttribute("data-done", "true");
  }
  await page.click("#nav-supplies");
  await page.click("#start-night");
}

// Every test plays or skips at least one night, and some prepare a household first. Under parallel load
// they ran near the 30 s default and failed in context teardown (showtime 1.14), so they get the 90 s
// budget of flows.spec.ts and go-bag.spec.ts. test.slow() on the longest test triples it.
test.describe.configure({ timeout: 90_000 });

/** Wait until every finite animation (stamps, star pops, fades) has finished. Looping idle bobs are ignored. */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== "running"));
}

const shelfState = (page: Page, badge: string) => page.locator(`[data-testid=badge-shelf] li[data-badge="${badge}"]`);

const CASES = [
  { stars: 3, except: [] as string[] },
  { stars: 2, except: ["signal-the-rescuers"] },
  { stars: 1, except: ["scattered", "phone-at-4", "a-cut-while-barricading"] },
];

for (const { stars, except } of CASES) {
  test(`dawn with ${stars} of 3 stars shows the stars as text and as icons`, async ({ page }) => {
    await startNight(page, { adults: 2, threat: "hurricane" });
    await prepareExcept(page, except);
    await page.click("#skip-night");
    await expect(page.locator("#result-headline")).toHaveText("You saw dawn on day 3");
    await expect(page.getByTestId("star-text")).toHaveText(`${stars} of 3 stars`);
    await expect(page.getByTestId("stars")).toHaveAttribute("data-stars", String(stars));
    await expect(page.locator("[data-testid=stars] .star-icon--filled")).toHaveCount(stars);
    await expect(page.locator("[data-testid=stars] .star-icon--empty")).toHaveCount(3 - stars);
    await expect(page.getByTestId("star-encourage")).toBeHidden();
    await expect(page.getByTestId("quick-thinking-gain")).toHaveText(/Quick thinking gain: \+0 hours/);
  });
}

test("a zombified night shows 0 of 3 stars with encouraging text", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await page.click("#skip-night");
  await expect(page.getByTestId("star-text")).toHaveText("0 of 3 stars");
  await expect(page.locator("[data-testid=stars] .star-icon--filled")).toHaveCount(0);
  await expect(page.getByTestId("star-encourage")).toBeVisible();
  await expect(page.getByTestId("star-encourage")).toContainText("Zero stars this time");
  await expect(page.getByTestId("quick-thinking-gain")).toBeVisible();
  // No Dawn, so no First Dawn badge.
  await expect(shelfState(page, "firstDawn")).toHaveAttribute("data-state", "locked");
  await expect(page.getByTestId("new-badge-notice")).toBeHidden();
});

test("the Badge_Shelf lists five Badges with text, announces new ones, and keeps them after a reload", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  // The Final_Run counts fixes, so checking every fix on this Result screen turns it into a dawn with 3 stars.
  await page.click("#skip-night");
  for (const event of await page.locator("#autopsy li[data-event]").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-event") ?? ""))) {
    await page.locator(`#autopsy li[data-event="${event}"] input[type=checkbox]`).check();
  }

  const shelf = page.getByTestId("badge-shelf");
  await expect(shelf.locator("li")).toHaveCount(5);
  for (const id of ["firstDawn", "threeStars", "quickThinker", "fullGoBag", "beamFinder"]) {
    const item = shelfState(page, id);
    await expect(item.locator(".badge__name")).not.toBeEmpty();
    await expect(item.locator(".badge__description")).not.toBeEmpty();
    await expect(item.locator("svg[aria-hidden=true]")).toHaveCount(1);
  }
  await expect(shelfState(page, "firstDawn").locator(".badge__status")).toHaveText("Earned");
  await expect(shelfState(page, "threeStars").locator(".badge__status")).toHaveText("Earned");
  // Skipped questions and no mini-games: these stay locked.
  for (const id of ["quickThinker", "fullGoBag", "beamFinder"]) {
    await expect(shelfState(page, id).locator(".badge__status")).toHaveText("Locked");
  }

  // The notice names the new Badges and is announced in the polite live region.
  await expect(page.getByTestId("new-badge-notice")).toHaveText("New badge: First Dawn, Three Stars");
  await expect(page.locator('[role=status][aria-live=polite]').filter({ hasText: /You earned a new badge: .*Three Stars\./ })).toHaveCount(1);

  // Saved: only the Badge ids, in the persisted state.
  await expect.poll(() => page.evaluate(() => Object.values(localStorage).join(""))).toContain('"firstDawn"');

  // After a reload the Badges are still earned, and are no longer "new".
  await page.reload();
  await expect(page.getByTestId("badge-shelf")).toHaveCount(0);
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await page.click("#skip-night");
  await expect(shelfState(page, "firstDawn").locator(".badge__status")).toHaveText("Earned");
  await expect(shelfState(page, "threeStars").locator(".badge__status")).toHaveText("Earned");
  await expect(page.getByTestId("new-badge-notice")).toBeHidden();
});

test("answering every question right earns Quick Thinker", async ({ page }) => {
  test.slow();
  await startNight(page, { adults: 2, threat: "hurricane" });
  await prepareExcept(page, []);
  const card = page.locator(".card");
  for (let guard = 0; guard < 80 && (await page.locator("#see-result").count()) === 0; guard++) {
    if ((await card.getAttribute("data-decision")) !== null && (await card.getAttribute("data-state")) === "pending") {
      await answer(page, "correct", "click");
    }
    if ((await page.locator("#next-hour").isVisible()) === false) break;
    await page.click("#next-hour");
  }
  await page.click("#see-result");
  await expect(shelfState(page, "quickThinker").locator(".badge__status")).toHaveText("Earned");
  await expect(page.getByTestId("new-badge-notice")).toContainText("Quick Thinker");
});

test("fixing the night on the Result screen announces the changed rating", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await page.click("#skip-night");
  await expect(page.getByTestId("star-text")).toHaveText("0 of 3 stars");
  for (const event of await page.locator("#autopsy li[data-event]").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-event") ?? ""))) {
    await page.locator(`#autopsy li[data-event="${event}"] input[type=checkbox]`).check();
  }
  await expect(page.getByTestId("star-text")).toHaveText("3 of 3 stars");
  await expect(page.locator('[role=status][aria-live=polite]').filter({ hasText: "Your rating changed to 3 of 3 stars." })).toHaveCount(1);
});

// Review_Pass (art direction): the Result screen at dawn with 3 stars and Badges, and zombified with 0 stars,
// at both widths. Screenshots go to .playwright-mcp/, which is not committed.
for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 760 }]) {
  test(`review pass: result with 3 stars and badges at ${size.width} px`, async ({ page }) => {
    await startNight(page, { adults: 2, threat: "hurricane", size });
    await prepareExcept(page, []);
    await page.click("#skip-night");
    await expect(page.getByTestId("star-text")).toHaveText("3 of 3 stars");
    await settled(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `.playwright-mcp/review-14-5-dawn-3-stars-${size.width}.png`, fullPage: true });
  });

  test(`review pass: result zombified with 0 stars at ${size.width} px`, async ({ page }) => {
    await startNight(page, { adults: 2, threat: "hurricane", size });
    await page.click("#skip-night");
    await expect(page.getByTestId("star-encourage")).toBeVisible();
    await settled(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `.playwright-mcp/review-14-5-zombified-0-stars-${size.width}.png`, fullPage: true });
  });
}
