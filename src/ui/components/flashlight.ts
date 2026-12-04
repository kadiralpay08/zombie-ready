// Flashlight_Moment: at "Lights out" the room goes dark and a Kit_Beam finds the hidden kit
// (game-feel Requirement 9). DOM only. The rules (steps, clamp, covers-kit, clock) are in
// src/sim/flashlight.ts. The moment changes no Inventory, Plan, meter or hours: it only reports how it ended.
import { t } from "../../i18n/index.ts";
import { ARENA, BEAM_RADIUS, BEAM_START, KIT_RADIUS, MOMENT_MS, clampBeam, coversKit, isArrowKey, momentStep, stepBeam } from "../../sim/flashlight.ts";
import type { KitSpot, MomentEnd, Point } from "../../sim/flashlight.ts";
import { fromMarkup, h } from "../dom.ts";
import { createStillKitChoice } from "./still-kit-choice.ts";

const TICK_MS = 100;

export interface FlashlightInput {
  /** Where the kit is hidden tonight. */
  readonly spot: KitSpot;
  /** Reduced motion: a still picture with the kit lit and named in text (Requirement 9.8). */
  readonly staticVersion: boolean;
  /** Run the 8-second limit. False under the Timer_Setting: the beam stays playable with no limit. */
  readonly timed: boolean;
  /** Called once when the moment ends. */
  readonly onDone: (end: MomentEnd) => void;
}

export interface FlashlightView {
  readonly element: HTMLLIElement;
  readonly heading: HTMLElement;
  /** The spoken start message (Requirement 9.2). */
  readonly startMessage: string;
  isActive(): boolean;
  /** End at once: "skipped" for the beam game, "continued" for the still version (no found-kit result). */
  finish(): void;
  /** Turn the limit off while playing (Timer_Setting turned on). */
  stopTimer(): void;
  dispose(): void;
}

export function endMessage(end: MomentEnd): string {
  return t(`flashlight.announce.${end}`);
}

function furniture(): string {
  // Simple rounded night-blue shapes; colors come from CSS classes.
  return [
    `<rect class="fl-wall" x="0" y="0" width="${ARENA.width}" height="${ARENA.height}"/>`,
    `<rect class="fl-floor" x="0" y="46" width="${ARENA.width}" height="14"/>`,
    `<rect class="fl-prop" x="6" y="34" width="26" height="14" rx="5"/>`,
    `<rect class="fl-prop" x="4" y="38" width="6" height="10" rx="3"/>`,
    `<rect class="fl-prop" x="74" y="8" width="20" height="4" rx="2"/>`,
    `<rect class="fl-prop" x="76" y="4" width="16" height="4" rx="2"/>`,
    `<rect class="fl-prop" x="8" y="6" width="20" height="14" rx="3"/>`,
    `<circle class="fl-prop-alt" cx="86" cy="40" r="7"/>`,
    `<rect class="fl-prop-alt" x="84" y="44" width="4" height="10" rx="2"/>`,
    `<rect class="fl-prop" x="49" y="36" width="2" height="18" rx="1"/>`,
    `<ellipse class="fl-prop" cx="50" cy="38" rx="8" ry="4"/>`,
  ].join("");
}

function kitMarkup(at: Point): string {
  const r = KIT_RADIUS;
  return (
    `<g class="fl-kit" transform="translate(${at.x} ${at.y})">` +
    `<rect class="fl-kit-handle" x="${-r * 0.5}" y="${-r - 1.2}" width="${r}" height="2" rx="1"/>` +
    `<rect class="fl-kit-body" x="${-r}" y="${-r * 0.7}" width="${r * 2}" height="${r * 1.5}" rx="1.4"/>` +
    `<rect class="fl-kit-band" x="${-r}" y="${-r * 0.1}" width="${r * 2}" height="0.9"/>` +
    `</g>`
  );
}

