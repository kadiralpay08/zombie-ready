import { expect, test } from "@playwright/test";
import type { Page, Request } from "@playwright/test";
import { addSurvivor, chooseThreat, watchOutbound, skipTitle } from "./helpers.ts";

// Soundtrack spec (Lane F): Requirements 4, 7, 8, 10 and 11.
interface Snapshot {
  context: string;
  wantedTheme: string | null;
  theme: string | null;
  ambience: string | null;
  notes: number;
  buses: Record<string, number> | null;
  effects: string[];
}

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
const snapshot = (page: Page) => page.evaluate(() => (window.__zombieAudio?.snapshot() as unknown as Snapshot | undefined) ?? null);
const SAVE_KEY_PATTERN = /zombie-ready/;

/** The saved settings, read from Storage. */
async function savedSettings(page: Page): Promise<Record<string, unknown> | null> {
  return page.evaluate((pattern) => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? "";
      if (!new RegExp(pattern).test(key)) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? "null") as { settings?: Record<string, unknown> } | null;
        if (value?.settings !== undefined) return value.settings;
      } catch {
        // Not the App state.
      }
    }
    return null;
  }, SAVE_KEY_PATTERN.source);
}

async function reachNight(page: Page, threat = "hurricane"): Promise<void> {
  await page.click("#nav-household");
  await addSurvivor(page, "adult");
  await chooseThreat(page, threat);
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.getByTestId("night-stage")).toBeVisible();
}

test("no AudioContext and no music before the first gesture, even with Sound saved on (Requirement 7.1)", async ({ page }) => {
  await spyOnAudio(page);
  await skipTitle(page);
  await page.goto("/");
  // Turn Sound on once, so the choice is saved, then reload.
  await page.click("#settings-sound-toggle");
  await expect(page.locator("#settings-sound-toggle")).toHaveText("Sound on");
  await expect.poll(async () => (await savedSettings(page))?.soundOn).toBe(true);
  await page.reload();
  await page.waitForTimeout(500);
  expect(await contexts(page)).toBe(0);
  const before = await snapshot(page);
  expect(before?.context).toBe("none");
  expect(before?.notes).toBe(0);
  // The first gesture starts the context and the music of the screen on display.
  await page.click("#nav-threat");
  await expect.poll(() => contexts(page)).toBe(1);
  await expect.poll(async () => (await snapshot(page))?.theme).toBe("hunt");
  await expect.poll(async () => (await snapshot(page))?.notes ?? 0).toBeGreaterThan(0);
});

test("music starts when Sound turns on, follows the screen, and Sound off silences it (Requirements 4.1, 7.2 to 7.4)", async ({ page }) => {
  await spyOnAudio(page);
  await skipTitle(page);
  await page.goto("/");
  expect((await snapshot(page))?.theme ?? null).toBeNull();
  await page.click("#settings-sound-toggle");
  await expect.poll(async () => (await snapshot(page))?.theme).toBe("creator");
  const on = await snapshot(page);
  expect(on?.buses?.music).toBeCloseTo(0.07, 5);
  await page.click("#nav-threat");
  await expect.poll(async () => (await snapshot(page))?.theme).toBe("hunt");
  await page.click("#nav-manual");
  await expect.poll(async () => (await snapshot(page))?.theme).toBe("title");

  await reachNight(page, "hurricane");
  await expect.poll(async () => (await snapshot(page))?.theme).toBe("night");
  await expect.poll(async () => (await snapshot(page))?.ambience).toBe("hurricane");
  await page.click("#next-hour");
  await expect.poll(async () => (await snapshot(page))?.effects ?? []).toContain("cardFlip");

  await page.click("#skip-night");
  await expect.poll(async () => (await snapshot(page))?.theme).toMatch(/^(dawn|zombie)$/);
  expect((await snapshot(page))?.ambience).toBeNull();

  await page.click("#settings-sound-toggle");
  await expect(page.locator("#settings-sound-toggle")).toHaveText("Sound off");
  await expect.poll(async () => (await snapshot(page))?.theme ?? null).toBeNull();
  expect((await snapshot(page))?.buses?.master).toBe(0);
  expect(await contexts(page)).toBe(1);
});

