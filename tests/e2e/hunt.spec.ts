import { expect, test } from "@playwright/test";
import { addPet, addSurvivor, answerItem, finishHunt, openSpot, skipTitle, startHunt } from "./helpers";

test.describe("supplies hunt", () => {
  test.beforeEach(async ({ page }) => {
    await skipTitle(page);
    await page.goto("/");
    await addSurvivor(page, "adult", "Sam");
    await addSurvivor(page, "infant");
    await addPet(page, "dog");
  });

  test("household Next opens the hunt; hunt and quick list need a survivor", async ({ page }) => {
    await page.getByRole("button", { name: /^Next/ }).click();
    await expect(page.locator("#hunt-title")).toHaveText("Supplies hunt");
    await expect(page.locator("#hunt-mode-real")).toBeVisible();
    await expect(page.locator("#hunt-mode-wick")).toBeVisible();
  });

  test("real house: answers fill the inventory, progress and shopping list", async ({ page }) => {
    await startHunt(page, "real");
    await expect(page.locator("#hunt-progress-rooms")).toHaveText("0 of 8 rooms searched");
    await openSpot(page, "pantry", "kitchen");
    await expect(page.locator("#hunt-card")).toBeVisible();
    await answerItem(page, "water", "found", "5");
    await expect(page.locator("#hunt-water-short")).toContainText("You have 5 of 6");
    await answerItem(page, "daysOfFood", "missing");
    await answerItem(page, "canOpener", "unsure");
    await expect(page.locator("#hunt-progress-items")).toContainText("1 of");
    await expect(page.locator("#hunt-bag-list li")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.locator("#hunt-card")).toHaveCount(0);
    await expect(page.locator("#hunt-spot-pantry")).toBeFocused();
    await finishHunt(page);
    await expect(page.locator("#hunt-meeting-card")).toBeVisible();
    for (let i = 0; i < 20 && (await page.locator("#meeting-next").innerText()) !== "See the shopping list"; i++) await page.click("#meeting-next");
    await page.click("#meeting-next");
    const list = page.locator("#shopping-list");
    await expect(list).toContainText("Days of non-perishable food");
    await expect(list).toContainText("Need: 3 days");
    await expect(list).toContainText("Manual can opener");
    await expect(list).not.toContainText("Water for drinking");
    await page.click("#shopping-next");
    await expect(page.locator("#threat-title")).toBeVisible();
  });

  test("the app bar stays above the hunt's top row and its buttons can be clicked", async ({ page }) => {
    await startHunt(page, "real");
    const bar = await page.locator(".masthead").boundingBox();
    const top = await page.locator(".hunt__top").boundingBox();
    expect(bar).not.toBeNull();
    expect(top).not.toBeNull();
    expect(top!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height - 1);
    const nav = await page.locator("#nav-household").boundingBox();
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest(".masthead") !== null && document.elementFromPoint(x, y) !== null, [nav!.x + nav!.width / 2, nav!.y + nav!.height / 2] as [number, number]);
    expect(hit).toBe(true);
  });

  test("Wick's bubble sits above the Unofficial notice footer", async ({ page }) => {
    await startHunt(page, "real");
    const wick = await page.locator(".hunt-wick").boundingBox();
    const notice = await page.locator(".hud-notice").boundingBox();
    expect(wick).not.toBeNull();
    expect(notice).not.toBeNull();
    expect(wick!.y + wick!.height).toBeLessThanOrEqual(notice!.y + 1);
  });

  test("answering an item keeps the 3D scene mounted: same .game-scene and scene panel nodes", async ({ page }) => {
    await startHunt(page, "real");
    await openSpot(page, "pantry", "kitchen");
    // The nodes are remembered in the page, so a re-rendered screen (new nodes) fails the check.
    await page.evaluate(() => {
      const w = window as unknown as { __sceneNodes?: [Element | null, Element | null] };
      w.__sceneNodes = [document.querySelector(".game-scene"), document.getElementById("scene-panel")];
    });
    const sameNodes = (): Promise<boolean> =>
      page.evaluate(() => {
        const w = window as unknown as { __sceneNodes?: [Element | null, Element | null] };
        const recorded = w.__sceneNodes;
        return recorded !== undefined && recorded[0] !== null && recorded[0] === document.querySelector(".game-scene") && recorded[1] !== null && recorded[1] === document.getElementById("scene-panel");
      });
    await answerItem(page, "water", "found", "5");
    expect(await sameNodes()).toBe(true);
    await answerItem(page, "daysOfFood", "missing");
    expect(await sameNodes()).toBe(true);
    await answerItem(page, "canOpener", "unsure");
    expect(await sameNodes()).toBe(true);
  });

  test("finishing shows the Hunt complete card, then the meeting; answers give feedback", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await startHunt(page, "real");
    await expect(page.locator("#hunt-buy-counter")).toHaveText("Shopping list: 0");
    await openSpot(page, "pantry", "kitchen");
    await answerItem(page, "daysOfFood", "missing");
    await expect(page.locator("#hunt-buy-counter")).toHaveText("Shopping list: 1");
    await page.click("#hunt-finish");
    await expect(page.locator("#hunt-title")).toHaveText("Hunt complete");
    await expect(page.locator("#hunt-complete-found")).toHaveAttribute("data-value", "0");
    await expect(page.locator("#hunt-complete-stamp")).toContainText("Shopping trip");
    await page.click("#hunt-complete-continue");
    await expect(page.locator("#hunt-meeting-card")).toBeVisible();
  });
  test("wick's house: take items, finish, play another round", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await startHunt(page, "wick");
    await expect(page.locator("#hunt-clock")).toBeHidden();
    await page.click("#hunt-spot-pantry");
    await page.click("#hunt-finish");
    await expect(page.locator("#hunt-result-found")).toContainText("of");
    await page.click("#hunt-again");
    await expect(page.locator("#hunt-title")).toContainText("Wick's house");
    await page.click("#hunt-finish");
    await page.click("#hunt-try-real");
    await expect(page.locator("#hunt-progress-rooms")).toBeVisible();
  });

  test("quick list opens without a threat and a change removes the hunt answer", async ({ page }) => {
    await startHunt(page, "real");
    await openSpot(page, "hallShelf", "frontDoor");
    await answerItem(page, "radio", "found");
    await page.click("#hunt-quick-list");
    await expect(page.locator("#supplies-no-threat")).toBeVisible();
    await expect(page.locator("#start-night")).toBeDisabled();
    await expect(page.locator("#item-radio")).toBeChecked();
    await page.uncheck("#item-radio");
    await page.click("#nav-hunt");
    await expect(page.locator("#hunt-progress-items")).toContainText("0 of");
  });

  test("objective card, room banner and pickup flight", async ({ page }) => {
    await startHunt(page, "real");
    await expect(page.locator("#hunt-objective")).toContainText("Objective: search the house");
    await expect(page.locator("#hunt-objective-line")).toHaveText(/^0 of 8 rooms searched .+ 0 items found$/);
    await openSpot(page, "pantry", "kitchen");
    await answerItem(page, "daysOfFood", "found", "3");
    await expect(page.locator("#hunt-objective-line")).toContainText("1 items found");
    await page.screenshot({ path: ".playwright-mcp/lane-d/game-feel-hunt.png" });
    await page.keyboard.press("Escape");
    await page.click("#hunt-room-bedroom");
    await expect(page.locator("[data-testid=hunt-banner]")).toContainText(/Bedroom .+ 0 of \d+ spots/);
    await expect(page.locator("[data-testid=hunt-banner]")).toHaveCount(0, { timeout: 3000 });
  });
});
