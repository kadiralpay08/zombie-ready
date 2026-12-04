import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answer, nextUntilDecision, nextUntilEvent, prepareEverythingAndRestart, startNight } from "./decision-helpers.ts";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// axe-core WCAG 2.1 A and AA scans of every Night_Stage state and the main screens
// (game-feel task 17.1; Requirements 17.7 and 22.15). Zero violations are allowed.
// Each test walks a night and runs several full-page scans; the Night_Stage ones took up to 56 s with
// 4 workers and hit 90 s under heavier parallel load (showtime 1.2), so they get the 180 s budget of
// quality-gates.spec.ts.
test.describe.configure({ timeout: 180_000 });

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** Wait until entrance fades and other animations are done, so contrast is read from the settled colors. */
async function settle(page: Page): Promise<void> {
  await expect(page.locator(".card--enter")).toHaveCount(0);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== "running"));
  await page.waitForTimeout(150);
}

async function scan(page: Page, label: string): Promise<void> {
  await settle(page);
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = violations.map((v) => `${v.id}: ${v.help} -> ${v.nodes.map((n) => `${n.target.join(" ")} [${n.failureSummary?.split("\n").slice(1).join(" ")}]`).join(" | ")}`);
  expect(summary, label).toEqual([]);
}

test("main screens: household, threat, supplies", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await scan(page, "household empty");
  await addSurvivor(page, "adult", "Ana");
  await scan(page, "household");
  await chooseThreat(page, "hurricane");
  await scan(page, "threat");
  await page.click("#nav-supplies");
  await scan(page, "supplies");
});

test("Night_Stage: event card, decision card before and after an answer, and the manual", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await scan(page, "night start");
  await page.click("#next-hour");
  await expect(page.locator(".card")).toHaveAttribute("data-event", /.+/);
  await scan(page, "event card");
  await nextUntilDecision(page, 4);
  await scan(page, "decision card pending");
  await answer(page, "wrong", "click");
  await scan(page, "decision card after a wrong answer");

  await page.click("#skip-night");
  await scan(page, "result zombified");
  await page.click("#nav-manual");
  await scan(page, "manual");
});

test("Night_Stage: Flashlight_Moment dark with beam, and nearly black without flashlights", async ({ page }) => {
  const start = async (adults: number, flashlights: number): Promise<void> => {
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
  };
  const reach = async (): Promise<void> => {
    const card = page.locator(".card");
    for (let i = 0; i < 12; i++) {
      if ((await card.getAttribute("data-moment")) === "flashlight" || (await card.getAttribute("data-event")) === "lights-out") return;
      await page.click("#next-hour");
    }
    throw new Error("Never reached Lights out");
  };
  await start(1, 1);
  await reach();
  await expect(page.locator('.card[data-moment="flashlight"]')).toBeVisible();
  await expect(page.locator("#night-stage")).toHaveClass(/night-stage--dark/);
  await scan(page, "flashlight moment");

  await start(2, 1);
  await reach();
  await expect(page.locator('.card[data-event="lights-out"]')).toBeVisible();
  await expect(page.locator("#night-stage")).toHaveClass(/night-stage--dark/);
  await scan(page, "nearly black, no flashlight");
});

test("Night_Stage: Go_Bag_Game and its report", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await prepareEverythingAndRestart(page);
  await nextUntilEvent(page, "evacuation-order");
  await page.click("#next-hour");
  await expect(page.locator('.card[data-moment="gobag"]')).toBeVisible();
  await scan(page, "go-bag game");
  await page.locator('.card[data-moment="gobag"] [data-kind="item"]').first().click();
  await page.locator('.card[data-moment="gobag"] [data-kind="decoy"]').first().click();
  await scan(page, "go-bag game after packing");
  await page.click("[data-testid=gobag-done]");
  await expect(page.locator('.card[data-moment="gobag-report"]')).toBeVisible();
  await scan(page, "go-bag report");
});

test("Result screen: dawn with stars and badges, share image preview", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await prepareEverythingAndRestart(page);
  await page.click("#skip-night");
  await expect(page.getByTestId("star-text")).toHaveText("3 of 3 stars");
  await scan(page, "result dawn");
  await page.getByTestId("share-make").click();
  await expect(page.getByTestId("share-preview")).toBeVisible();
  await scan(page, "result with share preview");
});

test("settings panel open on the main screen and on the Night_Stage", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.click("#settings-open");
  await expect(page.getByRole("group", { name: "Settings" })).toBeVisible();
  await scan(page, "settings panel on page");
  await page.keyboard.press("Escape");

  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await page.click("#next-hour");
  await page.click("#stage-settings-open");
  await expect(page.locator("#stage-settings-panel")).toBeVisible();
  await scan(page, "settings panel on stage");
});