export function createFlashlightMoment(input: FlashlightInput): FlashlightView {
  const { spot, staticVersion } = input;
  let beam: Point = BEAM_START;
  let active = true;
  let remaining = MOMENT_MS;
  let lastTick = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let timed = input.timed && !staticVersion;

  const spotText = t(`flashlight.spot.${spot.id}`);
  const heading = h("h3", { id: "card-flashlight-title", text: t("flashlight.title") });

  const hole = `<circle class="fl-mask-hole" id="fl-hole" cx="${BEAM_START.x}" cy="${BEAM_START.y}" r="${BEAM_RADIUS}"/>`;
  const markup = staticVersion
    ? `<svg class="flashlight__arena" viewBox="0 0 ${ARENA.width} ${ARENA.height}" aria-hidden="true" focusable="false" role="presentation">${furniture()}${kitMarkup(spot.at)}` +
      `<circle class="fl-halo" cx="${spot.at.x}" cy="${spot.at.y}" r="${BEAM_RADIUS - 2}"/></svg>`
    : `<svg class="flashlight__arena" viewBox="0 0 ${ARENA.width} ${ARENA.height}" aria-hidden="true" focusable="false" role="presentation">` +
      `<defs><mask id="fl-mask"><rect class="fl-mask-lit" x="0" y="0" width="${ARENA.width}" height="${ARENA.height}"/>${hole}</mask></defs>` +
      `${furniture()}${kitMarkup(spot.at)}` +
      `<rect class="fl-dark" x="0" y="0" width="${ARENA.width}" height="${ARENA.height}" mask="url(#fl-mask)"/>` +
      `<circle class="fl-rim" id="fl-rim" cx="${BEAM_START.x}" cy="${BEAM_START.y}" r="${BEAM_RADIUS}"/></svg>`;
  const arenaBox = h("div", { class: "flashlight__arena-box", "data-testid": "flashlight-arena" });
  arenaBox.append(fromMarkup(markup));
  const svg = arenaBox.querySelector("svg") as SVGSVGElement;
  const holeEl = svg.querySelector("#fl-hole");
  const rimEl = svg.querySelector("#fl-rim");

  const status = h("p", { class: "flashlight__status", "data-testid": "flashlight-status" });
  const skip = h("button", { type: "button", class: "flashlight__skip", "data-testid": "flashlight-skip", text: t("flashlight.skip"), onclick: () => finish() });

  const card = h(
    "li",
    {
      class: "card card--flashlight",
      "aria-labelledby": heading.id,
      "data-moment": "flashlight",
      "data-state": staticVersion ? "static" : "searching",
    },
    h("div", { class: "card__head" }, heading),
    h("p", { class: "story", text: t(staticVersion ? "flashlight.static.intro" : "flashlight.intro") }),
    arenaBox,
    status,
    staticVersion
      ? h("p", { class: "flashlight__kit-name", "data-testid": "flashlight-kit-name", text: t("flashlight.static.kit", { spot: spotText }) })
      : null,
    staticVersion ? createStillKitChoice({ spotText, onPick: () => end("picked") }) : null,
    staticVersion ? h("p", { class: "hint", text: t("flashlight.static.choose") }) : skip,
  );
  card.dataset.kitX = String(spot.at.x);
  card.dataset.kitY = String(spot.at.y);

  function drawBeam(): void {
    for (const el of [holeEl, rimEl]) {
      el?.setAttribute("cx", String(beam.x));
      el?.setAttribute("cy", String(beam.y));
    }
    card.dataset.beamX = String(beam.x);
    card.dataset.beamY = String(beam.y);
  }

  function drawStatus(): void {
    if (staticVersion) {
      status.hidden = true;
      return;
    }
    status.textContent = timed
      ? `${t("flashlight.status.searching")}. ${t("flashlight.status.time", { n: Math.ceil(remaining / 1000) })}`
      : `${t("flashlight.status.searching")}. ${t("flashlight.status.noLimit")}`;
  }

  function stopClock(): void {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    document.removeEventListener("visibilitychange", onVisibility);
  }

  function dispose(): void {
    stopClock();
    card.removeEventListener("keydown", onKey);
  }

  function end(how: MomentEnd): void {
    if (!active) return;
    active = false;
    dispose();
    card.dataset.state = how;
    input.onDone(how);
  }

  function finish(): void {
    end(staticVersion ? "continued" : "skipped");
  }

  function moveTo(next: Point): void {
    if (!active) return;
    beam = clampBeam(next);
    drawBeam();
    if (coversKit(beam, spot.at)) end("found");
  }

  function onKey(event: KeyboardEvent): void {
    if (!active || staticVersion || !isArrowKey(event.key)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    moveTo(stepBeam(beam, event.key));
  }

  function onVisibility(): void {
    lastTick = performance.now();
  }

  function tick(): void {
    if (!card.isConnected) {
      dispose();
      return;
    }
    const now = performance.now();
    remaining = momentStep(remaining, now - lastTick, document.visibilityState === "hidden");
    lastTick = now;
    drawStatus();
    if (remaining <= 0) end("timeout");
  }

  if (!staticVersion) {
    card.addEventListener("keydown", onKey);
    // The beam follows the pointer: units come from the arena's on-screen box.
    arenaBox.addEventListener("pointermove", (event: PointerEvent) => {
      const box = arenaBox.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      moveTo({ x: ((event.clientX - box.left) / box.width) * ARENA.width, y: ((event.clientY - box.top) / box.height) * ARENA.height });
    });
    arenaBox.addEventListener("pointerdown", (event: PointerEvent) => {
      const box = arenaBox.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      moveTo({ x: ((event.clientX - box.left) / box.width) * ARENA.width, y: ((event.clientY - box.top) / box.height) * ARENA.height });
    });
    drawBeam();
    if (timed) {
      lastTick = performance.now();
      timer = setInterval(tick, TICK_MS);
      document.addEventListener("visibilitychange", onVisibility);
    }
  }
  drawStatus();

  const startMessage = staticVersion
    ? t("flashlight.announce.startStaticChoice", { spot: spotText })
    : t(timed ? "flashlight.announce.start" : "flashlight.announce.startNoLimit");

  return {
    element: card,
    heading,
    startMessage,
    isActive: () => active,
    finish,
    stopTimer() {
      if (!active || !timed) return;
      timed = false;
      stopClock();
      drawStatus();
    },
    dispose,
  };
}
