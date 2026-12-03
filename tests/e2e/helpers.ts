import type { Page, Request } from "@playwright/test";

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