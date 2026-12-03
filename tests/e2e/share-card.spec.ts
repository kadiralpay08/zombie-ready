import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { startNight } from "./decision-helpers.ts";
import { watchOutbound } from "./helpers.ts";

// The Share_Card (game-feel task 15.2; Requirements 13.1, 13.4, 13.5, 13.6, 22.13).

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

test("the share image is a 1200 by 630 PNG made by keyboard, with a text alternative and no outside requests", async ({ page, baseURL }) => {
  const outbound = watchOutbound(page, baseURL ?? "http://localhost:4173");
  await startNight(page, { adults: 2, threat: "hurricane" });
  await page.click("#skip-night");
  await expect(page.locator("#result-headline")).toContainText("survived 14 of 72 hours");

  // Keyboard only: focus the control by name and press Enter.
  const button = page.getByRole("button", { name: "Make share image" });
  await button.focus();
  const started = Date.now();
  await page.keyboard.press("Enter");
  const preview = page.getByTestId("share-preview");
  await expect(preview).toBeVisible();
  expect(Date.now() - started).toBeLessThan(2000);

  // Text alternative: hours, stars and Threat.
  const alt = (await preview.getAttribute("alt")) ?? "";
  expect(alt).toContain("14 of 72 hours");
  expect(alt).toContain("0 of 3 stars");
  expect(alt).toContain("Hurricane");
  await expect(page.getByTestId("share")).toContainText("Your share image is ready");

  // The image itself decodes at 1200 by 630.
  await expect.poll(() => preview.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([1200, 630]);

  // The download link gives a real PNG.
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download the image (PNG)" }).click()]);
  expect(download.suggestedFilename()).toBe("zombie-ready-result.png");
  const bytes = readFileSync((await download.path()) ?? "");
  expect([...bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);

  expect(outbound).toEqual([]);
});

test("a dawn result makes a card whose text alternative says Dawn and the stars", async ({ page }) => {
  await startNight(page, { adults: 2, threat: "flood" });
  await page.click("#skip-night");
  for (const box of await page.locator("#autopsy input[type=checkbox]").all()) await box.check();
  await expect(page.locator("#result-headline")).toHaveText("You saw dawn on day 3");
  await page.getByTestId("share-make").click();
  await expect(page.getByTestId("share-preview")).toBeVisible();
  const alt = (await page.getByTestId("share-preview").getAttribute("alt")) ?? "";
  expect(alt).toContain("You saw dawn on day 3");
  expect(alt).toContain("3 of 3 stars");
  expect(alt).toContain("Flood");
});

test("when the browser cannot make the image, a text message appears and the result stays as it was", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.toBlob = function (callback: BlobCallback): void {
      callback(null);
    };
  });
  await startNight(page, { adults: 2, threat: "hurricane" });
  await page.click("#skip-night");
  const before = await page.locator("#result-headline").textContent();
  await page.getByTestId("share-make").click();
  await expect(page.getByTestId("share-error")).toContainText("could not be created");
  await expect(page.getByTestId("share-error")).toHaveAttribute("role", "alert");
  await expect(page.getByTestId("share-preview")).toBeHidden();
  await expect(page.locator("#result-headline")).toHaveText(before ?? "");
});
