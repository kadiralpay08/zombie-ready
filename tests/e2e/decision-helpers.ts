// Shared helpers for the decision and live re-run e2e specs (game-feel tasks 9.6 and 9.7).
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

interface Question {
  promptKey: string;
  correctOptionId: string;
  options: Array<{ id: string; textKey: string }>;
}
const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as T;
const decisions = read<Question[]>("../../src/data/decisions.json");
const text = read<Record<string, string>>("../../src/i18n/en.json");

export const meterIn = (value: string): number => Number(/(\d+) of 100/.exec(value)?.[1]);

/** Open the app with an empty save, add adults, choose a Threat and start the night. Nothing is prepared. */
export async function startNight(page: Page, options: { adults: number; threat: string; size?: { width: number; height: number } }): Promise<void> {
  await page.setViewportSize(options.size ?? { width: 1280, height: 800 });
  await skipTitle(page);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  for (let i = 0; i < options.adults; i++) await addSurvivor(page, "adult");
  await chooseThreat(page, options.threat);
  await page.click("#nav-supplies");
  await page.click("#start-night");
}

/** From the Night screen: skip, apply every fix on the Result screen, then start a fresh night. */
export async function prepareEverythingAndRestart(page: Page): Promise<void> {
  await page.click("#skip-night");
  const left = page.locator("#autopsy input[type=checkbox]:not(:checked)");
  for (let n = await left.count(); n > 0; n = await left.count()) {
    await left.first().click();
    await expect(left).toHaveCount(n - 1);
  }
  await page.click("#nav-supplies");
  await page.click("#start-night");
}

/** The catalog question the pending Decision_Card asks, found by its prompt text. */
async function questionOf(card: Locator): Promise<Question> {
  const prompt = (await card.locator(".decision__prompt").textContent()) ?? "";
  const question = decisions.find((q) => text[q.promptKey] === prompt);
  expect(question, prompt).toBeDefined();
  return question as Question;
}

/** Answer the pending Decision_Card with a right or a wrong option, by mouse or by the keys 1 to 3. */
export async function answer(page: Page, how: "correct" | "wrong", via: "click" | "key"): Promise<void> {
  const card = page.locator(".card[data-decision]");
  await expect(card).toHaveAttribute("data-state", "pending");
  const question = await questionOf(card);
  const correctText = text[(question.options.find((o) => o.id === question.correctOptionId) as { textKey: string }).textKey] as string;
  const buttons = card.locator("[data-testid=decision-option]");
  const labels = await buttons.allInnerTexts();
  expect(labels).toHaveLength(3);
  const index =
    how === "correct" ? labels.findIndex((l) => l.includes(correctText)) : labels.map((l) => !l.includes(correctText)).lastIndexOf(true);
  expect(index).toBeGreaterThanOrEqual(0);
  if (via === "key") await page.keyboard.press(String(index + 1));
  else await buttons.nth(index).click();
  await expect(card).toHaveAttribute("data-state", how);
}

/** Click Next until the card with this data-event is on screen. */
export async function nextUntilEvent(page: Page, eventId: string): Promise<Locator> {
  const card = page.locator(".card");
  for (let i = 0; i < 40; i++) {
    if ((await card.getAttribute("data-event")) === eventId) return card;
    await page.click("#next-hour");
  }
  throw new Error(`Never reached the card ${eventId}`);
}

/** Click Next until the card for this Decision_Slot hour is on screen. */
export async function nextUntilDecision(page: Page, hour: number): Promise<Locator> {
  const card = page.locator(".card");
  for (let i = 0; i < 40; i++) {
    if ((await card.getAttribute("data-decision")) === String(hour)) return card;
    await page.click("#next-hour");
  }
  throw new Error(`Never reached the Decision_Card at hour ${hour}`);
}
