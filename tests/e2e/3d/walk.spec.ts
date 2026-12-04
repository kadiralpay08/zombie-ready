import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

// Walk_Mode in the dev-only playground at /?playground=walk (third-person Requirement 13.3). Runs in
// the chromium-3d project with WebGL through SwiftShader and reads only the DOM and the Scene_Mirror.

async function openWalk(page: Page, query = ""): Promise<Locator> {
  await page.goto(`/?playground=walk${query}`);
  const mirror = page.locator("#scene-mirror");
  await expect(mirror).toHaveAttribute("data-walk", "on", { timeout: 60_000 });
  await expect.poll(async () => Number(await mirror.getAttribute("data-frames")), { timeout: 30_000 }).toBeGreaterThan(0);
  return mirror;
}

/** Record every text the polite live region shows, from now on. */
async function watchAnnouncements(page: Page): Promise<void> {
  await page.evaluate(() => {
    const region = document.querySelector('[aria-live="polite"]');
    if (region === null) throw new Error("no live region");
    const seen: string[] = [];
    (window as unknown as { __said: string[] }).__said = seen;
    new MutationObserver(() => {
      const text = region.textContent ?? "";
      if (text !== "") seen.push(text);
    }).observe(region, { childList: true, characterData: true, subtree: true });
  });
}
const said = (page: Page): Promise<string[]> => page.evaluate(() => [...(window as unknown as { __said: string[] }).__said]);

/** Hold a key until the check passes (or the time runs out), then let go. */
async function holdUntil(page: Page, key: string, check: () => Promise<boolean>, maxMs = 20_000): Promise<void> {
  await page.keyboard.down(key);
  const start = Date.now();
  try {
    while (Date.now() - start < maxMs && !(await check())) await page.waitForTimeout(40);
  } finally {
    await page.keyboard.up(key);
  }
}

test.describe("Walk_Mode", () => {
  test("keeps the canvas decorative and gives the Walk_Surface a name, a hint and a focus ring", async ({ page }) => {
    await openWalk(page);
    const canvas = page.locator("canvas");
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    await expect(canvas).toHaveAttribute("role", "presentation");
    expect(await canvas.getAttribute("tabindex")).toBeNull();
    const surface = page.locator("#walk-surface");
    await expect(surface).toHaveAttribute("role", "application");
    await expect(surface).toHaveAttribute("tabindex", "0");
    await expect(surface).toHaveAccessibleName(/walk mode/i);
    await expect(surface).toHaveAccessibleDescription("Use the arrow keys to walk, E to search");
    await expect(page.getByText("Use the arrow keys to walk, E to search")).toBeVisible();
    await surface.focus();
    const outline = await surface.evaluate((el) => {
      const s = getComputedStyle(el);
      return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
    });
    expect(outline.style).toBe("solid");
    expect(outline.width).toBeGreaterThanOrEqual(3);
  });

  test("walks from the kitchen into the front door hall by keyboard and announces the room once", async ({ page }) => {
    const mirror = await openWalk(page);
    await expect(mirror).toHaveAttribute("data-player-room", "kitchen");
    await expect(mirror).toHaveAttribute("data-player-level", "main");
    await watchAnnouncements(page);
    await page.locator("#walk-surface").focus();
    const x0 = Number(await mirror.getAttribute("data-player-x"));
    await holdUntil(page, "ArrowRight", async () => (await mirror.getAttribute("data-player-room")) === "frontDoor" && Number(await mirror.getAttribute("data-player-x")) > 9.6);
    await expect(mirror).toHaveAttribute("data-player-room", "frontDoor");
    expect(Number(await mirror.getAttribute("data-player-x"))).toBeGreaterThan(x0 + 2);
    await expect(page.locator("#playground-room")).toHaveText("Room: Front door.");
    await page.waitForTimeout(300);
    const roomLines = (await said(page)).filter((s) => s.startsWith("Now in:"));
    expect(roomLines).toEqual(["Now in: Front door."]);
  });

  test("walks up to the hall shelf and searches it with E", async ({ page }) => {
    const mirror = await openWalk(page, "&room=frontDoor");
    await expect(mirror).toHaveAttribute("data-player-room", "frontDoor");
    await expect(mirror).toHaveAttribute("data-near-spot", "");
    const surface = page.locator("#walk-surface");
    await surface.focus();
    await holdUntil(page, "ArrowRight", async () => Number(await mirror.getAttribute("data-player-x")) > 10.1);
    await holdUntil(page, "ArrowUp", async () => (await mirror.getAttribute("data-near-spot")) === "hallShelf");
    await expect(mirror).toHaveAttribute("data-near-spot", "hallShelf");
    await expect(page.getByText("Hall shelf is right here. Press E to search.").first()).toBeVisible();
    await page.keyboard.press("e");
    await expect(page.locator("#playground-searched")).toHaveText("You searched: Hall shelf.");
  });

  test("the DOM buttons still work: a room button moves the Player, a spot button searches", async ({ page }) => {
    const mirror = await openWalk(page);
    await page.locator("#playground-go-bedroom").click();
    await expect(mirror).toHaveAttribute("data-player-room", "bedroom");
    await expect(mirror).toHaveAttribute("data-player-level", "upper");
    await page.locator("#playground-go-basement").click();
    await expect(mirror).toHaveAttribute("data-player-level", "basement");
    await page.locator("#playground-spot-toolWall").click();
    await expect(page.locator("#playground-searched")).toHaveText("You searched: Tool wall.");
  });

  test("under reduced motion one key press steps 0.5 at once, and nothing draws while idle", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const mirror = await openWalk(page);
    await expect(mirror).toHaveAttribute("data-motion", "reduced");
    await page.locator("#walk-surface").focus();
    const x0 = Number(await mirror.getAttribute("data-player-x"));
    const f0 = Number(await mirror.getAttribute("data-frames"));
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => Number(await mirror.getAttribute("data-player-x"))).toBeCloseTo(x0 + 0.5, 2);
    // The key press draws its frame (a slow software renderer may need a second); then the loop is idle.
    await expect.poll(async () => Number(await mirror.getAttribute("data-frames"))).toBeGreaterThan(f0);
    await page.waitForTimeout(1_500);
    const frames = await mirror.getAttribute("data-frames");
    await page.waitForTimeout(2_000);
    await expect(mirror).toHaveAttribute("data-frames", frames ?? "");
  });
});
