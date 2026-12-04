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
    await expect(surface).toHaveAccessibleDescription("Use the arrow keys to walk, Space to search");
    await expect(page.getByText("Use the arrow keys to walk, Space to search")).toBeVisible();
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

  test("walks up to the hall shelf and searches it with Space", async ({ page }) => {
    const mirror = await openWalk(page, "&room=frontDoor");
    await expect(mirror).toHaveAttribute("data-player-room", "frontDoor");
    await expect(mirror).toHaveAttribute("data-near-spot", "");
    const surface = page.locator("#walk-surface");
    await surface.focus();
    await holdUntil(page, "ArrowRight", async () => Number(await mirror.getAttribute("data-player-x")) > 10.1);
    await holdUntil(page, "ArrowUp", async () => (await mirror.getAttribute("data-near-spot")) === "hallShelf");
    await expect(mirror).toHaveAttribute("data-near-spot", "hallShelf");
    await expect(page.getByText("Press Space to search the hall shelf.").first()).toBeVisible();
    await page.keyboard.press("Space");
    await expect(page.locator("#playground-searched")).toHaveText("You searched: Hall shelf.");
    await expect(page.getByText("You searched the hall shelf.").first()).toBeVisible();
  });

  test("starts with the keyboard focus on the Walk_Surface, so a spot is searched with F without a click", async ({ page }) => {
    const mirror = await openWalk(page, "&room=frontDoor");
    await expect(page.locator("#walk-surface")).toBeFocused();
    await holdUntil(page, "ArrowRight", async () => Number(await mirror.getAttribute("data-player-x")) > 10.1);
    await holdUntil(page, "ArrowUp", async () => (await mirror.getAttribute("data-near-spot")) === "hallShelf");
    await page.keyboard.press("f");
    await expect(page.locator("#playground-searched")).toHaveText("You searched: Hall shelf.");
  });

  test("a click on the picture gives the keyboard focus back to the Walk_Surface", async ({ page }) => {
    await openWalk(page);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await expect(page.locator("#walk-surface")).not.toBeFocused();
    await page.locator("#walk-surface").click({ position: { x: 20, y: 20 } });
    await expect(page.locator("#walk-surface")).toBeFocused();
  });

  test("stops at the kitchen stove instead of clipping through it", async ({ page }) => {
    const mirror = await openWalk(page);
    // Stand in front of the stove (x 5.25) and walk straight back into it.
    await page.locator("#walk-surface").focus();
    await holdUntil(page, "ArrowLeft", async () => Number(await mirror.getAttribute("data-player-x")) < 5.3);
    await holdUntil(page, "ArrowUp", async () => false, 2_500);
    const z = Number(await mirror.getAttribute("data-player-z"));
    // The stove front is at z -4.21; the Player radius keeps the center out at about -3.93 or more.
    expect(z).toBeGreaterThan(-4.0);
  });

  test("the view turns by itself as the Player crosses a room, and Q and E turn it on top", async ({ page }) => {
    const mirror = await openWalk(page);
    await expect(mirror).toHaveAttribute("data-player-room", "kitchen");
    const yaw = async (): Promise<number> => Number(await mirror.getAttribute("data-camera-yaw"));
    const x = async (): Promise<number> => Number(await mirror.getAttribute("data-player-x"));
    await page.locator("#walk-surface").focus();
    const start = await yaw();
    // Walk to the right side of the kitchen (4.5 to 8.5): the view swings to the right, with no key press for the camera.
    await holdUntil(page, "ArrowRight", async () => (await x()) > 7.7 || (await mirror.getAttribute("data-player-room")) !== "kitchen", 12_000);
    await expect(mirror).toHaveAttribute("data-player-room", "kitchen");
    await expect.poll(yaw).toBeLessThan(Math.min(start, 0) - 5);
    // Through the doorway into the front door hall: the view swings back to the left edge of the next room, eased.
    await holdUntil(page, "ArrowRight", async () => (await mirror.getAttribute("data-player-room")) === "frontDoor" && (await x()) > 9.0, 12_000);
    await expect.poll(yaw).toBeGreaterThan(5);
    // The manual turn is an offset on top of the follow.
    const before = await yaw();
    await page.keyboard.press("e");
    await expect(mirror).toHaveAttribute("data-camera-nudge", "1");
    await expect.poll(yaw).toBeGreaterThan(before + 30);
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

  test("Space and the walk keys never scroll the page, even when the focus has slipped to the page", async ({ page }) => {
    const mirror = await openWalk(page, "&room=frontDoor");
    // Make the page tall enough to scroll, so a leaked Space would move it.
    await page.evaluate(() => {
      document.body.style.minHeight = "4000px";
      const seen: boolean[] = [];
      (window as unknown as { __prevented: boolean[] }).__prevented = seen;
      window.addEventListener("keydown", (e) => seen.push(e.defaultPrevented));
      (document.activeElement as HTMLElement | null)?.blur();
    });
    await expect(page.locator("#walk-surface")).not.toBeFocused();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("PageDown");
    await expect(page.locator("#walk-surface")).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const prevented = await page.evaluate(() => (window as unknown as { __prevented: boolean[] }).__prevented);
    expect(prevented.slice(0, 2)).toEqual([true, true]);
    // With the focus on the Walk_Surface the same keys do not scroll either.
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowUp");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(mirror).toHaveAttribute("data-walk", "on");
  });

  test("a key on a button outside the scene is left to the button", async ({ page }) => {
    await openWalk(page);
    await page.locator("#playground-go-bedroom").focus();
    await page.evaluate(() => {
      const seen: boolean[] = [];
      (window as unknown as { __prevented: boolean[] }).__prevented = seen;
      window.addEventListener("keydown", (e) => seen.push(e.defaultPrevented));
    });
    await page.keyboard.press("Space");
    expect(await page.evaluate(() => (window as unknown as { __prevented: boolean[] }).__prevented)).toEqual([false]);
    await expect(page.locator("#walk-surface")).not.toBeFocused();
  });

  test("walls follow the view: the wall the camera swings behind is hidden, and it comes back", async ({ page }) => {
    const mirror = await openWalk(page);
    await expect(mirror).toHaveAttribute("data-player-room", "kitchen");
    const lifted = async (): Promise<string[]> => ((await mirror.getAttribute("data-lifted-walls")) ?? "").split(" ").filter((s) => s !== "");
    const yaw = async (): Promise<number> => Number(await mirror.getAttribute("data-camera-yaw"));
    await page.locator("#walk-surface").focus();
    // The floor group of the room the Player is in never hides.
    expect(await lifted()).not.toContain("floor:kitchen");
    // Turn the view to the left (Q): the camera moves left of the kitchen and its left partition stands in the way.
    await page.keyboard.press("q");
    await expect.poll(yaw).toBeLessThan(-20);
    await expect.poll(async () => (await lifted()).join(" ")).toContain("partition:livingRoom|kitchen");
    expect(await lifted()).not.toContain("floor:kitchen");
    await page.keyboard.press("e");
    await page.keyboard.press("e");
    await expect.poll(yaw).toBeGreaterThan(20);
    await expect.poll(async () => (await lifted()).includes("partition:livingRoom|kitchen")).toBe(false);
  });  test("Shift walks about 1.6 times faster", async ({ page }) => {
    const mirror = await openWalk(page);
    // An open spot, so no wall or stove stops the walk: the middle of the garage.
    await page.getByRole("button", { name: "Go to the Garage" }).click();
    await expect(mirror).toHaveAttribute("data-player-room", "garage", { timeout: 20_000 });
    await page.waitForTimeout(800);
    await page.locator("#walk-surface").focus();
    const at = async (): Promise<[number, number]> => [Number(await mirror.getAttribute("data-player-x")), Number(await mirror.getAttribute("data-player-z"))];
    // Distance walked on the floor (x and z together) per millisecond.
    const run = async (key: string, shift: boolean): Promise<number> => {
      const [x0, z0] = await at();
      if (shift) await page.keyboard.down("Shift");
      await page.keyboard.down(key);
      const t0 = Date.now();
      await page.waitForTimeout(700);
      const [x1, z1] = await at();
      const ms = Date.now() - t0;
      await page.keyboard.up(key);
      if (shift) await page.keyboard.up("Shift");
      return Math.hypot(x1 - x0, z1 - z0) / ms;
    };
    const slow = await run("ArrowRight", false);
    await page.waitForTimeout(100);
    const fast = await run("ArrowLeft", true);
    expect(slow).toBeGreaterThan(0);
    expect(fast / slow).toBeGreaterThan(1.25);
  });

  test("stands still while the pause menu is open", async ({ page }) => {
    const mirror = await openWalk(page);
    await page.locator("#walk-surface").focus();
    await page.evaluate(() => document.documentElement.setAttribute("data-pause-open", ""));
    const x0 = Number(await mirror.getAttribute("data-player-x"));
    await page.keyboard.down("ArrowRight");
    await page.waitForTimeout(800);
    await page.keyboard.up("ArrowRight");
    expect(Number(await mirror.getAttribute("data-player-x"))).toBe(x0);
    await page.evaluate(() => document.documentElement.removeAttribute("data-pause-open"));
    await holdUntil(page, "ArrowRight", async () => Number(await mirror.getAttribute("data-player-x")) > x0 + 0.5);
    expect(Number(await mirror.getAttribute("data-player-x"))).toBeGreaterThan(x0 + 0.5);
  });

  test("a controller walks, searches and says Controller connected once", async ({ page }) => {
    await page.addInitScript(() => {
      const state = { axes: [0, 0, 0, 0], pressed: [] as number[], on: false };
      (window as unknown as { __pad: typeof state }).__pad = state;
      Object.defineProperty(navigator, "getGamepads", {
        value: () => (state.on ? [{ connected: true, axes: state.axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: state.pressed.includes(i) })) }] : [null]),
      });
    });
    const mirror = await openWalk(page, "&room=frontDoor");
    await page.evaluate(() => {
      (window as unknown as { __pad: { on: boolean } }).__pad.on = true;
      window.dispatchEvent(new Event("gamepadconnected"));
    });
    await expect(page.getByTestId("hud-toast")).toHaveText("Controller connected");
    const x0 = Number(await mirror.getAttribute("data-player-x"));
    await page.evaluate(() => {
      (window as unknown as { __pad: { axes: number[] } }).__pad.axes = [1, 0, 0, 0];
    });
    await expect.poll(async () => Number(await mirror.getAttribute("data-player-x")), { timeout: 15_000 }).toBeGreaterThan(x0 + 0.3);
    await page.evaluate(() => {
      (window as unknown as { __pad: { axes: number[] } }).__pad.axes = [0, 0, 0, 0];
    });
    await page.locator("#walk-surface").focus();
    await holdUntil(page, "ArrowRight", async () => Number(await mirror.getAttribute("data-player-x")) > 10.1);
    await holdUntil(page, "ArrowUp", async () => (await mirror.getAttribute("data-near-spot")) === "hallShelf");
    await expect(mirror).toHaveAttribute("data-near-spot", "hallShelf");
    expect(await page.locator("[role=dialog],[aria-modal=true]").count()).toBe(0);
    await page.evaluate(() => {
      (window as unknown as { __pad: { pressed: number[] } }).__pad.pressed = [0];
    });
    await expect(page.locator("#playground-searched")).toHaveText("You searched: Hall shelf.");
  });
});
