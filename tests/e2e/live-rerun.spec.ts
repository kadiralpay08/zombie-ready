import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answer, meterIn, nextUntilDecision, startNight } from "./decision-helpers.ts";

// The Night_Stage re-runs the engine after every Decision_Answer (game-feel task 9.7; Requirements
// 1.11, 7.15, 8.3, 8.7, 8.8, 8.16, 8.17, 8.20, 22.13, 22.18, 22.19).
//
// Fixture: two adults, nothing prepared, hurricane. The Baseline_Run is zombified at hour 14 ("The taps
// run dry"). One right answer at the hour-4 slot (+5 courage) moves the end to hour 18 ("A cut while
// barricading"). Found by searching every Threat with 1 to 4 people (a quick script, not kept): hurricane,
// flood, wildfire, earthquake, winter storm and power outage all behave like this for 2 or more adults.

/** What the next Event_Card after the hour-4 slot shows, after answering that slot in the given way. */
async function cardAfterSlot(page: Page, how: "correct" | "wrong" | "none") {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await nextUntilDecision(page, 4);
  if (how === "none") await page.click("#next-hour");
  else await answer(page, how, "click");
  await page.click("#next-hour");
  const card = page.locator(".card[data-event]");
  await expect(card).toBeVisible();
  const numbers = (await card.locator(".card__numbers").innerText()).replace(/\s+/g, " ");
  return {
    event: await card.getAttribute("data-event"),
    outcome: await card.getAttribute("data-outcome"),
    title: await card.locator("h3").innerText(),
    hour: await card.locator(".card__hour").innerText(),
    damage: /Damage: (\d+)/.exec(numbers)?.[1],
    meter: meterIn(numbers),
    candle: meterIn((await page.getByTestId("courage-candle").getAttribute("aria-label")) ?? ""),
  };
}

test("a right answer lifts the next card and the candle by 5, and nothing else on the card changes", async ({ page }) => {
  const right = await cardAfterSlot(page, "correct");
  const wrong = await cardAfterSlot(page, "wrong");
  const skipped = await cardAfterSlot(page, "none");
  expect(right.event).toBe("phone-at-4");
  expect(right.meter).toBe(wrong.meter + 5);
  expect(right.meter).toBe(skipped.meter + 5);
  expect(right.candle).toBe(right.meter);
  expect(wrong.candle).toBe(wrong.meter);
  expect(skipped.candle).toBe(skipped.meter);
  // Every other value on the card is the same.
  const rest = ({ meter: _m, candle: _c, ...others }: typeof right) => others;
  expect(rest(right)).toEqual(rest(wrong));
  expect(rest(right)).toEqual(rest(skipped));
});

test("a bonus that carries the family past the baseline death hour keeps the night going", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  const timeline = page.locator("[data-testid=timeline]");
  const zombified = timeline.locator(".timeline__text--zombified");
  await nextUntilDecision(page, 4);
  await answer(page, "correct", "click");

  // Play on, answering every later slot right too, and stop at the card the night ends on.
  const card = page.locator(".card");
  const hours: number[] = [];
  for (let guard = 0; guard < 40; guard++) {
    if ((await card.getAttribute("data-decision")) !== null && (await card.getAttribute("data-state")) === "pending") {
      await answer(page, "correct", "click");
    }
    const eventId = await card.getAttribute("data-event");
    if (eventId !== null) {
      hours.push(Number((await card.locator(".card__hour").innerText()).replace(/\D/g, "")));
      if (!(await page.locator("#next-hour").isVisible())) break;
      // Baseline death hour is 14: the Night must still be running, with no Zombified node, no ending, no zombie avatars.
      if (hours[hours.length - 1] === 14) {
        await expect(card).toHaveAttribute("data-event", "the-taps-run-dry");
        await expect(card).toHaveAttribute("data-outcome", "fail");
        // The meter is above 0, so the one Verdict_Stamp reads FAIL, never ZOMBIFIED.
        await expect(card.locator("[data-testid=card-verdict]")).toHaveAttribute("data-verdict", "fail");
        await expect(card.locator("[data-testid=card-verdict]")).toHaveText(/FAIL/);
        await expect(zombified).toHaveCount(0);
        await expect(page.locator("#see-result")).toHaveCount(0);
        await expect(page.locator("[data-testid=avatars] .avatar").first()).not.toHaveAttribute("data-reaction", "zombified");
      }
    }
    await page.click("#next-hour");
  }

  // The family now ends at hour 18, the hour the Current_Run gives. The only Zombified node is there.
  expect(hours).toContain(14);
  expect(hours[hours.length - 1]).toBe(18);
  await expect(page.locator("#next-hour")).toBeHidden();
  await expect(zombified).toHaveCount(1);
  await expect(timeline.locator("li[data-event]").last()).toHaveAttribute("aria-label", /^Hour 18, .*Zombified\.$/);
  await expect(page.locator("#night-outcome")).toHaveText("Your family was zombified at hour 18.");
  await expect(page.locator("[data-testid=avatars] .avatar").first()).toHaveAttribute("data-reaction", "zombified");

  // The Result screen matches the Current_Run, and the bonus shows as the gain over the Baseline_Run (14 hours).
  await page.click("#see-result");
  await expect(page.locator("#result-headline")).toHaveText("Your family survived 18 of 72 hours");
  await expect(page.locator("[data-testid=quick-thinking-gain]")).toHaveText(/Quick thinking gain: \+4 hours/);
  await page.screenshot({ path: `.playwright-mcp/result-gain-hours-${page.viewportSize()!.width}.png` });
});

