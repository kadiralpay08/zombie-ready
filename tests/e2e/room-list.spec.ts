import { expect, test } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "./helpers.ts";

// The DOM room list of the HouseView (showtime task 3.13, Requirement 53.2): real buttons with names,
// reachable by keyboard, that bring the room into focus for both renderers.
test("the room list buttons focus a room and announce it", async ({ page }) => {
  await skipTitle(page);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await addSurvivor(page, "adult");
  await chooseThreat(page, "hurricane");
  await page.click("#nav-supplies");
  await page.click("#start-night");
  const mirror = page.locator("#scene-mirror");
  const list = page.getByRole("navigation", { name: "Rooms and search spots" });
  await expect(list.getByRole("button")).toHaveCount(8);
  await expect(list.getByRole("button", { name: "Garage" })).toHaveAttribute("data-room", "garage");
  await list.getByRole("button", { name: "Garage" }).focus();
  await page.keyboard.press("Enter");
  await expect(mirror).toHaveAttribute("data-room", "garage");
  await expect(list.getByRole("button", { name: "Garage" })).toHaveAttribute("aria-current", "true");
});
