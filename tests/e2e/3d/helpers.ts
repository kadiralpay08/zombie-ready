import { expect } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { addSurvivor, chooseThreat, skipTitle } from "../helpers.ts";

export type RendererPath = "3d" | "simple";

/**
 * Start a night with this many adults and flashlights in the given Threat and return the Scene_Mirror. The
 * Night_Stage shows Simple until the Three_Chunk is ready, so the caller reads the path with `rendererPath`.
 */
export async function openNight(page: Page, options: { threat?: string; adults?: number; flashlights?: number; size?: { width: number; height: number } } = {}): Promise<Locator> {
  await page.setViewportSize(options.size ?? { width: 1280, height: 800 });
  await skipTitle(page);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  for (let i = 0; i < (options.adults ?? 1); i++) await addSurvivor(page, "adult");
  await chooseThreat(page, options.threat ?? "hurricane");
  await page.click("#nav-supplies");
  if ((options.flashlights ?? 0) > 0) {
    await page.click("#item-flashlights");
    await page.keyboard.type(String(options.flashlights));
  }
  await page.click("#start-night");
  const mirror = page.locator("#scene-mirror");
  await expect(mirror).toHaveAttribute("data-renderer", /^(3d|simple)$/);
  return mirror;
}

/**
 * Wait for the Scene_Mirror to settle on the path the device can take, push the annotation `renderer-path`
 * (`3d` or `simple`) and return it. A device with WebGL2 reaches `3d` once the Three_Chunk has loaded;
 * one without stays on `simple`. Tests never skip: on `simple` they assert the fallback with `expectSimpleFallback`.
 */
export async function rendererPath(page: Page, testInfo: TestInfo): Promise<RendererPath> {
  const webgl2 = await page.evaluate(() => {
    try {
      return document.createElement("canvas").getContext("webgl2") !== null;
    } catch {
      return false;
    }
  });
  const mirror = page.locator("#scene-mirror");
  if (webgl2) await expect(mirror).toHaveAttribute("data-renderer", "3d", { timeout: 60_000 });
  const value = await mirror.getAttribute("data-renderer");
  const path: RendererPath = value === "3d" ? "3d" : "simple";
  testInfo.annotations.push({ type: "renderer-path", description: path });
  return path;
}

/** The fallback of Requirement 48.7: the Simple renderer and the Simple quality, no canvas and no Three_Chunk request. */
export async function expectSimpleFallback(page: Page, chunkRequests: readonly string[]): Promise<void> {
  const mirror = page.locator("#scene-mirror");
  await expect(mirror).toHaveAttribute("data-renderer", "simple");
  await expect(mirror).toHaveAttribute("data-quality", "simple");
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(chunkRequests, "Three_Chunk requests on the simple path").toHaveLength(0);
}

/** Record every value `data-lightning-count` takes, from now on. */
export async function watchLightning(page: Page): Promise<void> {
  await page.evaluate(() => {
    const el = document.getElementById("scene-mirror");
    if (el === null) throw new Error("no #scene-mirror");
    const seen: number[] = [Number(el.dataset["lightningCount"] ?? "0")];
    const at: number[] = [performance.now()];
    const w = window as unknown as { __lightning: number[]; __lightningAt: number[] };
    w.__lightning = seen;
    w.__lightningAt = at;
    new MutationObserver(() => {
      seen.push(Number(el.dataset["lightningCount"] ?? "0"));
      at.push(performance.now());
    }).observe(el, { attributes: true, attributeFilter: ["data-lightning-count"] });
  });
}

/**
 * Like `watchLightning`, but installed before the page loads, so the first event is seen from its start: it
 * waits for `#scene-mirror` to appear and records every value of `data-lightning-count` from then on.
 */
export async function watchLightningFromStart(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen: number[] = [];
    const at: number[] = [];
    const w = window as unknown as { __lightning: number[]; __lightningAt: number[] };
    w.__lightning = seen;
    w.__lightningAt = at;
    const attach = (el: HTMLElement): void => {
      seen.push(Number(el.dataset["lightningCount"] ?? "0"));
      at.push(performance.now());
      new MutationObserver(() => {
        seen.push(Number(el.dataset["lightningCount"] ?? "0"));
        at.push(performance.now());
      }).observe(el, { attributes: true, attributeFilter: ["data-lightning-count"] });
    };
    const find = new MutationObserver(() => {
      const el = document.getElementById("scene-mirror");
      if (el === null) return;
      find.disconnect();
      attach(el);
    });
    find.observe(document, { childList: true, subtree: true });
  });
}

export const lightningSeen = (page: Page): Promise<number[]> => page.evaluate(() => [...(window as unknown as { __lightning: number[] }).__lightning]);

/** The page time, in ms, at which each value of lightningSeen was observed. */
export const lightningTimes = (page: Page): Promise<number[]> => page.evaluate(() => [...(window as unknown as { __lightningAt: number[] }).__lightningAt]);

/** The URL pattern the Three_Chunk is served from (dev modules and the built chunk). */
export const THREE_CHUNK = /\/src\/ui\/three\/|\/node_modules\/(?:\.vite\/deps\/)?three\b|\/assets\/(?:proof|three|house3d-renderer)-[^/]*\.js/;

/** Record the URL of every request to the Three_Chunk from now on. */
export function watchChunk(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (r) => {
    if (THREE_CHUNK.test(new URL(r.url()).pathname)) seen.push(r.url());
  });
  return seen;
}