test("without answers the same night is zombified at hour 14 and shows the Zombified node there", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  const card = page.locator(".card");
  for (let guard = 0; guard < 40 && (await page.locator("#next-hour").isVisible()); guard++) await page.click("#next-hour");
  await expect(card).toHaveAttribute("data-event", "the-taps-run-dry");
  await expect(page.locator("[data-testid=timeline] .timeline__text--zombified")).toHaveCount(1);
  await expect(page.locator("#night-outcome")).toHaveText("Your family was zombified at hour 14.");
});

test("a Replay applies the answers given tonight and the change counts them", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await nextUntilDecision(page, 4);
  await answer(page, "correct", "click");
  await page.click("#skip-night");
  await expect(page.locator("#result-headline")).toHaveText("Your family survived 18 of 72 hours");
  // The list still has "The taps run dry" at hour 14: the Final_Run reaches past it, so it is not labelled "later".
  await expect(page.locator('#autopsy li[data-event="the-taps-run-dry"] .later')).toHaveCount(0);
  await page.locator('#autopsy li[data-event="the-taps-run-dry"] input').check();
  // The fixed night still includes the answer: 18 hours before, more after. The change is between runs with the answer.
  await expect(page.locator("#replay-delta")).toHaveText(/^Replay: \+\d+ hours$/);
  const headline = (await page.locator("#result-headline").innerText()).match(/\d+ of 72|dawn/);
  expect(headline).not.toBeNull();
  // Un-checking goes back to the 18 hours of the answered night, not to the 14 of the baseline.
  await page.locator('#autopsy li[data-event="the-taps-run-dry"] input').uncheck();
  await expect(page.locator("#result-headline")).toHaveText("Your family survived 18 of 72 hours");
  await expect(page.locator("#replay-delta")).toHaveText(/^Replay: -\d+ hours$/);
});

// Review_Pass (art direction): the Result screen with a gain and with +0, at both widths. Screenshots go to
// .playwright-mcp/, which is not committed. Also checks there is no horizontal scroll.
for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 760 }]) {
  for (const state of ["hours", "none"] as const) {
    test(`review pass: result with gain ${state} at ${size.width} px`, async ({ page }) => {
      await startNight(page, { adults: 2, threat: "hurricane", size });
      if (state === "hours") {
        await nextUntilDecision(page, 4);
        await answer(page, "correct", "click");
      }
      await page.click("#skip-night");
      const gain = page.locator("[data-testid=quick-thinking-gain]");
      await expect(gain).toHaveText(state === "hours" ? /\+4 hours/ : /\+0 hours/);
      await expect(gain).toBeVisible();
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `.playwright-mcp/review-9-5-result-gain-${state}-${size.width}.png`, fullPage: true });
    });
  }
}
