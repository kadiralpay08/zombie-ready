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

  test("rolling the dice changes the look and keeps the stage running", async ({ page }) => {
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

  test("a new member pops in with a dust puff and a removed one poofs away", async ({ page }) => {
    await openCreator(page);
    await page.evaluate(() => {
      const w = window as unknown as { __dust: number };
      w.__dust = 0;
      new MutationObserver((list) => {
        for (const m of list) m.addedNodes.forEach((n) => { if (n instanceof HTMLElement && n.classList.contains("creator__dust")) w.__dust += 1; });
      }).observe(document.body, { childList: true, subtree: true });
    });
    const dust = (): Promise<number> => page.evaluate(() => (window as unknown as { __dust: number }).__dust);
    await addSurvivor(page, "adult", "Mia");
    await addSurvivor(page, "teen", "Zed");
    await expect.poll(dust, { timeout: 8_000 }).toBeGreaterThan(0);
    const before = await dust();
    await page.locator(".member-chip").nth(1).click();
    const remove = page.locator("li.creator-card:visible button[id^='remove-']");
    await remove.click();
    await remove.click();
    await expect.poll(dust, { timeout: 5_000 }).toBeGreaterThan(before);
    await expect(page.locator(".member-chip")).toHaveCount(1, { timeout: 10_000 });
  });

  test("a tap on a figure in the 3D scene selects that member", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openCreator(page);
    await addSurvivor(page, "adult", "Mia");
    await addSurvivor(page, "child", "Leo");
    await addPet(page, "dog");
    const chips = page.locator(".member-chip");
    await chips.nth(1).click();
    await expect(chips.nth(1)).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(2000);
    // The stage publishes where each figure is on screen. Tap Mia (the first member) once the camera has settled.
    const miaId = await page.locator(".member-chip").first().getAttribute("data-member");
    const spot = async (): Promise<{ x: number; y: number }> => {
      const all = (await page.locator("canvas").getAttribute("data-creator-figures")) ?? "";
      const mine = all.split(";").find((entry) => entry.startsWith(`${miaId}:`)) ?? "";
      const [x, y] = mine.slice(mine.indexOf(":") + 1).split(",").map(Number);
      return { x: x ?? 0, y: y ?? 0 };
    };
    await expect(async () => {
      const a = await spot();
      await page.waitForTimeout(400);
      const b = await spot();
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1);
    }).toPass({ timeout: 15_000 });
    const at = await spot();
    await page.mouse.click(at.x, at.y);
    await expect(chips.nth(0)).toHaveAttribute("aria-pressed", "true");    await expect(page.locator("li.creator-card:visible .label")).toHaveText("Mia");
  });
  test("leaving for the hunt gives the camera back to the house", async ({ page }) => {
    await openCreator(page);
    await addSurvivor(page, "adult", "Mia");
    await expect(page.locator("canvas")).toHaveAttribute("data-creator-figures", /.+/);
    await page.locator(".creator__next").click();
    await expect(page.locator("#hunt-title")).toBeVisible();
    await expect(page.locator("canvas")).not.toHaveAttribute("data-creator-figures", /.*/);
    await expect(page.locator("canvas")).toHaveCount(1);
  });
  test("under reduced motion the stage still runs, cuts instead of walking, and removes at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openCreator(page);
    await addSurvivor(page, "adult", "Mia");
    await addSurvivor(page, "teen", "Zed");
    await expect(page.locator(".member-chip")).toHaveCount(2);
    await page.locator(".member-chip").first().click();
    await expect(page.locator(".member-chip").first()).toHaveAttribute("aria-pressed", "true");
    const remove = page.locator("li.creator-card:visible button[id^='remove-']");
    await remove.click();
    await remove.click();
    await expect(page.locator(".member-chip")).toHaveCount(1);
  });
  test("stays inside the draw call and triangle budgets with four and with eight members", async ({ page }) => {
    await openCreator(page);
    const mirror = page.locator("#scene-mirror");
    const within = async (): Promise<void> => {
      await page.waitForTimeout(2500);
      expect(Number(await mirror.getAttribute("data-draw-calls"))).toBeLessThanOrEqual(150);
      expect(Number(await mirror.getAttribute("data-triangles"))).toBeLessThanOrEqual(150_000);
    };
    for (let i = 0; i < 4; i++) await addSurvivor(page, "adult");
    await within();
    for (let i = 0; i < 2; i++) await addSurvivor(page, "child");
    await addPet(page, "dog");
    await addPet(page, "cat");
    await expect(page.locator(".member-chip")).toHaveCount(8);
    await within();
  });
});