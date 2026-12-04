import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// Decision_Card in the Night_Stage (game-feel task 9.4; Requirements 7, 2.3, 3.5, 4.4, 8.16 to 8.19).
// One unprepared adult in a hurricane: the first quick question comes at hour 4, after "Lights out".
interface Question {
  promptKey: string;
  correctOptionId: string;
  options: Array<{ id: string; textKey: string }>;
  sourceUrls: string[];
}
const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as T;
const decisions = read<Question[]>("../../src/data/decisions.json");
const text = read<Record<string, string>>("../../src/i18n/en.json");

async function reachFirstDecision(page: Page, size = { width: 1280, height: 800 }): Promise<Locator> {
  await page.setViewportSize(size);
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await page.click("#next-hour");
  await page.click("#next-hour");
  const card = page.locator(".card");
  await expect(card).toHaveAttribute("data-decision", "4");
  return card;
}

/** The catalog question the card is asking, found by its prompt text. */
async function questionOf(card: Locator) {
  const prompt = (await card.locator(".decision__prompt").textContent()) ?? "";
  const question = decisions.find((q) => text[q.promptKey] === prompt);
  expect(question, prompt).toBeDefined();
  return question!;
}

const meterOf = async (card: Locator): Promise<number> => Number(/(\d+) of 100/.exec((await card.locator(".card__numbers").innerText()) ?? "")?.[1]);

test("a card with a heading, a prompt, three options, a room and a 10 second countdown", async ({ page }) => {
  const card = await reachFirstDecision(page);
  await expect(card.locator("h3")).toBeFocused();
  await expect(card).not.toHaveAttribute("data-event", /.+/);
  await expect(card.locator("[data-testid=decision-option]")).toHaveCount(3);
  await expect(card.locator(".decision__room")).toContainText("Room:");
  await expect(card.locator("[data-testid=countdown]")).toBeVisible();
  await expect(card.locator("[data-testid=countdown-text]")).toHaveText(/^\d+ s left$/);
  await expect(page.locator("[data-testid=timeline] li").last()).toHaveAttribute("data-decision", "pending");
  await page.screenshot({ path: `.playwright-mcp/decision-pending-${page.viewportSize()!.width}.png` });
});

test("the right answer restores 5 courage, shows the real tip and every source, and Wick cheers", async ({ page }) => {
  const card = await reachFirstDecision(page);
  const question = await questionOf(card);
  const before = await meterOf(card);
  const correct = text[question.options.find((o) => o.id === question.correctOptionId)!.textKey]!;
  await card.locator("[data-testid=decision-option]", { hasText: correct }).click();
  await expect(card).toHaveAttribute("data-state", "correct");
  await expect(card.locator("[data-testid=decision-outcome]")).toHaveText("Right");
  await expect(card.locator("[data-testid=decision-restored]")).toHaveText("Courage restored: +5");
  expect(await meterOf(card)).toBe(before + 5);
  await expect(page.locator("[data-testid=courage-candle] .candle__change")).toHaveText("+5");
  await expect(card.locator(".sources a")).toHaveCount(question.sourceUrls.length);
  await expect(card.locator("h3")).toBeFocused();
  await expect(page.locator("[data-testid=avatars] .avatar").first()).toHaveAttribute("data-reaction", "cheer");
  await expect(page.getByTestId("ghost-guide")).toHaveAttribute("data-expression", "cheer");
  await expect(page.locator("[data-testid=timeline] li").last()).toHaveAttribute("data-decision", "correct");
  await expect(page.locator("[data-testid=timeline] li").last().locator(".timeline__text")).toHaveText("Right");
  await page.screenshot({ path: `.playwright-mcp/decision-correct-${page.viewportSize()!.width}.png` });
  // The next card carries the restored points: re-run with the answer (Requirements 8.16 and 8.17).
  await page.click("#next-hour");
  await expect(page.locator(".card")).toHaveAttribute("data-event", "phone-at-4");
  expect(await meterOf(page.locator(".card"))).toBe(before + 5 - 10);
});

