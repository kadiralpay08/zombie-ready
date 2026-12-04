import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

// The Title_Screen's hero camera orbits the house slowly, stops while the player gives input, and stays
// still under reduced motion (game feel round, step 1). Compares the scene's pixels over time.

/** Mean absolute difference (0 to 255) between two screenshots of the scene, on a coarse grid. */
async function difference(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(
    async ([x, y]) => {
      const load = async (b64: string): Promise<Uint8ClampedArray> => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = 96;
        c.height = 60;
        const g = c.getContext("2d")!;
        g.drawImage(img, 0, 0, 96, 60);
        return g.getImageData(0, 0, 96, 60).data;
      };
      const [p, q] = [await load(x!), await load(y!)];
      let sum = 0;
      for (let i = 0; i < p.length; i += 4) sum += Math.abs(p[i]! - q[i]!) + Math.abs(p[i + 1]! - q[i + 1]!) + Math.abs(p[i + 2]! - q[i + 2]!);
      return sum / (p.length / 4) / 3;
    },
    [a.toString("base64"), b.toString("base64")] as [string, string],
  );
}

async function openTitle(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.locator("#scene-mirror")).toHaveAttribute("data-renderer", "3d", { timeout: 60_000 });
  await expect.poll(async () => Number(await page.locator("#scene-mirror").getAttribute("data-frames")), { timeout: 30_000 }).toBeGreaterThan(0);
}

const shot = (page: Page): Promise<Buffer> => page.screenshot({ animations: "allow" });

test.describe("Title orbit", () => {
  test("the camera orbits, and stops while the player gives input", async ({ page }) => {
    await openTitle(page);
    const a = await shot(page);
    await page.waitForTimeout(3000);
    const b = await shot(page);
    const moving = await difference(page, a, b);
    // Input freezes the orbit: two shots a few seconds apart, both inside the pause, match closely.
    await page.keyboard.press("Shift");
    await page.waitForTimeout(400);
    const c = await shot(page);
    await page.keyboard.press("Shift");
    await page.waitForTimeout(1500);
    const d = await shot(page);
    const frozen = await difference(page, c, d);
    test.info().annotations.push({ type: "diff", description: `moving ${moving.toFixed(2)} frozen ${frozen.toFixed(2)}` });
    expect(moving).toBeGreaterThan(1.5);
    expect(frozen).toBeLessThan(moving / 3);
  });

  test("the camera stays still under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openTitle(page);
    const a = await shot(page);
    await page.waitForTimeout(3000);
    const b = await shot(page);
    expect(await difference(page, a, b)).toBeLessThan(0.5);
  });
  test("the paper bats fly on the title: their positions change over one second", async ({ page }) => {
    await openTitle(page);
    const mirror = page.locator("#scene-mirror");
    const before = await mirror.getAttribute("data-bat-x");
    await page.waitForTimeout(1000);
    const after = await mirror.getAttribute("data-bat-x");
    expect(before).not.toBe("0");
    expect(after).not.toBe(before);
  });

  test("the bats hang still under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openTitle(page);
    const mirror = page.locator("#scene-mirror");
    const before = await mirror.getAttribute("data-bat-x");
    await page.waitForTimeout(1000);
    expect(await mirror.getAttribute("data-bat-x")).toBe(before);
  });
});
