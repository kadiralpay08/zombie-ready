import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { openNight } from "./helpers.ts";

// Adaptive quality on the Night_Stage (showtime tasks 3.38 and 3.11, Requirements 55.15, 56.3 to 56.14), read
// through the Scene_Mirror and the DOM only. This is the one 3D spec without the shared
// {"hold":"high"} fixture: each test sets a synthetic Quality_Hold `frameMs`, which replaces the
// value of every measured Frame_Sample, so the steps do not depend on how fast SwiftShader is.
// The hurricane rain keeps the Render_Scheduler `running`, which is the only state that is measured.

const KEY = "zr-quality-test";
const SWITCHED = "3D graphics were too slow on this device. Switched to Simple graphics.";
const RUNNING_SIMPLE = "Running Simple graphics because 3D was too slow.";
// A window closes after 3 s of samples: 100 frames at 30 ms, 67 at 45 ms, 300 at 10 ms. Each
// rendered SwiftShader frame takes real time, so the steps take a while.
const STEP_TIMEOUT = 120_000;

async function openWithHold(page: Page, hold: object): Promise<Locator> {
  await page.addInitScript(([key, value]) => window.sessionStorage.setItem(key, value), [KEY, JSON.stringify(hold)] as const);
  const mirror = await openNight(page, { size: { width: 800, height: 600 } });
  await expect(mirror).toHaveAttribute("data-renderer", "3d", { timeout: 60_000 });
  await expect(mirror).toHaveAttribute("data-quality", "high");
  await expect.poll(async () => Number(await mirror.getAttribute("data-frames")), { timeout: 30_000 }).toBeGreaterThan(0);
  return mirror;
}

/** Record every Quality_Level the mirror shows, with the shadow map and pixel ratio at that moment, and every announcement. */
async function watchQuality(page: Page): Promise<void> {
  await page.evaluate(() => {
    const mirror = document.getElementById("scene-mirror");
    const live = document.getElementById("app-live");
    if (mirror === null || live === null) throw new Error("no #scene-mirror or #app-live");
    const levels: { quality: string; shadowMap: string; dpr: string }[] = [];
    const said: string[] = [];
    const w = window as unknown as { __levels: typeof levels; __said: string[] };
    w.__levels = levels;
    w.__said = said;
    const snap = (): void => {
      const quality = mirror.dataset["quality"] ?? "";
      if (levels.at(-1)?.quality !== quality) levels.push({ quality, shadowMap: mirror.dataset["shadowMap"] ?? "", dpr: mirror.dataset["dpr"] ?? "" });
    };
    snap();
    new MutationObserver(snap).observe(mirror, { attributes: true, attributeFilter: ["data-quality"] });
    new MutationObserver(() => {
      const text = live.textContent ?? "";
      if (text !== "") said.push(text);
    }).observe(live, { childList: true, characterData: true, subtree: true });
  });
}

const levelsSeen = (page: Page) =>
  page.evaluate(() => [...(window as unknown as { __levels: { quality: string; shadowMap: string; dpr: string }[] }).__levels]);
const announcements = (page: Page): Promise<string[]> => page.evaluate(() => [...(window as unknown as { __said: string[] }).__said]);
const switchedAnnouncements = async (page: Page): Promise<string[]> => (await announcements(page)).filter((said) => said === SWITCHED);

