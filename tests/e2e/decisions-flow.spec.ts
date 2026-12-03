import { expect, test } from "@playwright/test";
import { answer, nextUntilDecision, prepareEverythingAndRestart, startNight } from "./decision-helpers.ts";

// Whole nights with Decision_Cards (game-feel task 9.6; Requirements 7.4, 7.8 to 7.12, 7.16, 22.13).
// decision-card.spec.ts covers one card in detail; these specs play the night around it.

test("a full night with a right, a wrong, a timed-out and an unanswered card", async ({ page }) => {
  test.setTimeout(90_000);
  // One adult in a hurricane, every fix applied: the night reaches all four slots (hours 4, 16, 40 and 60).
  await startNight(page, { adults: 1, threat: "hurricane" });
  await prepareEverythingAndRestart(page);

  const card = page.locator(".card");
  const timeline = page.locator("[data-testid=timeline]");
  let events = 0;
  const seen: number[] = [];
  for (let guard = 0; guard < 60; guard++) {
    const slot = await card.getAttribute("data-decision");
    if (slot === null) {
      // With a flashlight each, the Flashlight_Moment plays before Lights out: Next ends it (task 11.1).
      // The Go_Bag_Game and its report follow "Evacuation order" the same way (task 12.3): Next skips, then continues.
      if (["flashlight", "gobag", "gobag-report"].includes((await card.getAttribute("data-moment")) ?? "")) {
        await page.click("#next-hour");
        continue;
      }
      events += 1;
      await expect(card).toHaveAttribute("data-event", /.+/);
      // The last card of the night hides Next and shows the ending.
      if (!(await page.locator("#next-hour").isVisible())) break;
      await page.click("#next-hour");
      continue;
    }
    const hour = Number(slot);
    seen.push(hour);
    // A Decision_Card is a card but never an Event_Card (no data-event).
    await expect(card).not.toHaveAttribute("data-event", /.*/);
    if (hour === 4) {
      await answer(page, "correct", "click");
      await expect(card.locator("[data-testid=decision-outcome]")).toHaveText("Right");
    } else if (hour === 16) {
      // Keys 1 to 3 choose the option at that position (Requirement 7.4).
      await answer(page, "wrong", "key");
      await expect(card.locator("[data-testid=decision-outcome]")).toHaveText("Wrong");
    } else if (hour === 40) {
      await expect(card).toHaveAttribute("data-state", "unanswered", { timeout: 15_000 });
      await expect(card.locator("[data-testid=decision-outcome]")).toHaveText("Time is up. No answer");
    } else {
      await page.click("#next-hour");
      await expect(card).toHaveAttribute("data-state", "unanswered");
      await expect(card.locator("[data-testid=decision-outcome]")).toHaveText("No answer");
    }
    await page.click("#next-hour");
  }
  expect(seen).toEqual([4, 16, 40, 60]);
  await expect(page.locator("#see-result")).toBeVisible();

  // The Timeline lists the four answers by their text, and no decision is counted as an Event.
  await expect(timeline.locator("li[data-decision]")).toHaveCount(4);
  const states = await timeline.locator("li[data-decision]").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-decision")));
  expect(states).toEqual(["correct", "wrong", "unanswered", "unanswered"]);
  await expect(timeline.locator("li[data-event]")).toHaveCount(events);
  await expect(timeline.locator("li")).toHaveCount(events + 4);

  // The Result is Dawn; the family was never short of meter, so no answer could add anything.
  await page.click("#see-result");
  await expect(page.locator("#result-headline")).toHaveText("You saw dawn on day 3");
  await expect(page.locator("[data-testid=final-meter]")).toHaveText("Survival meter at the end: 100 of 100");
  await expect(page.locator("[data-testid=quick-thinking-gain]")).toHaveText(/Quick thinking gain: \+0 hours/);
  await page.screenshot({ path: ".playwright-mcp/result-gain-none-1280.png" });
});

test("skipping the night records every open slot as unanswered and keeps the earlier answers", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await nextUntilDecision(page, 4);
  await answer(page, "correct", "click");
  await page.click("#skip-night");
  // One right answer at hour 4 moves the end of the night from hour 14 to hour 18; nothing else changed.
  await expect(page.locator("#result-headline")).toHaveText("Your family survived 18 of 72 hours");
  await expect(page.locator("[data-testid=quick-thinking-gain]")).toHaveText(/Quick thinking gain: \+4 hours/);
  await page.screenshot({ path: ".playwright-mcp/result-gain-hours-1280.png" });
});

test("skipping with no answer given shows the same result as the Survival_Clock and +0 hours", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await page.click("#skip-night");
  await expect(page.locator("#result-headline")).toHaveText("Your family survived 14 of 72 hours");
  await expect(page.locator("[data-testid=quick-thinking-gain]")).toHaveText(/Quick thinking gain: \+0 hours/);
  await page.click("#nav-supplies");
  await expect(page.locator("#clock-value")).toHaveText("Your family would last 14 of 72 hours");
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("shows no countdown, waits for the answer and still takes the keys 1 to 3", async ({ page }) => {
    await startNight(page, { adults: 1, threat: "hurricane" });
    const card = await nextUntilDecision(page, 4);
    await expect(card.locator("[data-testid=countdown]")).toBeHidden();
    await page.waitForTimeout(1500);
    await expect(card).toHaveAttribute("data-state", "pending");
    await page.click("#stage-settings-open");
    await expect(page.locator("#stage-settings-timer")).toBeChecked();
    await expect(page.locator("#stage-settings-timer")).toBeDisabled();
    await page.keyboard.press("Escape");
    await answer(page, "wrong", "key");
    await expect(card.locator("[data-testid=decision-outcome]")).toHaveText("Wrong");
  });
});

test("the Timer_Setting removes the countdown and the card waits for any key", async ({ page }) => {
  await startNight(page, { adults: 1, threat: "hurricane" });
  await page.click("#stage-settings-open");
  await page.locator("#stage-settings-timer").check();
  await page.keyboard.press("Escape");
  const card = await nextUntilDecision(page, 4);
  await expect(card.locator("[data-testid=countdown]")).toBeHidden();
  await page.waitForTimeout(1500);
  await expect(card).toHaveAttribute("data-state", "pending");
  await answer(page, "correct", "key");
});
