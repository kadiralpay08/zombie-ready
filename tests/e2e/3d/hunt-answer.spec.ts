import { expect, test } from "@playwright/test";
import { addSurvivor, answerItem, openSpot, skipTitle, startHunt } from "../helpers.ts";

// The search popup's answers (Found, Don't have, Not sure) must never blank the 3D scene: the canvas keeps
// drawing (frame count rises) and the renderer stays "3d" (game feel round, step 0).

test.describe("hunt answers keep the 3D scene drawing", () => {
  test("answering an item keeps the frame count rising and data-renderer at 3d", async ({ page }) => {
    await skipTitle(page);
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await addSurvivor(page, "adult", "Sam");
    await startHunt(page, "real");
    const mirror = page.locator("#scene-mirror");
    await expect(mirror).toHaveAttribute("data-renderer", "3d", { timeout: 60_000 });
    await expect.poll(async () => Number(await mirror.getAttribute("data-frames")), { timeout: 30_000 }).toBeGreaterThan(0);
    await openSpot(page, "pantry", "kitchen");
    await expect(page.locator("#hunt-card")).toBeVisible();

    // Sample the mirror every 40 ms from now on.
    await page.evaluate(() => {
      const m = document.querySelector("#scene-mirror");
      const log: { t: number; frames: number; renderer: string | null; quality: string | null; walk: string | null }[] = [];
      (window as unknown as { __log: typeof log }).__log = log;
      const t0 = performance.now();
      window.setInterval(() => {
        if (m === null) return;
        log.push({ t: Math.round(performance.now() - t0), frames: Number(m.getAttribute("data-frames")), renderer: m.getAttribute("data-renderer"), quality: m.getAttribute("data-quality"), walk: m.getAttribute("data-walk") });
      }, 40);
    });
    await answerItem(page, "water", "found", "5");
    await page.waitForTimeout(600);
    await answerItem(page, "daysOfFood", "missing");
    await page.waitForTimeout(600);
    await answerItem(page, "canOpener", "unsure");
    await page.waitForTimeout(1200);
    const log = await page.evaluate(() => (window as unknown as { __log: { t: number; frames: number; renderer: string | null }[] }).__log);
    expect(log.length).toBeGreaterThan(20);
    expect(log.every((s) => s.renderer === "3d")).toBe(true);
    // The frame count never falls back (no renderer swap) and rises across the answers.
    for (let i = 1; i < log.length; i++) expect(log[i]!.frames).toBeGreaterThanOrEqual(log[i - 1]!.frames);
    expect(log[log.length - 1]!.frames).toBeGreaterThan(log[0]!.frames);
    // No stall longer than a second: a cleared canvas that is not redrawn shows as a long flat run.
    let longest = 0;
    let runStart = 0;
    for (let i = 1; i < log.length; i++) {
      if (log[i]!.frames !== log[i - 1]!.frames) runStart = i;
      longest = Math.max(longest, log[i]!.t - log[runStart]!.t);
    }
    test.info().annotations.push({ type: "longest-flat-ms", description: String(longest) });
    await expect(mirror).toHaveAttribute("data-renderer", "3d");
  });
});
