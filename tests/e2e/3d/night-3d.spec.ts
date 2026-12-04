import type { Locator } from "@playwright/test";
import { ROOM_PROPS } from "../../../src/sim/room-props.ts";
import { IDLE_PAUSE_MS } from "../../../src/sim/animation.ts";
import { LIGHTNING_MIN_GAP_MS } from "../../../src/sim/lightning.ts";
import { PARTICLE_BUDGET, particleBudget } from "../../../src/sim/weather.ts";
// The counter is the whole frame: the scene and shadow passes keep 150 (checked in Node), and the Post_Pipeline passes
// of the art pass add to it up to 250 (art-pass Requirement 12.2, showtime 47.1 refined).
import { FRAME_DRAW_CALL_BUDGET } from "../../../src/ui/three/art/art-constants.ts";
import { nextUntilEvent, prepareEverythingAndRestart } from "../decision-helpers.ts";
import { expectSimpleFallback, lightningSeen, lightningTimes, openNight, rendererPath, watchChunk, watchLightning, watchLightningFromStart } from "./helpers.ts";
import { expect, test } from "./quality-hold.ts";

// The Night_Stage on House_3D (showtime task 3.11, Requirements 51.4, 51.6, 51.12 to 51.14, 55.3, 55.11, 55.16),
// read through the Scene_Mirror only. These checks moved here from the 3D_Proof when it was removed. They run in
// the chromium-3d project with WebGL through SwiftShader, and the ones tagged @webkit-smoke also in webkit-3d.
// No pixel comparison: every check reads DOM text or mirror attributes. A device without WebGL2 asserts the
// Simple fallback instead of skipping.

const rooms = (mirror: Locator): Locator => mirror.locator(":scope > [data-room]");

