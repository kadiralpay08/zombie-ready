import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// Sound_Toggle (game-feel Requirement 14).
declare global {
  interface Window {
    __audioContexts?: number;
  }
}

/** Count every AudioContext the page creates. Must be installed before the page loads. */
async function spyOnAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__audioContexts = 0;
    const Original = window.AudioContext;
    class Counted extends Original {
      constructor() {
        super();
        window.__audioContexts = (window.__audioContexts ?? 0) + 1;
      }
    }
    window.AudioContext = Counted;
  });
}

const contexts = (page: Page) => page.evaluate(() => window.__audioContexts ?? 0);

async function reachStage(page: Page): Promise<void> {
  await page.click("#nav-household");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.getByTestId("night-stage")).toBeVisible();
}

test("sound is off by default and no audio context exists before the toggle is used", async ({ page }) => {
  await spyOnAudio(page);
  await skipTitle(page);
  await page.goto("/");
  const toggle = page.locator("#settings-sound-toggle");
  await expect(toggle).toHaveText("Sound off");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await reachStage(page);
  await page.click("#next-hour");
  expect(await contexts(page)).toBe(0);
});

test("the toggle works by keyboard, shows its state as text, and is on every screen including the stage", async ({ page }) => {
  await spyOnAudio(page);
  await skipTitle(page);
  await page.goto("/");
  const toggle = page.locator("#settings-sound-toggle");
  await expect(toggle).toBeVisible();
  for (const screen of ["threat", "household", "manual"]) {
    await page.click(`#nav-${screen}`);
    await expect(toggle).toBeVisible();
  }
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveText("Sound on");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(await contexts(page)).toBe(1);
  // The settings checkbox shows the same choice.
  await page.click("#settings-open");
  await expect(page.getByRole("checkbox", { name: "Sound" })).toBeChecked();
  await page.click("#settings-close");
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveText("Sound off");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Space");
  await expect(toggle).toHaveText("Sound on");

  await reachStage(page);
  const stageToggle = page.locator("#stage-settings-sound-toggle");
  await expect(stageToggle).toBeVisible();
  await expect(stageToggle).toHaveText("Sound on");
  await expect(stageToggle).toHaveAttribute("aria-pressed", "true");
  // The effects play through the Night_Stage without an error and without moving Next.
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const next = await page.locator("#next-hour").boundingBox();
  for (let i = 0; i < 4; i++) await page.click("#next-hour");
  expect(await page.locator("#next-hour").boundingBox()).toEqual(next);
  expect(errors).toEqual([]);
  await stageToggle.focus();
  await page.keyboard.press("Enter");
  await expect(stageToggle).toHaveText("Sound off");
  expect(await page.locator("#next-hour").boundingBox()).toEqual(next);
});

test("the choice is saved and survives a reload, with no context before the first user action", async ({ page }) => {
  await spyOnAudio(page);
  await skipTitle(page);
  await page.goto("/");
  await page.click("#settings-sound-toggle");
  await expect(page.locator("#settings-sound-toggle")).toHaveText("Sound on");
  await page.waitForTimeout(800);
  await page.reload();
  const toggle = page.locator("#settings-sound-toggle");
  await expect(toggle).toHaveText("Sound on");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(await contexts(page)).toBe(0);
});

test("without Web Audio the toggle says 'Sound unavailable' and stays operable", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "AudioContext");
    Reflect.deleteProperty(window, "webkitAudioContext");
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await skipTitle(page);
  await page.goto("/");
  const toggle = page.locator("#settings-sound-toggle");
  await toggle.click();
  await expect(toggle).toHaveText("Sound unavailable");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(toggle).toBeEnabled();
  await toggle.click();
  await expect(toggle).toHaveText("Sound unavailable");
  expect(errors).toEqual([]);
});
