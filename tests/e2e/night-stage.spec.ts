import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// Night_Stage and Timeline (game-feel Requirements 1 and 2). An unprepared adult in a hurricane
// is zombified at the hiss-in-the-kitchen card (hour 30), so the night has a known shape.
async function startNight(page: Page, size = { width: 1280, height: 800 }): Promise<void> {
  await page.setViewportSize(size);
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.locator(".card")).toHaveCount(1);
}

const nodes = (page: Page) => page.locator("[data-testid=timeline] li");

test("the stage fills the viewport and its scene is decorative", async ({ page }) => {
  for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    await startNight(page, size);
    const box = await page.locator("#night-stage").boundingBox();
    // The night sits between the app bar (top) and the Unofficial_Notice footer (bottom), so both stay clear (lane F round 3).
    const bar = await page.locator(".hud-bar").boundingBox();
    const footer = await page.locator(".hud-notice").boundingBox();
    expect(box).toMatchObject({ x: 0, width: size.width });
    expect(Math.abs(box!.y - (bar!.y + bar!.height))).toBeLessThanOrEqual(1);
    expect(Math.abs(box!.y + box!.height - footer!.y)).toBeLessThanOrEqual(1);
    const scene = page.locator(".simple-stage__scene");
    await expect(scene).toHaveAttribute("aria-hidden", "true");
    expect(await scene.locator("svg").count()).toBe(8);
    expect(await scene.locator("svg[aria-hidden=true]").count()).toBe(8);
    expect(await scene.locator("title, text").count()).toBe(0);
  }
});

test("only the current card is shown, and the stage moves to its room", async ({ page }) => {
  await startNight(page);
  await expect(page.locator(".card")).toHaveAttribute("data-event", "the-warning");
  await expect(page.locator("#night-stage")).toHaveAttribute("data-room", "livingRoom");
  await page.click("#next-hour");
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator(".card")).toHaveAttribute("data-event", "lights-out");
  // A hurricane night asks its first quick question at hour 4 (task 9.4): Next records "no answer",
  // and the next Next moves on. The Decision_Card has no data-event.
  await page.click("#next-hour");
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator(".card")).toHaveAttribute("data-decision", "4");
  await expect(page.locator(".card")).not.toHaveAttribute("data-event", /.+/);
  await page.click("#next-hour");
  await page.click("#next-hour");
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator(".card")).toHaveAttribute("data-event", "phone-at-4");
  await expect(page.locator("#night-stage")).toHaveAttribute("data-room", "bedroom");
  await expect(page.locator("[data-testid=stage-room]")).toHaveText("Room: Bedroom");
});

test("the card heading takes focus and Next and skip stay in place", async ({ page }) => {
  await startNight(page);
  const next = await page.locator("#next-hour").boundingBox();
  const skip = await page.locator("#skip-night").boundingBox();
  for (let i = 0; i < 3; i++) {
    await page.click("#next-hour");
    await expect(page.locator(".card h3")).toBeFocused();
    expect(await page.locator("#next-hour").boundingBox()).toEqual(next);
    expect(await page.locator("#skip-night").boundingBox()).toEqual(skip);
  }
});

test("Enter and Space on the heading advance once, and auto-repeat is ignored", async ({ page }) => {
  await startNight(page);
  await page.click("#next-hour");
  await expect(nodes(page)).toHaveCount(2);
  await page.keyboard.press("Enter");
  await expect(nodes(page)).toHaveCount(3);
  // Node 3 is the hour-4 Decision_Card (task 9.4): Space on its heading records "no answer" and
  // reveals it, so the count stays at 3; the next key press then moves on.
  await page.keyboard.press("Space");
  await expect(nodes(page)).toHaveCount(3);
  await page.keyboard.press("Space");
  await expect(nodes(page)).toHaveCount(4);
  // Holding a key sends repeats: only the first one counts.
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(nodes(page)).toHaveCount(5);
  await expect(page.locator(".card")).toHaveCount(1);
});

test("Enter and Space on the stage itself advance", async ({ page }) => {
  await startNight(page);
  await page.locator("#night-stage").focus();
  await page.keyboard.press("Enter");
  await expect(nodes(page)).toHaveCount(2);
});

test("other focused controls keep their own Enter and Space", async ({ page }) => {
  await startNight(page);
  const prevented = await page.evaluate(() => {
    const out: boolean[] = [];
    for (const selector of ["#skip-night", ".sources a"]) {
      const el = document.querySelector(selector) as HTMLElement;
      for (const key of ["Enter", " "]) {
        const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
        el.dispatchEvent(event);
        out.push(event.defaultPrevented);
      }
    }
    return out;
  });
  expect(prevented).toEqual([false, false, false, false]);
  await expect(nodes(page)).toHaveCount(1);
});

for (const width of [390, 320]) {
  test(`no horizontal scroll at ${width} px and body text stays readable`, async ({ page }) => {
    await startNight(page, { width, height: 700 });
    for (let i = 0; i < 4; i++) {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const stage = await page.locator("#night-stage").evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(stage).toBeLessThanOrEqual(0);
      const size = await page.locator(".card .story").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(size).toBeGreaterThanOrEqual(16);
      await page.click("#next-hour");
    }
  });
}

test("the Timeline shows outcome text, icons, attributes and the current step", async ({ page }) => {
  await startNight(page, { width: 390, height: 760 });
  await page.click("#next-hour");
  await page.click("#next-hour");
  await expect(nodes(page)).toHaveCount(3);
  await expect(page.locator("[data-testid=timeline-hour]")).toHaveText(/^Hour \d+ of 72$/);
  const first = nodes(page).first();
  await expect(first).toHaveAttribute("data-event", "the-warning");
  await expect(first).toHaveAttribute("data-outcome", /^(pass|fail)$/);
  await expect(first).toHaveAttribute("aria-label", /^Hour 0, The warning: (PASS|FAIL)$/);
  await expect(first.locator(".timeline__text")).toHaveText(/^(PASS|FAIL)$/);
  expect(await first.locator("svg").count()).toBe(1);
  await expect(page.locator("[data-testid=timeline] [aria-current=step]")).toHaveCount(1);
  const current = nodes(page).last();
  await expect(current).toHaveAttribute("aria-current", "step");
  await expect(current.locator(".timeline__now")).toBeVisible();
  await expect(current.locator(".timeline__text")).toBeVisible();
  for (const box of await nodes(page).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))) {
    expect(box).toBeGreaterThanOrEqual(12);
  }
});

test("a zombified night ends the Timeline with a Zombified node and nothing after it", async ({ page }) => {
  await startNight(page);
  while (await page.locator("#next-hour").isVisible()) await page.click("#next-hour");
  await expect(page.locator("#night-outcome")).toContainText("zombified");
  const last = nodes(page).last();
  await expect(last).toHaveAttribute("data-event", "hiss-in-the-kitchen");
  await expect(last.locator(".timeline__text--zombified")).toHaveText("Zombified");
  await expect(last).toHaveAttribute("aria-label", /Zombified\.$/);
  await expect(page.locator("[data-testid=timeline] .timeline__text--zombified")).toHaveCount(1);
  const events = await nodes(page).evaluateAll((els) => els.map((el) => el.getAttribute("data-event")));
  expect(events.at(-1)).toBe("hiss-in-the-kitchen");
  expect(events).not.toContain("evacuation-order");
  await expect(page.locator("[data-testid=timeline-hour]")).toHaveText("Hour 30 of 72");
});
