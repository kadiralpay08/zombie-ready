import { expect, test } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// Requirement 11.1 to 11.6.
test("the whole flow works with the keyboard alone", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await page.focus("#new-name");
  await page.keyboard.type("Ana");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowDown"); // survivor type: adult
  await page.locator("#new-type").press("Enter");
  await page.focus("form button[type=submit] >> nth=0");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-survivor]")).toHaveCount(1);
  await expect(page.locator("#new-name")).toBeFocused();

  await page.focus("#nav-threat");
  await page.keyboard.press("Enter");
  await expect(page.locator("#threat-title")).toBeFocused();
  await page.focus("#threat-hurricane");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#threat-tornado")).toBeChecked();

  await page.focus("#nav-supplies");
  await page.keyboard.press("Enter");
  await page.focus("#item-radio");
  await page.keyboard.press("Space");
  await expect(page.locator("#item-radio")).toBeChecked();
  await page.focus("#start-night");
  await page.keyboard.press("Enter");
  await expect(page.locator("#night-title")).toBeFocused();
  await page.focus("#next-hour");
  await page.keyboard.press("Enter");
  // One card at a time (Requirement 1.5): the Timeline holds the played hours.
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator("[data-testid=timeline] li")).toHaveCount(2);
  await expect(page.locator(".card h3")).toBeFocused();
  await page.focus("#skip-night");
  await page.keyboard.press("Enter");
  await expect(page.locator("#result-title")).toBeFocused();
  const firstFix = page.locator("#autopsy input[type=checkbox]").first();
  await firstFix.focus();
  await page.keyboard.press("Space");
  await expect(firstFix).toBeChecked();
  await expect(page.locator("#replay-delta")).toContainText(/hours/);
});

test("every control has an accessible name and the focus ring is visible", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "child");
  await chooseThreat(page, "flood");
  await page.click("#nav-supplies");
  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, input, select, a[href]")]
      .filter((el) => !el.classList.contains("file-input"))
      .filter((el) => {
        const labelled = el.id !== "" && document.querySelector(`label[for="${el.id}"]`) !== null;
        const named = (el.getAttribute("aria-label") ?? "").trim() !== "" || (el.textContent ?? "").trim() !== "";
        return !labelled && !named;
      })
      .map((el) => el.outerHTML.slice(0, 80)),
  );
  expect(unnamed).toEqual([]);
  await page.focus("#item-radio");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  const outline = await page.locator("#item-radio").evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).toBe("solid");
});

test("status is shown as text, not color alone", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await expect(page.locator("#nav-supplies")).toBeDisabled();
  await expect(page.locator("#nav-gate")).toContainText("A threat is required");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "heatWave");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  await expect(page.locator(".card .outcome").first()).toHaveText(/PASS|FAIL/);
});

test("reduced motion removes animations and transitions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await skipTitle(page);
  await page.goto("/");
  await addSurvivor(page, "adult");
  await chooseThreat(page, "tornado");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  // The first card is an Event_Card with its one Verdict_Stamp.
  const card = page.locator(".card[data-event]");
  await expect(card).not.toHaveClass(/card--enter/);
  const timing = await card.evaluate((el) => {
    const s = getComputedStyle(el);
    const stamp = getComputedStyle(el.querySelector(".stamp")!);
    return [s.transitionDuration, stamp.animationDuration];
  });
  expect(timing.every((d) => d.split(",").every((x) => parseFloat(x) === 0))).toBe(true);
});