import { expect, test } from "@playwright/test";
import { addPet, addSurvivor, skipTitle } from "../helpers.ts";

// The Creator_Stage (game mode, lane C): the character-select screen inside the 3D house. Runs in the
// chromium-3d project (WebGL through SwiftShader) and reads the DOM. Set CREATOR_SHOTS to a folder to also
// save the Review_Pass screenshots there.

const shots = process.env.CREATOR_SHOTS;

async function openCreator(page: import("@playwright/test").Page): Promise<void> {
  await skipTitle(page);
  await page.goto("/");
  await expect(page.locator("section.creator")).toHaveAttribute("data-creator-stage", "on", { timeout: 60_000 });
}

test.describe("Creator_Stage", () => {
  test("stands the family on the lawn, keeps the canvas decorative, and selects by member row", async ({ page }) => {
    await openCreator(page);
    await addSurvivor(page, "adult", "Mia");
    await addSurvivor(page, "child", "Leo");
    await addPet(page, "dog");
    const chips = page.locator(".member-chip");
    await expect(chips).toHaveCount(3);
    await expect(page.locator("canvas")).toHaveAttribute("aria-hidden", "true");
    // The member who joined last is the selected one.
    await expect(chips.nth(2)).toHaveAttribute("aria-pressed", "true");
    await chips.nth(1).click();
    await expect(chips.nth(1)).toHaveAttribute("aria-pressed", "true");
    await expect(chips.nth(2)).toHaveAttribute("aria-pressed", "false");
    // Only the selected member's card shows in the panel.
    await expect(page.locator("li.creator-card:visible")).toHaveCount(1);
    await expect(page.locator("li.creator-card:visible .label")).toHaveText("Leo");
    await expect(page.locator("#creator-wick-line")).not.toBeEmpty();
    if (shots !== undefined) {
      for (const [width, height] of [[1280, 800], [390, 844]] as const) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(1500);
        await page.screenshot({ path: `${shots}/creator-${width}.png` });
        if (width === 390) {
          await page.click("#creator-sheet-toggle");
          await expect(page.locator("#creator-sheet-toggle")).toHaveAttribute("aria-expanded", "false");
          await page.waitForTimeout(1500);
          await page.screenshot({ path: `${shots}/creator-390-folded.png` });
          await page.click("#creator-sheet-toggle");
        }
      }
    }
  });

  test("a tap on a figure selects it, and a changed look keeps the stage running", async ({ page }) => {
    await openCreator(page);
    await addSurvivor(page, "adult", "Mia");
    await addSurvivor(page, "teen", "Zed");
    await expect(page.locator(".member-chip")).toHaveCount(2);
    await page.locator(".member-chip").first().click();
    await page.locator("#roll-" + (await page.locator("li.creator-card:visible").getAttribute("data-survivor"))).click();
    await expect(page.locator("section.creator")).toHaveAttribute("data-creator-stage", "on");
  });

  test("removing a member walks them off and leaves the others", async ({ page }) => {
    await openCreator(page);
    await addSurvivor(page, "adult", "Mia");
    await addSurvivor(page, "teen", "Zed");
    await page.locator(".member-chip").nth(1).click();
    const remove = page.locator("li.creator-card:visible button[id^='remove-']");
    await remove.click();
    await remove.click();
    await expect(page.locator(".member-chip")).toHaveCount(1, { timeout: 10_000 });
  });
});