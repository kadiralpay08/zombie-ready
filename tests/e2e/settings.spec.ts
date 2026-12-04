import { expect, test } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// Settings panel (game-feel Requirement 16).
const savedSettings = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const raw = localStorage.getItem(localStorage.key(i)!)!;
      try {
        const parsed = JSON.parse(raw) as { settings?: unknown };
        if (parsed.settings !== undefined) return parsed.settings;
      } catch {
        // not ours
      }
    }
    return null;
  });

test("opens and closes by keyboard, and Escape returns focus to the opener", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  const opener = page.locator("#settings-open");
  await expect(opener).toHaveAccessibleName("Settings");
  await expect(opener).toHaveAttribute("aria-expanded", "false");
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(opener).toHaveAttribute("aria-expanded", "true");
  const panel = page.getByRole("group", { name: "Settings" });
  await expect(panel).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "No timer" })).toBeFocused();
  await expect(page.getByRole("checkbox", { name: "Sound" })).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(opener).toHaveAttribute("aria-expanded", "false");
});

test("the timer choice shows as text, persists across a reload and is saved", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await page.click("#settings-open");
  const box = page.getByRole("checkbox", { name: "No timer" });
  await expect(page.locator("#settings-timer-state")).toHaveText("Off");
  await box.check();
  await expect(page.locator("#settings-timer-state")).toHaveText("On");
  await page.waitForTimeout(800);
  expect(await savedSettings(page)).toMatchObject({ noTimer: true });
  await page.reload();
  await page.click("#settings-open");
  await expect(page.getByRole("checkbox", { name: "No timer" })).toBeChecked();
  await page.getByRole("checkbox", { name: "Sound" }).check();
  await expect(page.locator("#settings-sound-state")).toHaveText("On");
  await page.waitForTimeout(800);
  await page.reload();
  await page.click("#settings-open");
  await expect(page.getByRole("checkbox", { name: "Sound" })).toBeChecked();
});

test("the panel is also reachable on the Night_Stage and does not end the night", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.locator(".card")).toHaveCount(1);
  const next = await page.locator("#next-hour").boundingBox();
  await page.click("#next-hour");
  const opener = page.locator("#stage-settings-open");
  await opener.focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#stage-settings-panel")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "No timer" })).toBeChecked();
  expect(await page.locator("#next-hour").boundingBox()).toEqual(next);
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  // The night keeps going at the same card.
  await expect(page.locator("[data-testid=timeline] li")).toHaveCount(2);
});

test.describe("reduced motion", () => {
  test.use({ colorScheme: "dark", reducedMotion: "reduce" });

  test("shows the timer as on and unchangeable, with the reason as text", async ({ page }) => {
    await skipTitle(page);
    await page.goto("/");
    await page.click("#settings-open");
    const box = page.getByRole("checkbox", { name: "No timer" });
    await expect(box).toBeChecked();
    await expect(box).toBeDisabled();
    await expect(page.locator("#settings-timer-state")).toHaveText("On");
    await expect(page.locator("#settings-timer-help")).toContainText("Reduced motion is set");
    // The locked value is never written to Storage.
    await page.waitForTimeout(800);
    const saved = (await savedSettings(page)) as { noTimer?: boolean } | null;
    expect(saved?.noTimer ?? false).toBe(false);
  });
});