test.describe("Adaptive quality", () => {
  test("30 ms frames step high to medium to low, quietly, and stay in 3D", async ({ page }) => {
    test.setTimeout(4 * STEP_TIMEOUT);
    const mirror = await openWithHold(page, { frameMs: 30 });
    await watchQuality(page);
    await expect(mirror).toHaveAttribute("data-weather", "rain");

    await expect(mirror).toHaveAttribute("data-quality", "medium", { timeout: STEP_TIMEOUT });
    await expect(mirror).toHaveAttribute("data-quality", "low", { timeout: STEP_TIMEOUT });
    // 30 ms is not above 40 ms, so low is the fixed point and measuring stops.
    await expect(mirror).toHaveAttribute("data-quality-measuring", "false", { timeout: STEP_TIMEOUT });
    await expect(mirror).toHaveAttribute("data-quality", "low");
    await expect(mirror).toHaveAttribute("data-renderer", "3d");

    const seen = await levelsSeen(page);
    expect(seen.map((l) => l.quality)).toEqual(["high", "medium", "low"]);
    const [, medium, low] = seen;
    expect(Number(medium?.dpr)).toBeLessThanOrEqual(1);
    expect(Number(medium?.shadowMap)).toBeGreaterThan(0);
    expect(Number(medium?.shadowMap)).toBeLessThanOrEqual(1024);
    expect(Number(low?.dpr)).toBeLessThanOrEqual(1);
    expect(low?.shadowMap).toBe("0");

    // No announcement for medium or low (Requirement 56.11), no Simple message, one canvas.
    expect(await announcements(page)).toEqual([]);
    await expect(page.getByRole("button", { name: "Try 3D again" })).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(1);
    // The Quality_Level is session-only and never stored (Requirement 56.12).
    const stored = await page.evaluate(() => ({
      local: JSON.stringify({ ...localStorage }),
      session: Object.keys(sessionStorage).filter((k) => k !== "zombie-ready:title-seen"),
    }));
    expect(stored.local).not.toMatch(/quality|"medium"|"low"/i);
    expect(stored.session).toEqual([KEY]);
  });

  test("45 ms frames switch to Simple once, keep the night state and focus, and Try 3D again returns to high", async ({ page }) => {
    test.setTimeout(5 * STEP_TIMEOUT);
    const mirror = await openWithHold(page, { frameMs: 45 });
    await watchQuality(page);
    // Lights out (no flashlight, so the house stays dark), then keyboard focus on Next.
    await expect(mirror).toHaveAttribute("data-weather", "rain");
    const card = page.locator(".card");
    for (let i = 0; i < 12 && (await card.getAttribute("data-event")) !== "lights-out"; i++) await page.click("#next-hour");
    await expect(mirror).toHaveAttribute("data-lights", "off");
    await page.locator("#next-hour").focus();

    await expect(mirror).toHaveAttribute("data-renderer", "simple", { timeout: 4 * STEP_TIMEOUT });
    await expect(mirror).toHaveAttribute("data-quality", "simple");
    expect((await levelsSeen(page)).map((l) => l.quality)).toEqual(["high", "medium", "low", "simple"]);

    // The night state stays: room, lights and weather, in the mirror and in the visible text.
    await expect(mirror).toHaveAttribute("data-room", "livingRoom");
    await expect(mirror).toHaveAttribute("data-lights", "off");
    await expect(mirror).toHaveAttribute("data-weather", "rain");
    await expect(page.locator("[data-testid=stage-room]")).toHaveText("Room: Living room");
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(mirror).toHaveAttribute("data-particles", "0");

    // The message and the button in the Scene_Panel, one announcement, focus where it was.
    await expect(page.locator("#scene-panel").getByText(RUNNING_SIMPLE)).toBeVisible();
    const again = page.locator("#scene-panel").getByRole("button", { name: "Try 3D again" });
    await expect(again).toBeVisible();
    // The card announcements of the night share the live region; the Simple message is said once among them.
    await expect.poll(() => switchedAnnouncements(page)).toEqual([SWITCHED]);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("next-hour");

    // The Next control still works while Simple graphics run.
    await page.click("#next-hour");
    await expect(mirror).toHaveAttribute("data-renderer", "simple");

    // Try 3D again, now with no frameMs: high, 3D, a fresh canvas, focus on the heading.
    await page.evaluate((key) => window.sessionStorage.setItem(key, JSON.stringify({ hold: "high" })), KEY);
    await again.focus();
    await page.keyboard.press("Enter");
    await expect(mirror).toHaveAttribute("data-renderer", "3d", { timeout: 60_000 });
    await expect(mirror).toHaveAttribute("data-quality", "high");
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(page.locator("canvas")).toHaveAttribute("aria-hidden", "true");
    await expect(again).toBeHidden();
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("night-title");
    await expect(mirror).toHaveAttribute("data-lights", "off");
    await expect(mirror).toHaveAttribute("data-weather", "rain");
    await expect.poll(async () => Number(await mirror.getAttribute("data-particles"))).toBeGreaterThan(0);
    expect(await switchedAnnouncements(page)).toEqual([SWITCHED]);
  });

  test("10 ms frames keep high and stop measuring", async ({ page }) => {
    test.setTimeout(3 * STEP_TIMEOUT);
    const mirror = await openWithHold(page, { frameMs: 10 });
    await watchQuality(page);
    await expect(mirror).toHaveAttribute("data-quality-measuring", "false", { timeout: 2 * STEP_TIMEOUT });
    await expect(mirror).toHaveAttribute("data-quality", "high");
    await expect(mirror).toHaveAttribute("data-renderer", "3d");
    expect((await levelsSeen(page)).map((l) => l.quality)).toEqual(["high"]);
    expect(await announcements(page)).toEqual([]);
  });
});
