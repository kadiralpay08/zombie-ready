import { expect, test } from "./quality-hold.ts";
import type { Locator, Page } from "@playwright/test";
import { ROOM_PROPS } from "../../../src/sim/room-props.ts";
// The counter is the whole frame: the scene and shadow passes keep 150 (checked in Node), and the Post_Pipeline passes
// of the art pass add to it up to 250 (art-pass Requirement 12.2, showtime 47.1 refined).
import { FRAME_DRAW_CALL_BUDGET } from "../../../src/ui/three/art/art-constants.ts";
import { LIGHTNING_MIN_GAP_MS } from "../../../src/sim/lightning.ts";
import { PARTICLE_BUDGET, particleBudget } from "../../../src/sim/weather.ts";

// The 3D_Proof at /?proof=3d, read through the Scene_Mirror only (showtime task 1.14,
// Requirements 51.4, 51.6, 51.12 to 51.14, 55.3). Runs in the chromium-3d project with WebGL
// through SwiftShader. No pixel comparison: every check reads DOM text or mirror attributes.

const REDUCED_TEXT = "Lightning is off because reduced motion is on.";

/** Open the proof and wait until House_3D has drawn at least one frame. */
async function openProof(page: Page): Promise<Locator> {
  await page.goto("/?proof=3d");
  const mirror = page.locator("#scene-mirror");
  await expect(mirror).toHaveAttribute("data-renderer", "3d", { timeout: 60_000 });
  await expect.poll(async () => Number(await mirror.getAttribute("data-frames")), { timeout: 30_000 }).toBeGreaterThan(0);
  await expect(page.locator("#proof-controls")).toBeVisible();
  return mirror;
}

/** Record every value `data-lightning-count` takes, from now on. */
async function watchLightning(page: Page): Promise<void> {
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
    }).observe(el, {
      attributes: true,
      attributeFilter: ["data-lightning-count"],
    });
  });
}

const lightningSeen = (page: Page): Promise<number[]> =>
  page.evaluate(() => [...(window as unknown as { __lightning: number[] }).__lightning]);

/** The page time, in ms, at which each value of lightningSeen was observed. */
const lightningTimes = (page: Page): Promise<number[]> =>
  page.evaluate(() => [...(window as unknown as { __lightningAt: number[] }).__lightningAt]);

