import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { addPet, addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

async function balanceFamily(page: Page): Promise<void> {
  await addSurvivor(page, "adult", "Ana");
  await addSurvivor(page, "adult", "Ben");
  await addSurvivor(page, "child");
  await addSurvivor(page, "child");
  await addPet(page, "dog");
}

/**
 * Play the night one card at a time and return each Event_Card's Verdict_Stamp (pass, fail or zombified).
 * Decision_Cards, the Flashlight_Moment and the Go_Bag_Game have no stamp: Next skips them (Requirement 4).
 */
async function playWholeNightVerdicts(page: Page): Promise<string[]> {
  const verdicts: string[] = [];
  const card = page.locator(".card");
  for (;;) {
    const moment = (await card.getAttribute("data-moment")) ?? "";
    if (moment.startsWith("gobag") || moment === "flashlight" || (await card.getAttribute("data-decision")) !== null) {
      await page.click("#next-hour");
      continue;
    }
    verdicts.push((await page.locator("[data-testid=card-verdict]").getAttribute("data-verdict")) ?? "");
    if (!(await page.locator("#next-hour").isVisible())) return verdicts;
    await page.click("#next-hour");
  }
}

// 11.1 (Requirements 3.2 to 3.6, 1.7, 2.8, 2.10)
test("screens come in order and lock until a threat and a survivor exist", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  const steps = await page.locator(".steps button").allTextContents();
  expect(steps).toEqual(["1. Household", "Supplies hunt", "2. Threat", "3. Supplies & Plan", "4. The Night", "5. Autopsy", "6. Field Manual"]);
  for (const id of ["hunt", "supplies", "night", "result"]) await expect(page.locator(`#nav-${id}`)).toBeDisabled();
  await expect(page.locator("#nav-gate")).toContainText("A threat is required");
  await expect(page.locator("#nav-gate")).toContainText("At least one survivor is required");

  await chooseThreat(page, "powerOutage");
  await expect(page.locator("#nav-supplies")).toBeDisabled();
  await expect(page.locator("#nav-night")).toBeDisabled();

  await page.click("#nav-household");
  await addSurvivor(page, "adult");
  await expect(page.locator("#nav-supplies")).toBeEnabled();
  await expect(page.locator("#nav-hunt")).toBeEnabled();
  await expect(page.locator("#nav-night")).toBeEnabled();
  await expect(page.locator("#nav-gate")).toBeHidden();

  // The clock uses the chosen threat's modifiers: a tornado doubles the warning's damage.
  await page.click("#nav-supplies");
  await expect(page.locator("#clock-value")).toHaveText("Your family would last 30 of 72 hours");
  await chooseThreat(page, "tornado");
  await page.click("#nav-supplies");
  await expect(page.locator("#clock-value")).toHaveText("Your family would last 18 of 72 hours");

  // A saved state without a threat opens on Household with Supplies locked. Wait for the
  // app's own debounced save (at most 1 second) so it does not overwrite the edit on reload.
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("zombie-ready:state")!);
    localStorage.setItem("zombie-ready:state", JSON.stringify({ ...raw, threat: null }));
  });
  await page.reload();
  await expect(page.locator("#household-title")).toBeVisible();
  // The hunt and the supplies are open with a survivor; the night needs the threat (task 5.13).
  await expect(page.locator("#nav-supplies")).toBeEnabled();
  await expect(page.locator("#nav-night")).toBeDisabled();
});

