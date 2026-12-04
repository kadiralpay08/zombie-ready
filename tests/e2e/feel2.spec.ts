import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { startNight as startUnprepared } from "./decision-helpers.ts";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

interface Question {
  promptKey: string;
  correctOptionId: string;
  options: Array<{ id: string; textKey: string }>;
}
const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as T;
const decisions = read<Question[]>("../../src/data/decisions.json");
const text = read<Record<string, string>>("../../src/i18n/en.json");

// Game feel round 2 (lane F): damage pulse, quick-thinking tension, dawn victory.
async function startNight(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.locator(".card")).toHaveCount(1);
}

test("a night event that lowers the meter pulses the scene red and ticks the number down", async ({ page }) => {
  await startNight(page);
  const fx = page.locator("[data-testid=damage-fx]");
  await expect(fx).toHaveAttribute("aria-hidden", "true");
  expect(await fx.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  // The unprepared adult loses courage on the first cards.
  await page.click("#next-hour");
  await expect(fx).toHaveAttribute("data-pulses", /[1-9]/);
  await expect(page.locator("[data-testid=courage-candle]")).toHaveAttribute("aria-label", /Courage \d+ of 100/);
});

test("the last 3 seconds turn the timer red, and a right answer flies a +N badge to the candle", async ({ page }) => {
  test.setTimeout(60_000);
  await startNight(page);
  await page.click("#next-hour");
  await page.click("#next-hour");
  const card = page.locator(".card");
  await expect(card).toHaveAttribute("data-decision", "4");
  const timer = card.locator("[data-testid=countdown]");
  await expect(timer).not.toHaveClass(/decision__timer--tense/);
  await expect(timer).toHaveClass(/decision__timer--tense/, { timeout: 10_000 });
  await expect(card.locator("[data-testid=countdown-text]")).toHaveText(/[1-3]/);
  await page.screenshot({ path: ".playwright-mcp/lane-f/tension-1280.png" });
  // A right answer pops a "+N" badge that flies to the candle.
  const prompt = (await card.locator(".decision__prompt").textContent()) ?? "";
  const question = decisions.find((q) => text[q.promptKey] === prompt)!;
  const correct = text[question.options.find((o) => o.id === question.correctOptionId)!.textKey]!;
  await card.locator("[data-testid=decision-option]", { hasText: correct }).click();
  await expect(page.locator("[data-testid=fly-badge]")).toHaveText("+5");
  await expect(timer).not.toHaveClass(/decision__timer--tense/);
});
test("a dawn ending shows a decorative glow with motes; a dark ending shows none", async ({ page }) => {
  test.setTimeout(90_000);
  await startUnprepared(page, { adults: 2, threat: "hurricane" });
  await page.click("#skip-night");
  await expect(page.locator("[data-testid=dawn-glow]")).toHaveCount(0);
  for (const event of await page.locator("#autopsy li[data-event]").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-event") ?? ""))) {
    await page.locator(`#autopsy li[data-event="${event}"] input[type=checkbox]`).check();
  }
  const glow = page.locator("[data-testid=dawn-glow]");
  await expect(glow).toHaveCount(1);
  await expect(glow).toHaveAttribute("aria-hidden", "true");
  expect(await glow.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: ".playwright-mcp/lane-f/dawn-glow-1280.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: ".playwright-mcp/lane-f/dawn-glow-390.png" });
});