test.describe("3D_Proof", () => {
  test("lists the eight rooms and their Props, with one aria-hidden canvas", async ({ page }) => {
    // The same pattern the default project's fallback test uses must see the Three_Chunk here.
    const chunk = /\/src\/ui\/three\/|\/node_modules\/(?:\.vite\/deps\/)?three\b|\/assets\/proof-[^/]*\.js/;
    const chunkRequests: string[] = [];
    page.on("request", (r) => {
      if (chunk.test(new URL(r.url()).pathname)) chunkRequests.push(r.url());
    });
    const mirror = await openProof(page);
    expect(chunkRequests.length, "Three_Chunk requests with WebGL2").toBeGreaterThan(0);
    const rooms = mirror.locator(":scope > [data-room]");
    await expect(rooms).toHaveCount(Object.keys(ROOM_PROPS).length);
    for (const [room, props] of Object.entries(ROOM_PROPS)) {
      const listed = await mirror
        .locator(`:scope > [data-room="${room}"] [data-prop]`)
        .evaluateAll((els) => els.map((e) => e.getAttribute("data-prop")));
      expect(listed, `Props of ${room}`).toEqual([...props]);
    }
    const canvas = page.locator("canvas");
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    await expect(mirror).toHaveAttribute("aria-hidden", "true");
    await expect(mirror).toHaveAttribute("data-context-lost", "false");
  });

  test("renders nothing while idle", async ({ page }) => {
    const mirror = await openProof(page);
    // Let the first resize draws settle, then the Frame_Counter must stay flat.
    await page.waitForTimeout(500);
    const before = await mirror.getAttribute("data-frames");
    await page.waitForTimeout(1_000);
    await expect(mirror).toHaveAttribute("data-frames", before ?? "");
  });

  test("the camera buttons move between the kitchen and the garage", async ({ page }) => {
    const mirror = await openProof(page);
    await expect(mirror).toHaveAttribute("data-room", "kitchen");
    await page.locator("#proof-garage").click();
    await expect(mirror).toHaveAttribute("data-room", "garage");
    await expect(page.locator("#proof-room")).toHaveText("Room: Garage.", { ignoreCase: true });
    await page.locator("#proof-kitchen").click();
    await expect(mirror).toHaveAttribute("data-room", "kitchen");
  });

  // Requirements 42.15, 42.16, 55.16: the garage Cutaway lifts the garage's outside right wall.
  for (const [width, height] of [[1280, 800], [390, 844]] as const) {
    test(`the garage in focus lifts the garage's outside right wall at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const mirror = await openProof(page);
      await expect(mirror).toHaveAttribute("data-lifted-walls", /(^| )partition:kitchen\|frontDoor( |$)/);
      await page.locator("#proof-garage").click();
      await expect(mirror).toHaveAttribute("data-room", "garage");
      await expect(mirror).toHaveAttribute("data-lifted-walls", /(^| )outer:garage:right( |$)/);
      const ids = ((await mirror.getAttribute("data-lifted-walls")) ?? "").split(" ").filter((id) => id !== "");
      expect(ids).toEqual([...ids].sort());
      expect(ids).not.toContain("floor:garage");
    });
  }

  test("lights out darkens the house and turns the flashlight on, then back", async ({ page }) => {
    const mirror = await openProof(page);
    const lights = page.locator("#proof-lights");
    await expect(mirror).toHaveAttribute("data-lights", "on");
    await expect(mirror).toHaveAttribute("data-windows", "lit");
    await expect(mirror).toHaveAttribute("data-flashlight", "off");
    await expect(mirror).toHaveAttribute("data-flashlight-beam", "off");
    await expect(lights).toHaveText("Lights out");

    await lights.click();
    await expect(mirror).toHaveAttribute("data-lights", "off");
    await expect(mirror).toHaveAttribute("data-windows", "dark");
    await expect(mirror).toHaveAttribute("data-flashlight", "on");
    await expect(lights).toHaveText("Lights on");

    await lights.click();
    await expect(mirror).toHaveAttribute("data-lights", "on");
    await expect(mirror).toHaveAttribute("data-windows", "lit");
    await expect(mirror).toHaveAttribute("data-flashlight", "off");
    await expect(mirror).toHaveAttribute("data-flashlight-beam", "off");
    await expect(lights).toHaveText("Lights out");
  });

  // Requirements 44.15 to 44.18, 55.16: lights out with a flashlight shows the Flashlight_Beam
  // within the draw-call budget, in the kitchen and in the garage.
  for (const [width, height] of [[1280, 800], [390, 844]] as const) {
    test(`lights out with a flashlight shows the Flashlight_Beam within the frame draw-call budget at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const mirror = await openProof(page);
      await page.locator("#proof-lights").click();
      await expect(mirror).toHaveAttribute("data-flashlight-beam", "on");
      await expect(mirror).toHaveAttribute("data-lights", "off");
      await expect(mirror).toHaveAttribute("data-windows", "dark");
      const drawCalls = async (): Promise<number> => Number(await mirror.getAttribute("data-draw-calls"));
      await expect.poll(drawCalls).toBeGreaterThan(0);
      expect(await drawCalls()).toBeLessThanOrEqual(FRAME_DRAW_CALL_BUDGET);

      await page.locator("#proof-garage").click();
      await expect(mirror).toHaveAttribute("data-room", "garage");
      await expect(mirror).toHaveAttribute("data-flashlight-beam", "on");
      // Let the Camera_Pan settle so the counters describe the garage view.
      await page.waitForTimeout(1_000);
      expect(await drawCalls()).toBeGreaterThan(0);
      expect(await drawCalls()).toBeLessThanOrEqual(FRAME_DRAW_CALL_BUDGET);
    });
  }

  for (const width of [1280, 390]) {
    test(`rain and lightning at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 800 });
      const mirror = await openProof(page);
      await expect(mirror).toHaveAttribute("data-motion", "full");
      await expect(mirror).toHaveAttribute("data-weather", "");
      await watchLightning(page);
      await page.locator("#proof-rain").click();

      await expect(mirror).toHaveAttribute("data-weather", "rain");
      await expect
        .poll(async () => Number(await mirror.getAttribute("data-particles")))
        .toBeGreaterThan(0);
      const particles = Number(await mirror.getAttribute("data-particles"));
      // The 3D rain asks for most of the Particle_Budget_3D: above the old Simple budget of 60, within the 3D budget.
      expect(particles).toBeGreaterThan(PARTICLE_BUDGET(1280));
      expect(particles).toBeLessThanOrEqual(particleBudget("3d", width));

      // The one Lightning_Flash event: the count reaches 1 or 2 ...
      await expect.poll(async () => Math.max(...(await lightningSeen(page)))).toBeGreaterThanOrEqual(1);
      // ... and, polled well past the flash window, never exceeds 2.
      await page.waitForTimeout(2_500);
      const seen = await lightningSeen(page);
      expect(Math.max(...seen), `lightning counts seen: ${seen.join(",")}`).toBeLessThanOrEqual(2);
      const final = Number(await mirror.getAttribute("data-lightning-count"));
      expect([1, 2]).toContain(final);
      await expect(page.locator("#proof-reduced-note")).toBeHidden();
    });
  }

  test("each Lightning_Event shows 1 or 2 flashes, never more, and events stay 8 s apart", async ({ page }) => {
    test.setTimeout(150_000);
    const mirror = await openProof(page);
    await watchLightning(page);
    const rain = page.locator("#proof-rain");
    await rain.click();
    await expect.poll(async () => Math.max(...(await lightningSeen(page)))).toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(1_500);
    // A second click starts the next event of the same seeded storm, no sooner than 8 s after the first.
    await rain.click();
    await expect.poll(async () => (await lightningSeen(page)).at(-1), { timeout: 30_000 }).toBe(0);
    await expect.poll(async () => Number(await mirror.getAttribute("data-lightning-count")), { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(2_000);
    // Split the observed counts into events: the count drops to 0 when a new event is triggered.
    const seen = await lightningSeen(page);
    const times = await lightningTimes(page);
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
    const real = events.filter((e) => e.peak > 0);
    const label = `flash counts seen: ${seen.join(",")}`;
    expect(real, label).toHaveLength(2);
    for (const e of real) expect([1, 2], label).toContain(e.peak);
    // The mirror updates on the frame after each flash starts, so allow one slow software frame.
    const gap = (real[1]?.firstAt ?? 0) - (real[0]?.firstAt ?? 0);
    expect(gap, "ms between the first flashes of the two events").toBeGreaterThanOrEqual(LIGHTNING_MIN_GAP_MS - 500);
  });

  test("under reduced motion: still sky, no Particles, no lightning and the note", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const mirror = await openProof(page);
    await expect(mirror).toHaveAttribute("data-motion", "reduced");
    await watchLightning(page);
    await page.locator("#proof-rain").click();

    await expect(mirror).toHaveAttribute("data-weather", "rain");
    await expect(page.locator("#proof-reduced-note")).toBeVisible();
    await expect(page.locator("#proof-reduced-note")).toHaveText(REDUCED_TEXT);
    // Give a would-be flash the whole proof window before reading the counters.
    await page.waitForTimeout(2_000);
    await expect(mirror).toHaveAttribute("data-particles", "0");
    await expect(mirror).toHaveAttribute("data-lightning-count", "0");
    const seen = await lightningSeen(page);
    expect(Math.max(...seen), `lightning counts seen: ${seen.join(",")}`).toBe(0);
  });
});
