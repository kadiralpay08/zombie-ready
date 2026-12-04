// Game feel for the night and the End_Screen (game feel round 2): pure helpers for the damage pulse,
// the ticking meter, the heartbeat, the last-seconds tension and the dawn motes, plus the small DOM
// overlays. Every overlay is decorative: aria-hidden, no pointer events. Sounds are synthesized voices
// played through the shared sound engine, so its mute is respected.
import { h } from "../dom.ts";
import type { Voice } from "./sound-plan.ts";

/** The damage pulse lasts this long (milliseconds). */
export const DAMAGE_PULSE_MS = 400;
/** Below this meter value the heartbeat plays on each hour. */
export const HEARTBEAT_METER = 25;
/** The number ticks down over this long, in this many steps. */
export const TICK_DOWN_MS = 400;
export const TICK_DOWN_STEPS = 8;
/** The timer turns red and ticks for this many seconds at the end of a countdown. */
export const TENSION_SECONDS = 3;
/** The dawn motes drift for about this long. */
export const MOTES_MS = 3000;
export const MOTE_COUNT = 14;

/** True when the meter dropped (the damage pulse plays). */
export const tookDamage = (before: number, after: number): boolean => Math.round(after) < Math.round(before);

/** True while the meter is low but the candle is not out. */
export const isHeartbeatMeter = (meter: number): boolean => meter > 0 && meter < HEARTBEAT_METER;

/** True in the last seconds of a countdown, while time remains. */
export const isTension = (secondsLeft: number): boolean => secondsLeft > 0 && secondsLeft <= TENSION_SECONDS;

/** The whole numbers a meter shows on its way from `from` down to `to`: steps values, the last one is `to`. */
export function tickValues(from: number, to: number, steps: number = TICK_DOWN_STEPS): number[] {
  const a = Math.round(from);
  const b = Math.round(to);
  if (a === b || steps < 1) return [b];
  const out: number[] = [];
  for (let i = 1; i <= steps; i++) out.push(Math.round(a + ((b - a) * i) / steps));
  return out.filter((v, i) => i === 0 || v !== out[i - 1]);
}

const tone = (wave: Voice["wave"], from: number, to: number, at: number, dur: number, gain: number, lowpass: number): Voice => ({
  kind: "tone",
  wave,
  from,
  to,
  at,
  dur,
  gain,
  lowpass,
});

/** A soft "lub-dub": two low thumps. */
export const HEARTBEAT_VOICES: readonly Voice[] = [tone("sine", 70, 45, 0, 0.14, 0.7, 220), tone("sine", 62, 40, 0.2, 0.16, 0.5, 220)];
/** One soft tick for each of the last seconds. */
export const TICK_VOICES: readonly Voice[] = [tone("triangle", 900, 760, 0, 0.07, 0.35, 2400)];
/** A short rising chime for the dawn victory: four bell notes climbing. */
export const DAWN_RISE_VOICES: readonly Voice[] = [
  tone("sine", 523.3, 523.3, 0, 0.6, 0.4, 5000),
  tone("sine", 659.3, 659.3, 0.14, 0.6, 0.4, 5000),
  tone("sine", 784, 784, 0.28, 0.7, 0.4, 5000),
  tone("sine", 1046.5, 1046.5, 0.42, 0.9, 0.4, 5000),
];

const reduced = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface DamageFx {
  readonly element: HTMLElement;
  /** Flash the red edge. Under reduced motion it is a brief static tint. */
  pulse(): void;
}

/** The red vignette over the scene. Put `element` inside the night stage. */
export function createDamageFx(): DamageFx {
  const element = h("div", { class: "damage-fx", "aria-hidden": "true", "data-testid": "damage-fx" });
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    element,
    pulse() {
      if (timer !== undefined) clearTimeout(timer);
      element.classList.remove("damage-fx--on");
      // Restart the animation when two hits come close together.
      void element.offsetWidth;
      element.classList.add("damage-fx--on");
      element.dataset["pulses"] = String(Number(element.dataset["pulses"] ?? "0") + 1);
      timer = setTimeout(() => element.classList.remove("damage-fx--on"), DAMAGE_PULSE_MS);
    },
  };
}

/** Count `label` down from `from` to `to` in a few steps. `show` writes the text. Returns a cancel function. */
export function tickDown(from: number, to: number, show: (value: number) => void): () => void {
  const values = tickValues(from, to);
  if (reduced() || values.length < 2) {
    show(to);
    return () => undefined;
  }
  const gap = TICK_DOWN_MS / values.length;
  const timers = values.map((v, i) => setTimeout(() => show(v), gap * i));
  return () => timers.forEach(clearTimeout);
}

/** A small badge, like "+3", that flies from `from` to `to` and disappears. Decorative. */
export function flyBadge(text: string, from: Element, to: Element): HTMLElement | null {
  if (reduced() || !from.isConnected || !to.isConnected) return null;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const badge = h("span", { class: "fly-badge", "aria-hidden": "true", "data-testid": "fly-badge", text });
  badge.style.left = `${a.left + a.width / 2}px`;
  badge.style.top = `${a.top + a.height / 2}px`;
  badge.style.setProperty("--fly-x", `${b.left + b.width / 2 - (a.left + a.width / 2)}px`);
  badge.style.setProperty("--fly-y", `${b.top + b.height / 2 - (a.top + a.height / 2)}px`);
  document.body.append(badge);
  setTimeout(() => badge.remove(), 900);
  return badge;
}

/** The dawn glow and rising light motes behind the End_Screen headline. The motes stop after about 3 s. */
export function createDawnGlow(): HTMLElement {
  const motes = Array.from({ length: MOTE_COUNT }, (_, i) => {
    const mote = h("span", { class: "dawn-glow__mote" });
    mote.style.setProperty("--mote-x", `${6 + ((i * 67) % 88)}%`);
    mote.style.setProperty("--mote-delay", `${(i % 7) * 180}ms`);
    mote.style.setProperty("--mote-size", `${6 + (i % 4) * 3}px`);
    return mote;
  });
  const glow = h("div", { class: "dawn-glow", "aria-hidden": "true", "data-testid": "dawn-glow" }, ...motes);
  if (!reduced()) setTimeout(() => glow.classList.add("dawn-glow--done"), MOTES_MS + 1400);
  return glow;
}
