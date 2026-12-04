import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { addSurvivor } from "./helpers.ts";

// The live site gets a "Powered by Netlify" badge: a fixed 197 x 64 iframe in the bottom-right corner. The app must keep
// every control out of that corner by layout alone. This spec injects a stand-in of the same size and position; the app never looks for it.
const SIZES = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
];

async function injectBadge(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const add = (): void => {
      if (document.getElementById("nl-badge-stand-in") !== null || document.body === null) return;
      const badge = document.createElement("div");
      badge.id = "nl-badge-stand-in";
      badge.setAttribute("style", "position:fixed;bottom:0;right:0;width:197px;height:64px;z-index:2147483645;background:#fff;");
      document.body.appendChild(badge);
    };
    document.addEventListener("DOMContentLoaded", add);
    window.addEventListener("load", add);
    new MutationObserver(add).observe(document, { childList: true, subtree: true });
  });
}

/** Every visible, enabled control outside a scrolling container must be hit-testable at its center; scrolled panels are scrolled to the bottom first. */
async function expectControlsReachable(page: Page, label: string): Promise<void> {
  const bad = await page.evaluate(() => {
    const SELECTOR = "button, a[href], input, select, textarea, summary, [role=button]";
    const isScroller = (el: Element): boolean => {
      const s = getComputedStyle(el);
      return /(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1;
    };
    const scrollers = Array.from(document.querySelectorAll("*")).filter(isScroller);
    for (const el of scrollers) el.scrollTop = el.scrollHeight;
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(SELECTOR))) {
      if ((el as HTMLButtonElement).disabled) continue;
      if (el.closest("[hidden], [inert], [aria-hidden=true]") !== null) continue;
      // Controls inside the scene layer (the Simple stage's room tiles) are scene art, not HUD.
      if (el.closest(".game-scene") !== null) continue;
      // The bar's step pills scroll sideways by themselves, and a closed <details> hides its content.
      if (el.closest(".steps") !== null || el.closest("details:not([open])") !== null) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      // Controls inside a scroller that cannot show them (clipped) are the scroller's business; the ones scrolled into view are tested.
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      // A visually hidden radio or checkbox is operated through its label.
      if (r.width <= 1 || (style.opacity === "0" && el.tagName === "INPUT")) continue;
      // A control scrolled out of its own scrolling panel is not on screen.
      let clipped = false;
      for (let p = el.parentElement; p !== null; p = p.parentElement) {
        if (!scrollers.includes(p)) continue;
        const pr = p.getBoundingClientRect();
        if (y < pr.top || y > pr.bottom || x < pr.left || x > pr.right) clipped = true;
      }
      if (clipped) continue;
      const top = document.elementFromPoint(x, y);
      // Under a sticky header inside the same scrolling panel: the user scrolls it back into view.
      const scroller = scrollers.find((s) => s.contains(el));
      if (top !== null && scroller !== undefined && top.closest(".hud-bar") !== null) continue;
      if (top !== null && scroller !== undefined && scroller.contains(top) && top.id !== "nl-badge-stand-in") continue;
      if (top !== null && (top === el || el.contains(top) || top.contains(el) || (el instanceof HTMLInputElement && el.labels !== null && Array.from(el.labels).some((l) => l.contains(top)))) && top.id !== "nl-badge-stand-in") continue;
      out.push(`${el.tagName.toLowerCase()}#${el.id}.${el.className} at ${Math.round(x)},${Math.round(y)} covered by ${top === null ? "nothing" : `${top.tagName.toLowerCase()}#${top.id}`}`);
    }
    return out;
  });
  expect(bad, label).toEqual([]);
}

/** The badge's area must hold no control and no text-carrying HUD surface: nothing but scene art may sit under it. */
async function expectCornerClear(page: Page, label: string): Promise<void> {
  const hits = await page.evaluate(() => {
    const out: string[] = [];
    const box = { left: innerWidth - 200, top: innerHeight - 68, right: innerWidth, bottom: innerHeight };
    const SELECTOR = "button, a[href], input, select, textarea, summary, [role=button]";
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(SELECTOR))) {
      if ((el as HTMLButtonElement).disabled || el.closest("[hidden], [inert], [aria-hidden=true], .game-scene") !== null) continue;
      const st = getComputedStyle(el);
      if (st.visibility === "hidden" || st.display === "none" || Number(st.opacity) === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      let clipped = false;
      for (let p = el.parentElement; p !== null; p = p.parentElement) {
        const ps = getComputedStyle(p);
        if (!/(auto|scroll|hidden)/.test(ps.overflowY) && !/(auto|scroll|hidden)/.test(ps.overflowX)) continue;
        const pr = p.getBoundingClientRect();
        if (r.bottom <= pr.top || r.top >= pr.bottom || r.right <= pr.left || r.left >= pr.right) clipped = true;
      }
      if (clipped) continue;
      if (r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom) {
        // Inside a scroller, only controls currently scrolled into the corner count.
        out.push(`${el.tagName.toLowerCase()}#${el.id}.${el.className}`);
      }
    }
    return out;
  });
  expect(hits, `${label}: controls in the corner`).toEqual([]);
}

async function check(page: Page, label: string): Promise<void> {
  await page.waitForTimeout(400);
  await expectControlsReachable(page, label);
  await expectCornerClear(page, label);
}

for (const size of SIZES) {
  test(`no control sits under the bottom-right badge corner at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await injectBadge(page);
    await page.goto("/");
    await expect(page.locator("#nl-badge-stand-in")).toBeAttached();
    await check(page, "title");

    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.locator("#household-title, #new-type").first()).toBeVisible();
    await addSurvivor(page, "adult", "Ada");
    await check(page, "household");

    await page.click("#nav-hunt");
    await page.click("#hunt-mode-real");
    await expect(page.locator("#hunt-finish")).toBeVisible();
    await check(page, "hunt");

    await page.click("#hunt-finish");
    await expect(page.locator("#hunt-complete-card")).toBeVisible();
    await check(page, "hunt complete");
    await page.click("#hunt-complete-continue");
    await expect(page.locator("#hunt-meeting-card")).toBeVisible();
    await check(page, "hunt meeting");
    for (let i = 0; i < 20 && (await page.locator("#meeting-next").innerText()) !== "See the shopping list"; i++) await page.click("#meeting-next");
    await page.click("#meeting-next");
    await check(page, "shopping list");

    await page.click("#nav-threat");
    await page.check("#threat-hurricane");
    await check(page, "threat");

    await page.click("#nav-supplies");
    await expect(page.locator("#start-night")).toBeVisible();
    await check(page, "supplies (night ready)");

    await page.click("#start-night");
    await expect(page.locator("#skip-night")).toBeVisible();
    await check(page, "night");

    await page.click("#skip-night");
    await expect(page.locator("#result-headline")).toBeVisible();
    await check(page, "result");

    await page.click("#nav-manual");
    await check(page, "manual");
  });
}