// 11.2 (Requirements 13.13, 13.16)
test("an unprepared family is zombified, and later events appear only in the autopsy", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await balanceFamily(page);
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  const verdicts = await playWholeNightVerdicts(page);
  await expect(page.locator("#night-outcome")).toHaveText("Your family was zombified at hour 14.");
  // The Timeline keeps every card played; the stage shows only the current one.
  const shown = await page.locator("[data-testid=timeline] li[data-event]").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-event")));
  expect(shown.at(-1)).toBe("the-taps-run-dry");
  expect(shown).not.toContain("evacuation-order");
  // Every card but the last is stamped PASS or FAIL; the card where the meter hits 0 is stamped ZOMBIFIED.
  expect(verdicts.at(-1)).toBe("zombified");
  expect(verdicts.slice(0, -1).every((v) => v === "pass" || v === "fail")).toBe(true);

  await page.click("#see-result");
  await expect(page.locator("#result-headline")).toHaveText("Your family survived 14 of 72 hours");
  const later = page.locator("#autopsy li", { has: page.locator(".later") });
  await expect(later.filter({ hasText: "Evacuation order" })).toHaveCount(1);
  for (const event of await later.evaluateAll((rows) => rows.map((r) => r.getAttribute("data-event")))) {
    expect(shown).not.toContain(event);
  }
  await expect(page.locator('#autopsy li[data-event="the-taps-run-dry"] .later')).toHaveCount(0);
  await expect(page.locator('#autopsy li[data-event="the-taps-run-dry"]')).toContainText("Water: 12 gallons, 1 gallon per person per day for 3 days");
});

// 11.3 (Requirements 13.14, 5.2, 6.3)
test("fixing everything in the autopsy gets the family to dawn", async ({ page }) => {
  // A whole night plus the go-bag game and report steps (task 12.3) runs close to the 30 s default.
  test.setTimeout(90_000);
  await skipTitle(page);
  await page.goto("/");
  await balanceFamily(page);
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await page.click("#skip-night");
  await page.locator('#autopsy li[data-event="the-taps-run-dry"] input').check();
  await expect(page.locator("#replay-delta")).toHaveText(/^Replay: \+\d+ hours$/);
  const boxes = page.locator("#autopsy input[type=checkbox]:not(:checked)");
  // Checking a fix re-renders the list, so click and wait for the count to drop.
  for (let left = await boxes.count(); left > 0; left--) {
    await boxes.first().click();
    await expect(boxes).toHaveCount(left - 1);
  }
  await expect(page.locator("#result-headline")).toHaveText("You saw dawn on day 3");
  await page.click("#nav-supplies");
  await expect(page.locator("#clock-value")).toHaveText("Your family would see dawn on day 3");
  await page.click("#start-night");
  expect(new Set(await playWholeNightVerdicts(page))).toEqual(new Set(["pass"]));
  await page.click("#see-result");
  await expect(page.locator("#autopsy")).toContainText("No causes of death were found.");
});

// 11.4 (Requirements 13.15, 7.3, 7.5, 7.6)
for (const size of [1, 3, 5]) {
  test(`the print view has one wallet card for each of ${size} survivors`, async ({ page }) => {
    await skipTitle(page);
    await page.goto("/");
    for (let i = 0; i < size; i++) await addSurvivor(page, i === 0 ? "adult" : "child", i === 0 ? "Ana" : "");
    await addPet(page, "cat");
    await page.click("#nav-manual");
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("[data-testid=wallet-card]")).toHaveCount(size);
    for (const card of await page.locator("[data-testid=wallet-card]").all()) await expect(card).toBeVisible();
    await expect(page.locator("#print-manual")).toBeHidden();
    await expect(page.locator(".steps")).toBeHidden();
    await expect(page.locator(".manual-plan .notice")).toBeVisible();
    const colors = await page.locator("#manual-body").evaluate((el) => [getComputedStyle(document.body).backgroundColor, getComputedStyle(el).color]);
    expect(colors).toEqual(["rgb(255, 255, 255)", "rgb(0, 0, 0)"]);
  });
}
// Found while using the app through Playwright MCP: typing into a count field that shows "0"
// used to give "30" or "03". Clicking or tabbing in now selects the value, so typing replaces it.
test("typing a count replaces the 0 that is shown", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "powerOutage");
  await page.click("#nav-supplies");
  await page.click("#item-water");
  await page.keyboard.type("3");
  await expect(page.locator("#item-water")).toHaveValue("3");
  await page.focus("#item-flashlights");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.type("1");
  await expect(page.locator("#item-flashlights")).toHaveValue("1");
});