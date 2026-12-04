import { expect, test } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// The stage status text (showtime task 3.16, Requirement 53.7): room, lights, windows and weather are
// visible text for either renderer, and the canvas never carries them.
test("the stage status states the room, lights, windows and weather", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  const status = page.getByTestId("stage-status");
  await expect(status).toBeVisible();
  await expect(status).toContainText("Lights: on");
  await expect(status).toContainText("Windows: lit");
  await expect(status).toContainText("Weather:");
  await page.getByRole("navigation", { name: "Rooms and search spots" }).getByRole("button", { name: "Garage" }).press("Enter");
  await expect(status).toContainText("Room: Garage");
});

