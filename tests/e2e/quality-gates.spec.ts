import { expect, test } from "@playwright/test";
import type { Page, Request } from "@playwright/test";
import { answer, prepareEverythingAndRestart, startNight } from "./decision-helpers.ts";
import { watchOutbound } from "./helpers.ts";

// Quality gates (game-feel task 17.2): reduced motion across a whole night (Requirements 17.5, 17.10),
// own-origin-only network and silent sound by default (14.10, 18.4), and no horizontal scroll from 320 to 1920 px
// (22.13 to 22.15). Existing specs check single components; these check the whole journey.
test.describe.configure({ timeout: 180_000 });

declare global {
  interface Window {
    __audioContexts?: number;
  }
}

const WIDTHS = [320, 390, 768, 1280, 1920] as const;

/** A fully prepared household, restarted at hour 0, so the night reaches the flashlight, the go-bag and dawn. */
async function preparedNight(page: Page): Promise<void> {
  await startNight(page, { adults: 2, threat: "hurricane" });
  await prepareEverythingAndRestart(page);
  await expect(page.getByTestId("night-stage")).toBeVisible();
}

/** Anything on screen that still moves, or could move, inside this root. Returns descriptions of every offender. */
async function findMotion(page: Page, rootSelector: string): Promise<string[]> {
  return page.evaluate((selector) => {
    const found: string[] = [];
    const root = document.querySelector(selector);
    if (root === null) return ["missing root " + selector];
    const label = (el: Element): string => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${String(el.getAttribute("class") ?? "").replace(/\s+/g, ".")}`;
    for (const a of document.getAnimations()) {
      const target = a.effect instanceof KeyframeEffect ? a.effect.target : null;
      if (target !== null && !root.contains(target)) continue;
      const timing = a.effect?.getComputedTiming();
      const running = (a.playState as string) === "running" || (a.playState as string) === "pending";
      if (running && (timing?.iterations === Infinity || Number(timing?.duration) > 0)) {
        found.push(`running animation on ${target ? label(target) : "unknown"}`);
      }
    }
    const nonZero = (value: string): boolean => value.split(",").some((part) => parseFloat(part) > 0);
    for (const el of [root, ...root.querySelectorAll("*")]) {
      const cs = getComputedStyle(el);
      if (cs.animationName !== "none" && nonZero(cs.animationDuration)) found.push(`animation ${cs.animationName} on ${label(el)}`);
      if (nonZero(cs.transitionDuration)) found.push(`transition ${cs.transitionProperty} on ${label(el)}`);
    }
    return found;
  }, rootSelector);
}

async function expectNoCountdown(page: Page): Promise<void> {
  for (const id of ["countdown", "countdown-text", "gobag-countdown", "gobag-countdown-text", "flashlight-status"]) {
    await expect(page.locator(`[data-testid=${id}]:visible`)).toHaveCount(0);
  }
}

/**
 * Play from hour 0 to the end. Answers every Decision_Card correctly, plays the go-bag, and ends the flashlight
 * moment the way each mode allows. Calls `each` on every screen state and returns the moments it passed through.
 */
async function playNight(page: Page, each: () => Promise<void>): Promise<Set<string>> {
  const seen = new Set<string>();
  const card = page.locator(".card");
  for (let guard = 0; guard < 150; guard++) {
    await each();
    if ((await page.locator("#see-result").count()) > 0) return seen;
    const moment = await card.getAttribute("data-moment");
    const decision = await card.getAttribute("data-decision");
    if (moment !== null) seen.add(moment);
    if (decision !== null) seen.add("decision");
    if (moment === "flashlight" && (await page.getByTestId("flashlight-skip").count()) > 0) {
      await page.getByTestId("flashlight-skip").click();
    } else if (moment === "gobag") {
      await card.locator('[data-kind="item"]').first().click();
      await page.getByTestId("gobag-done").click();
    } else if (decision !== null && (await card.getAttribute("data-state")) === "pending") {
      await answer(page, "correct", "key");
    } else {
      await page.click("#next-hour");
    }
  }
  throw new Error("The night never ended");
}

test("reduced motion: a whole night, its mini-games, the result and the share image have no motion and no countdowns", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preparedNight(page);
  const offenders: string[] = [];
  let states = 0;
  const seen = await playNight(page, async () => {
    states++;
    await expectNoCountdown(page);
    offenders.push(...(await findMotion(page, "#night-stage")));
  });
  // The decision, the static flashlight and the go-bag all took part.
  expect([...seen].sort()).toEqual(["decision", "flashlight", "gobag", "gobag-report"]);
  expect(states).toBeGreaterThan(20);
  expect(offenders).toEqual([]);

  await page.click("#see-result");
  await expect(page.getByTestId("stars")).toBeVisible();
  await page.getByTestId("share-make").click();
  await expect(page.getByTestId("share-preview")).toBeVisible();
  await expectNoCountdown(page);
  expect(await findMotion(page, "body")).toEqual([]);
});

test("reduced motion: the stage changes room at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preparedNight(page);
  const stage = page.getByTestId("night-stage");
  const rooms = new Set<string>();
  for (let i = 0; i < 12; i++) {
    await page.click("#next-hour");
    rooms.add((await stage.getAttribute("data-room")) ?? "");
    // Straight after the click nothing is sliding, fading or running.
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
  }
  expect(rooms.size).toBeGreaterThan(1);
});

test("network and sound: a full night, both mini-games and the share image make only own-origin static requests and no audio", async ({ page, baseURL }) => {
  const origin = baseURL ?? "http://localhost:4173";
  const outbound = watchOutbound(page, origin);
  const requests: Array<{ url: string; method: string; type: string }> = [];
  page.on("request", (req: Request) => requests.push({ url: req.url(), method: req.method(), type: req.resourceType() }));
  await page.addInitScript(() => {
    window.__audioContexts = 0;
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor() {
        super();
        window.__audioContexts = (window.__audioContexts ?? 0) + 1;
      }
    };
  });
  await preparedNight(page);
  await expect(page.locator("#settings-sound-toggle, #stage-settings-sound-toggle").first()).toHaveAttribute("aria-pressed", "false");
  const seen = await playNight(page, async () => undefined);
  expect(seen.has("flashlight") && seen.has("gobag")).toBe(true);
  await page.click("#see-result");
  await page.getByTestId("share-make").click();
  await expect(page.getByTestId("share-preview")).toBeVisible();

  expect(outbound).toEqual([]);
  expect(requests.length).toBeGreaterThan(0);
  const own = new URL(origin).host;
  for (const r of requests) {
    const url = new URL(r.url);
    if (url.protocol === "data:" || url.protocol === "blob:") continue;
    expect(url.host, r.url).toBe(own);
    expect(r.method, r.url).toBe("GET");
    expect(r.type, r.url).not.toBe("media");
    expect(url.pathname, r.url).not.toMatch(/\.(mp3|ogg|oga|wav|m4a|aac|flac|opus|webm)$/i);
  }
  // Sound stayed off the whole time: no audio context was ever created.
  expect(await page.evaluate(() => window.__audioContexts ?? 0)).toBe(0);
  await expect(page.locator("#settings-sound-toggle")).toHaveText("Sound off");
});

test("no horizontal scroll from 320 to 1920 px on the new screen states", async ({ page }) => {
  await preparedNight(page);
  const card = page.locator(".card");

  const check = async (state: string): Promise<void> => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForTimeout(150);
      const over = await page.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, document.body.scrollWidth - document.documentElement.clientWidth]);
      expect(Math.max(...over), `${state} at ${width} px`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
  };

  // Stage with an event card.
  await expect(card).toHaveAttribute("data-event", /.+/);
  await check("stage with event card");

  // Decision card (answer later so the night goes on), then the flashlight moment, the go-bag and its report.
  // One walk through the night; each state is checked the first time it appears.
  const checked = new Set<string>();
  for (let i = 0; i < 80 && !checked.has("gobag"); i++) {
    const moment = await card.getAttribute("data-moment");
    const decision = await card.getAttribute("data-decision");
    const state = moment === "flashlight" ? "flashlight" : moment === "gobag" ? "gobag" : decision !== null ? "decision" : null;
    if (state !== null && !checked.has(state)) {
      checked.add(state);
      await check(`${state} state`);
    }
    if (state === "gobag") break;
    if (moment === "flashlight" && (await page.getByTestId("flashlight-skip").count()) > 0) await page.getByTestId("flashlight-skip").click();
    else if (decision !== null && (await card.getAttribute("data-state")) === "pending") await answer(page, "correct", "key");
    else await page.click("#next-hour");
  }
  expect([...checked].sort()).toEqual(["decision", "flashlight", "gobag"]);
  await page.getByTestId("gobag-done").click();
  await expect(card).toHaveAttribute("data-moment", "gobag-report");
  await check("go-bag report");

  // Settings panel open on the stage.
  await page.click("#stage-settings-open");
  await expect(page.locator("#stage-settings-close")).toBeVisible();
  await check("settings panel");
  await page.click("#stage-settings-close");

  // Result with stars, badges and the share preview.
  await playNight(page, async () => undefined);
  await page.click("#see-result");
  await page.getByTestId("share-make").click();
  await expect(page.getByTestId("share-preview")).toBeVisible();
  await expect(page.getByTestId("stars")).toBeVisible();
  await expect(page.getByTestId("badge-shelf")).toBeVisible();
  await check("result with stars, badges and share preview");

  // The settings panel on the Result screen.
  await page.click("#settings-open");
  await check("settings panel on the result screen");
});