test.describe("Night_Stage on House_3D", () => {
  test("lists the eight rooms and their Props, with one aria-hidden canvas @webkit-smoke", async ({ page }, testInfo) => {
    const chunk = watchChunk(page);
    const mirror = await openNight(page);
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, chunk);
    await expect.poll(async () => Number(await mirror.getAttribute("data-frames")), { timeout: 30_000 }).toBeGreaterThan(0);
    expect(chunk.length, "Three_Chunk requests with WebGL2").toBeGreaterThan(0);
    await expect(rooms(mirror)).toHaveCount(Object.keys(ROOM_PROPS).length);
    for (const [room, props] of Object.entries(ROOM_PROPS)) {
      const listed = await mirror.locator(`:scope > [data-room="${room}"] [data-prop]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-prop")));
      expect(listed, `Props of ${room}`).toEqual([...props]);
    }
    const canvas = page.locator("canvas");
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    await expect(mirror).toHaveAttribute("aria-hidden", "true");
    await expect(mirror).toHaveAttribute("data-context-lost", "false");
    await expect(mirror).toHaveAttribute("data-room", "livingRoom");
  });

  test("renders nothing while idle", async ({ page }, testInfo) => {
    // A power outage has no rain, so nothing animates once the first frames are drawn.
    const mirror = await openNight(page, { threat: "powerOutage" });
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, []);
    await expect.poll(async () => Number(await mirror.getAttribute("data-frames")), { timeout: 30_000 }).toBeGreaterThan(0);
    // The family's idle bob is an ambient loop that pauses after IDLE_PAUSE_MS with no input (art direction); wait it out.
    await page.waitForTimeout(IDLE_PAUSE_MS + 2_000);
    const before = await mirror.getAttribute("data-frames");
    await page.waitForTimeout(1_000);
    await expect(mirror).toHaveAttribute("data-frames", before ?? "");
  });

  test("each card moves the stage to its room", async ({ page }, testInfo) => {
    const mirror = await openNight(page, { threat: "powerOutage" });
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, []);
    await expect(mirror).toHaveAttribute("data-room", "livingRoom");
    await nextUntilEvent(page, "phone-at-4");
    await expect(mirror).toHaveAttribute("data-room", "bedroom");
    await expect(page.locator("#night-stage")).toHaveAttribute("data-room", "bedroom");
  });

  // Third-person task 6.9: the Choreo_Player stays alive across cards and plays each card in the card's room.
  test("the family plays each card in the card's room", async ({ page }, testInfo) => {
    const mirror = await openNight(page, { threat: "powerOutage" });
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, []);
    await nextUntilEvent(page, "phone-at-4");
    await expect(mirror).toHaveAttribute("data-room", "bedroom");
    await expect(mirror).toHaveAttribute("data-choreo-room", "bedroom");
    await expect(mirror).toHaveAttribute("data-choreo-action", /.+/);
  });

  // Requirements 42.15, 42.16, 55.16: the garage Cutaway lifts the garage's outside right wall.
  for (const [width, height] of [[1280, 800], [390, 844]] as const) {
    test(`the garage in focus lifts the garage's outside right wall at ${width} px`, async ({ page }, testInfo) => {
      test.setTimeout(240_000);
      const mirror = await openNight(page, { adults: 2, size: { width, height } });
      const path = await rendererPath(page, testInfo);
      if (path === "simple") return expectSimpleFallback(page, []);
      // Fix everything, then a prepared family lives to the garage card.
      await prepareEverythingAndRestart(page);
      await expect(mirror).toHaveAttribute("data-renderer", "3d", { timeout: 60_000 });
      await nextUntilEvent(page, "the-generator-in-the-garage");
      await expect(mirror).toHaveAttribute("data-room", "garage");
      await expect(mirror).toHaveAttribute("data-lifted-walls", /(^| )outer:garage:right( |$)/);
      const ids = ((await mirror.getAttribute("data-lifted-walls")) ?? "").split(" ").filter((id) => id !== "");
      expect(ids).toEqual([...ids].sort());
      expect(ids).not.toContain("floor:garage");
    });
  }

  test("lights out darkens the house and turns the flashlight on @webkit-smoke", async ({ page }, testInfo) => {
    const chunk = watchChunk(page);
    const mirror = await openNight(page, { threat: "powerOutage", flashlights: 1 });
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, chunk);
    await expect(mirror).toHaveAttribute("data-lights", "on");
    await expect(mirror).toHaveAttribute("data-windows", "lit");
    await expect(mirror).toHaveAttribute("data-flashlight", "off");
    await expect(mirror).toHaveAttribute("data-flashlight-beam", "off");

    // The Flashlight_Moment plays in the dark before the "Lights out" card: the house is already dark.
    const card = page.locator(".card");
    for (let i = 0; i < 12 && (await card.getAttribute("data-moment")) !== "flashlight" && (await card.getAttribute("data-event")) !== "lights-out"; i++) {
      await page.click("#next-hour");
    }
    await expect(mirror).toHaveAttribute("data-lights", "off");
    await expect(mirror).toHaveAttribute("data-windows", "dark");
    await expect(mirror).toHaveAttribute("data-flashlight", "on");
    await expect(mirror).toHaveAttribute("data-flashlight-beam", "on");
    await expect.poll(async () => Number(await mirror.getAttribute("data-draw-calls")), { timeout: 30_000 }).toBeGreaterThan(0);
    expect(Number(await mirror.getAttribute("data-draw-calls"))).toBeLessThanOrEqual(FRAME_DRAW_CALL_BUDGET);
  });

  test("weather Particles stay within particleBudget @webkit-smoke", async ({ page }, testInfo) => {
    const chunk = watchChunk(page);
    const mirror = await openNight(page);
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, chunk);
    await expect(mirror).toHaveAttribute("data-weather", "rain");
    await expect.poll(async () => Number(await mirror.getAttribute("data-particles"))).toBeGreaterThan(0);
    expect(Number(await mirror.getAttribute("data-particles"))).toBeLessThanOrEqual(particleBudget("3d", 1280));
  });

  for (const width of [1280, 390]) {
    test(`rain and lightning at ${width} px`, async ({ page }, testInfo) => {
      const mirror = await openNight(page, { size: { width, height: width === 390 ? 844 : 800 } });
      const path = await rendererPath(page, testInfo);
      if (path === "simple") return expectSimpleFallback(page, []);
      await expect(mirror).toHaveAttribute("data-motion", "full");
      await expect(mirror).toHaveAttribute("data-weather", "rain");
      await watchLightning(page);
      await expect.poll(async () => Number(await mirror.getAttribute("data-particles"))).toBeGreaterThan(0);
      const particles = Number(await mirror.getAttribute("data-particles"));
      // The 3D rain asks for most of the Particle_Budget_3D: above the old Simple budget of 60, within the 3D budget.
      expect(particles).toBeGreaterThan(PARTICLE_BUDGET(1280));
      expect(particles).toBeLessThanOrEqual(particleBudget("3d", width));

      // A Lightning_Flash event: the count reaches 1 or 2 ...
      await expect.poll(async () => Math.max(...(await lightningSeen(page)), Number(await mirror.getAttribute("data-lightning-count"))), { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
      // ... and, polled well past the flash window, never exceeds 2.
      await page.waitForTimeout(2_500);
      const seen = await lightningSeen(page);
      expect(Math.max(...seen), `lightning counts seen: ${seen.join(",")}`).toBeLessThanOrEqual(2);
    });
  }

  test("each Lightning_Event shows 1 or 2 flashes, never more, and events stay 8 s apart", async ({ page }, testInfo) => {
    test.setTimeout(150_000);
    // Watched from the page load: the first event starts as soon as House_3D shows the first card.
    await watchLightningFromStart(page);
    const mirror = await openNight(page);
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, []);
    await expect.poll(async () => Math.max(...(await lightningSeen(page)), Number(await mirror.getAttribute("data-lightning-count"))), { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(1_500);
    // The next card starts the next event of the same seeded storm, no sooner than 8 s after the first. A new event
    // resets the flash count, which the mirror shows as a drop in the count.
    await page.click("#next-hour");
    const eventsOf = (seen: number[], times: number[]): { peak: number; firstAt: number }[] => {
      const events: { peak: number; firstAt: number }[] = [];
      let current = { peak: 0, firstAt: Number.NaN };
      seen.forEach((n, i) => {
        if (n < current.peak) {
          events.push(current);
          current = { peak: 0, firstAt: Number.NaN };
        }
        if (n > 0 && current.peak === 0) current.firstAt = times[i] ?? Number.NaN;
        current.peak = Math.max(current.peak, n);
      });
      events.push(current);
      return events.filter((e) => e.peak > 0);
    };
    await expect.poll(async () => eventsOf(await lightningSeen(page), await lightningTimes(page)).length, { timeout: 60_000 }).toBe(2);
    await page.waitForTimeout(2_000);
    const seen = await lightningSeen(page);
    const real = eventsOf(seen, await lightningTimes(page));
    const label = `flash counts seen: ${seen.join(",")}`;
    expect(real, label).toHaveLength(2);
    for (const e of real) expect([1, 2], label).toContain(e.peak);
    // The mirror updates on the frame after each flash starts, so allow slow software frames.
    const gap = (real[1]?.firstAt ?? 0) - (real[0]?.firstAt ?? 0);
    expect(gap, "ms between the first flashes of the two events").toBeGreaterThanOrEqual(LIGHTNING_MIN_GAP_MS - 1_500);
  });

  test("under reduced motion: still sky, no Particles and no lightning @webkit-smoke", async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const chunk = watchChunk(page);
    const mirror = await openNight(page);
    const path = await rendererPath(page, testInfo);
    await expect(mirror).toHaveAttribute("data-motion", "reduced");
    if (path === "simple") return expectSimpleFallback(page, chunk);
    await watchLightning(page);
    await expect(mirror).toHaveAttribute("data-weather", "rain");
    // Give a would-be flash the whole window before reading the counters.
    await page.waitForTimeout(2_000);
    await expect(mirror).toHaveAttribute("data-particles", "0");
    await expect(mirror).toHaveAttribute("data-lightning-count", "0");
    const seen = await lightningSeen(page);
    expect(Math.max(...seen), `lightning counts seen: ${seen.join(",")}`).toBe(0);
  });

  test("the page makes only own-origin requests @webkit-smoke", async ({ page, baseURL }, testInfo) => {
    const origin = new URL(baseURL ?? "http://localhost").origin;
    const foreign: string[] = [];
    page.on("request", (r) => {
      const u = new URL(r.url());
      if (u.protocol === "data:" || u.protocol === "blob:" || u.protocol === "about:") return;
      if (u.origin !== origin) foreign.push(r.url());
    });
    await openNight(page);
    await rendererPath(page, testInfo);
    await page.waitForLoadState("networkidle");
    expect(foreign, "requests to other origins").toEqual([]);
  });

  test("a View_Drag keeps the focused room's floor and goes back to the Cutaway on release", async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const mirror = await openNight(page);
    const path = await rendererPath(page, testInfo);
    if (path === "simple") return expectSimpleFallback(page, []);
    await expect.poll(async () => Number(await mirror.getAttribute("data-frames")), { timeout: 30_000 }).toBeGreaterThan(0);
    const lifted = async (): Promise<string> => (await mirror.getAttribute("data-lifted-walls")) ?? "";
    await expect.poll(lifted).not.toBe("");
    const before = await lifted();
    const box = await page.locator("canvas").boundingBox();
    if (box === null) throw new Error("no canvas");
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 160, cy, { steps: 8 });
    await page.waitForTimeout(400);
    expect((await lifted()).split(" ")).not.toContain("floor:livingRoom");
    await page.mouse.up();
    await expect.poll(lifted, { timeout: 10_000 }).toBe(before);
    expect(errors).toEqual([]);
  });});