test("a wrong answer changes nothing in the meter and shows the right move; key 1 chooses option 1", async ({ page }) => {
  const card = await reachFirstDecision(page, { width: 390, height: 760 });
  const question = await questionOf(card);
  const before = await meterOf(card);
  const first = await card.locator("[data-testid=decision-option]").first().getAttribute("data-option");
  const wrongFirst = first !== question.correctOptionId;
  await page.keyboard.press("1");
  await expect(card).toHaveAttribute("data-state", wrongFirst ? "wrong" : "correct");
  if (wrongFirst) {
    expect(await meterOf(card)).toBe(before);
    await expect(card.locator("[data-testid=decision-outcome]")).toHaveText("Wrong");
    await expect(card.locator(".decision__option--wrong")).toContainText("Your pick");
    await expect(page.locator("[data-testid=avatars] .avatar").first()).toHaveAttribute("data-reaction", "shrug");
  }
  await expect(card.locator(".decision__option--correct")).toContainText("Right answer");
  await expect(card.locator(".decision__action")).toContainText("The right move:");
  await expect(page.locator("#next-hour")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `.playwright-mcp/decision-answered-${page.viewportSize()!.width}.png` });
});

test("Next on a waiting card records no answer; the countdown ending does the same", async ({ page }) => {
  const card = await reachFirstDecision(page);
  await page.click("#next-hour");
  await expect(card).toHaveAttribute("data-state", "unanswered");
  await expect(card.locator("[data-testid=decision-outcome]")).toHaveText("No answer");
  await expect(page.locator("[data-testid=timeline] li").last()).toHaveAttribute("data-decision", "unanswered");
});

test("the countdown runs out after 10 seconds and shows the right move", async ({ page }) => {
  test.setTimeout(40_000);
  const card = await reachFirstDecision(page);
  await expect(card).toHaveAttribute("data-state", "unanswered", { timeout: 15_000 });
  await expect(card.locator("[data-testid=decision-outcome]")).toHaveText("Time is up. No answer");
  await expect(card.locator(".decision__action")).toContainText("The right move:");
  await page.screenshot({ path: `.playwright-mcp/decision-timed-out-${page.viewportSize()!.width}.png` });
});

test("with the Timer_Setting on there is no countdown and the card waits", async ({ page }) => {
  const card = await reachFirstDecision(page);
  await page.click("#stage-settings-open");
  await page.locator("#stage-settings-timer").check();
  await expect(card.locator("[data-testid=countdown]")).toBeHidden();
  await page.waitForTimeout(1500);
  await expect(card).toHaveAttribute("data-state", "pending");
});

// Review_Pass (art direction): the card before an answer, after a right and a wrong answer, and timed out,
// at both widths. Screenshots go to .playwright-mcp/, which is not committed.
for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 760 }]) {
  for (const state of ["pending", "correct", "wrong", "timed-out"] as const) {
    test(`review pass: ${state} at ${size.width} px`, async ({ page }) => {
      test.setTimeout(40_000);
      const card = await reachFirstDecision(page, size);
      const question = await questionOf(card);
      const correctText = text[question.options.find((o) => o.id === question.correctOptionId)!.textKey]!;
      if (state === "correct") await card.locator("[data-testid=decision-option]", { hasText: correctText }).click();
      if (state === "wrong") await card.locator("[data-testid=decision-option]", { hasNotText: correctText }).first().click();
      if (state === "timed-out") await expect(card).toHaveAttribute("data-state", "unanswered", { timeout: 15_000 });
      await expect(card.locator("h3")).toBeVisible();
      await expect(card).not.toHaveClass(/card--enter/);
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `.playwright-mcp/review-9-4-decision-${state}-${size.width}.png` });
    });
  }
}
