import type { BrowserContext, Page, Request } from "@playwright/test";

/** Hosts other than the app's own origin that may receive requests. Empty in Phase 1. */
export const ALLOWED_HOSTS: readonly string[] = [];

/** Record every request the page makes to another origin that is not allowed. */
export function watchOutbound(page: Page, baseURL: string): string[] {
  const own = new URL(baseURL).host;
  const outbound: string[] = [];
  page.on("request", (req: Request) => {
    const url = new URL(req.url());
    if (url.protocol === "data:" || url.protocol === "blob:") return;
    if (url.host === own || ALLOWED_HOSTS.includes(url.host)) return;
    outbound.push(req.url());
  });
  return outbound;
}

export async function addSurvivor(page: Page, type: string, name = ""): Promise<void> {
  if (name !== "") await page.fill("#new-name", name);
  await page.selectOption("#new-type", type);
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
}

export async function addPet(page: Page, type: string): Promise<void> {
  await page.selectOption("#new-pet-type", type);
  await page.getByRole("button", { name: "Add", exact: true }).nth(1).click();
}

export async function chooseThreat(page: Page, threat: string): Promise<void> {
  await page.click("#nav-threat");
  await page.check(`#threat-${threat}`);
}
// Supplies_Hunt helpers (showtime task 5.13). Additions only.

/** Open the hunt from the nav and choose a mode ("real" is Real_House_Mode, "wick" is Wicks_House_Mode). */
export async function startHunt(page: Page, mode: "real" | "wick" = "real"): Promise<void> {
  await page.click("#nav-hunt");
  await page.click(mode === "real" ? "#hunt-mode-real" : "#hunt-mode-wick");
}

/** Open a Search_Spot card, going to its room first when the room is given. */
export async function openSpot(page: Page, spot: string, room?: string): Promise<void> {
  await openRoomsPanel(page);
  if (room !== undefined) await page.click(`#hunt-room-${room}`);
  await page.click(`#hunt-spot-${spot}`);
}

/** "Rooms & spots" starts closed on a phone. Open it so its room and spot buttons can be clicked; a no-op when it is open. */
export async function openRoomsPanel(page: Page): Promise<void> {
  const panel = page.locator("#hunt-rooms-panel");
  if ((await panel.count()) === 0) return;
  const open = await panel.evaluate((el) => (el as HTMLDetailsElement).open);
  if (!open) await page.click(".hunt-rooms-panel__title");
}

/** Answer one item in the open spot card: "found" (with a count for counted items), "missing" or "unsure". */
export async function answerItem(page: Page, itemId: string, answer: "found" | "missing" | "unsure", count?: string): Promise<void> {
  await page.locator(`#hunt-${itemId}-${answer}`).check();
  if (count !== undefined) await page.fill(`#hunt-count-${itemId}`, count);
}

/** Finish Real_House_Mode: unanswered items become Not sure and the Family_Meeting opens. */
export async function finishHunt(page: Page): Promise<void> {
  await page.click("#hunt-finish");
  // "Hunt complete" results card first (feel round 2), then the Family_Meeting.
  await page.click("#hunt-complete-continue");
}

/** Open the Quick_List, the one-page supplies list. */
export async function openQuickList(page: Page): Promise<void> {
  await page.click("#nav-supplies");
}

/** Mark the Title_Screen as seen in this browser session, so a page opens on the household form (task 4.7). Call before the first goto. */
export async function skipTitle(target: Page | BrowserContext): Promise<void> {
  await target.addInitScript(() => {
    try {
      window.sessionStorage.setItem("zombie-ready:title-seen", "1");
    } catch {
      // Storage blocked: the spec runs without it.
    }
  });
}