test("the Music_Toggle and Music_Volume work by keyboard, are saved and survive a reload (Requirements 8.1 to 8.6)", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await page.click("#settings-open");
  const music = page.getByRole("checkbox", { name: "Music" });
  const volume = page.getByRole("slider", { name: "Music volume" });
  await expect(music).toBeChecked();
  await expect(volume).toHaveValue("35");
  await expect(volume).toHaveAttribute("aria-valuetext", "35 percent");
  await expect(page.locator("#settings-music-volume-value")).toHaveText("35%");
  await expect(page.locator("#settings-sound-help")).toContainText("music");
  await expect(page.locator("#settings-music-help")).toContainText("only while Sound is on");

  await volume.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(volume).toHaveValue("45");
  await expect(volume).toHaveAttribute("aria-valuetext", "45 percent");
  await music.focus();
  await page.keyboard.press("Space");
  await expect(music).not.toBeChecked();
  await expect(page.locator("#live-region, [aria-live]").first()).toContainText("Music is off.");

  await expect.poll(async () => await savedSettings(page)).toMatchObject({ musicOn: false, musicVolume: 45 });
  await page.reload();
  await page.click("#settings-open");
  await expect(page.getByRole("checkbox", { name: "Music" })).not.toBeChecked();
  await expect(page.getByRole("slider", { name: "Music volume" })).toHaveValue("45");
});

test("the music settings are part of the export file (Requirement 8.4)", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await page.click("#settings-open");
  await page.getByRole("checkbox", { name: "Music" }).uncheck();
  const exportButton = page.getByRole("button", { name: /export/i }).first();
  const [download] = await Promise.all([page.waitForEvent("download"), exportButton.click()]);
  const path = await download.path();
  const { readFileSync } = await import("node:fs");
  const file = JSON.parse(readFileSync(path, "utf8")) as { settings: Record<string, unknown> };
  expect(file.settings.musicOn).toBe(false);
});

test("the Music controls also sit in the Night_Stage settings panel", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await reachNight(page);
  await page.click("#stage-settings-open");
  await expect(page.locator("#stage-settings-music")).toBeVisible();
  await expect(page.locator("#stage-settings-music-volume")).toBeVisible();
});

test("audio makes no network request and loads no audio file (Requirement 10.1)", async ({ page, baseURL }) => {
  const outbound = watchOutbound(page, baseURL ?? "");
  const audio: string[] = [];
  page.on("request", (r: Request) => {
    if (r.resourceType() === "media" || /\.(mp3|wav|ogg|m4a|aac|flac|webm)(\?|$)/i.test(r.url())) audio.push(r.url());
  });
  await skipTitle(page);
  await page.goto("/");
  await page.click("#settings-sound-toggle");
  await reachNight(page, "wildfire");
  for (let i = 0; i < 3; i++) await page.click("#next-hour");
  await page.waitForTimeout(500);
  expect(audio).toEqual([]);
  expect(outbound).toEqual([]);
});

test("the dev Sound_Board plays every group without errors and starts audio only on a press (Requirement 11)", async ({ page }) => {
  await spyOnAudio(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?board=sound");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await contexts(page)).toBe(0);
  await page.getByTestId("board-theme-zombie").click();
  await expect.poll(async () => (await snapshot(page))?.theme).toBe("zombie");
  await page.getByTestId("board-ambience-heatWave").click();
  await expect.poll(async () => (await snapshot(page))?.ambience).toBe("heatWave");
  await expect(page.getByTestId("sound-board-status")).toContainText("Zombie finale");
  for (const id of ["board-effect-sparkle", "board-effect-thunder", "board-cue-rumble", "board-step-wood", "board-cue-lightning"]) await page.getByTestId(id).click();
  await page.keyboard.press("Tab");
  await page.getByTestId("board-stop").click();
  await expect.poll(async () => (await snapshot(page))?.theme ?? null).toBeNull();
  expect(await contexts(page)).toBe(1);
  expect(errors).toEqual([]);
});
