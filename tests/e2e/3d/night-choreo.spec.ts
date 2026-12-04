import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

// The Choreo_Player in the dev-only Night_Playground at /?playground=night (third-person
// Requirements 21 and 22). Runs in the chromium-3d project with WebGL through SwiftShader and reads
// only the DOM and the Scene_Mirror: data-choreo-card, data-choreo-room, data-choreo-action and
// data-family-room.

async function openNight(page: Page, query = ""): Promise<Locator> {
  await page.goto(`/?playground=night${query}`);
  const mirror = page.locator("#scene-mirror");
  await expect(mirror).toHaveAttribute("data-renderer", "3d", { timeout: 60_000 });
  await expect(mirror).toHaveAttribute("data-choreo-card", /.+/, { timeout: 60_000 });
  await expect.poll(async () => Number(await mirror.getAttribute("data-frames")), { timeout: 30_000 }).toBeGreaterThan(0);
  return mirror;
}

/** The family stands in the card's Stage_Room once the move has ended (within the move time). */
async function expectFamilyInRoom(mirror: Locator, room: string): Promise<void> {
  await expect(mirror).toHaveAttribute("data-choreo-room", room);
  await expect(mirror).toHaveAttribute("data-family-room", room, { timeout: 30_000 });
}

test.describe("Night_Choreography in the Night_Playground", () => {
  test("the family follows the Stage_Room of each card and the Next control works at once", async ({ page }) => {
    const mirror = await openNight(page);
    await expect(mirror).toHaveAttribute("data-choreo-card", "the-warning:pass");
    await expect(mirror).toHaveAttribute("data-choreo-action", "checkRadio");
    await expectFamilyInRoom(mirror, "livingRoom");

    const next = page.locator("#night-next");
    // Card 2 stays in the living room; card 3 is upstairs in the bathroom.
    await next.click();
    await expect(page.locator("#night-card-title")).toContainText("Card 2 of 11");
    await expect(mirror).toHaveAttribute("data-choreo-action", "shineFlashlights");
    await expectFamilyInRoom(mirror, "livingRoom");
    await next.click();
    // The card text changed in the same tick; the family is still walking or has just left.
    await expect(page.locator("#night-card-title")).toContainText("Card 3 of 11");
    await expect(page.locator("#night-card-room")).toContainText("Bathroom");
    await expect(mirror).toHaveAttribute("data-choreo-action", "carryWater");
    await expectFamilyInRoom(mirror, "bathroom");
    // Next again at once, without waiting: the kitchen card.
    await next.click();
    await expect(mirror).toHaveAttribute("data-choreo-card", "dinner-in-the-dark:fail");
    await expectFamilyInRoom(mirror, "kitchen");
    await page.locator("#night-prev").click();
    await expect(mirror).toHaveAttribute("data-choreo-card", "the-taps-run-dry:pass");
    await expectFamilyInRoom(mirror, "bathroom");
  });

  test("acts out a decision question with a costume", async ({ page }) => {
    const mirror = await openNight(page, "&card=3&costume=witch&petcostume=witch-hat");
    await expect(mirror).toHaveAttribute("data-choreo-card", "dinner-in-the-dark:fail");
    await page.locator("#night-next").click();
    await expect(mirror).toHaveAttribute("data-choreo-card", "earthquake-drop-cover:correct");
    await expect(mirror).toHaveAttribute("data-choreo-action", "crouchCover");
    await expectFamilyInRoom(mirror, "livingRoom");
    await page.locator("#night-next").click();
    await expect(mirror).toHaveAttribute("data-choreo-card", "the-cold-night:pass");
    await expectFamilyInRoom(mirror, "bedroom");
  });

  test("shuffles when zombified, ends at dawn in the yard, and announces nothing", async ({ page }) => {
    const mirror = await openNight(page, "&card=8&costume=sheet-ghost");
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
    await expectFamilyInRoom(mirror, "yard");
    await page.locator("#night-next").click();
    await expect(mirror).toHaveAttribute("data-choreo-card", "lights-out:zombified");
    await expect(mirror).toHaveAttribute("data-choreo-action", "zombieShuffle");
    await expectFamilyInRoom(mirror, "livingRoom");
    await page.locator("#night-next").click();
    await expect(mirror).toHaveAttribute("data-choreo-card", "dawn:pass");
    await expect(mirror).toHaveAttribute("data-choreo-action", "celebrate");
    await expectFamilyInRoom(mirror, "yard");
    expect(await page.evaluate(() => (window as unknown as { __said: string[] }).__said)).toEqual([]);
  });
  test("under reduced motion the family is in the room right after each card and one frame is drawn", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const mirror = await openNight(page);
    await expect(mirror).toHaveAttribute("data-motion", "reduced");
    await expectFamilyInRoom(mirror, "livingRoom");
    const next = page.locator("#night-next");
    for (const [card, room] of [
      ["lights-out:pass", "livingRoom"],
      ["the-taps-run-dry:pass", "bathroom"],
      ["dinner-in-the-dark:fail", "kitchen"],
    ] as const) {
      await next.click();
      await expect(mirror).toHaveAttribute("data-choreo-card", card);
      // At once: no move time to wait for.
      await expect(mirror).toHaveAttribute("data-family-room", room);
    }
    // The frame of the last card is drawn (a slow software renderer may need a moment); then no more.
    await page.waitForTimeout(2_000);
    const frames = await mirror.getAttribute("data-frames");
    await page.waitForTimeout(2_000);
    await expect(mirror).toHaveAttribute("data-frames", frames ?? "");
  });
});
