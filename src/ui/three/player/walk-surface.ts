// The Walk_Surface (third-person Requirements 8.1, 10.2, 10.3, 12.1, 12.2, 12.5): one focusable DOM
// element over the Scene_Panel that takes the movement keys and the taps of Walk_Mode, with the
// visible Walk_Hint on a solid panel, the Near_Spot line and a visible focus ring. The 3D_Canvas
// below stays aria-hidden with no tabindex. The Floor_Fade is a decorative night-blue layer whose
// opacity changes over --motion-walk-fade (0 s under reduced motion, from base.css).
import { t } from "../../../i18n/index.ts";
import type { WalkInput } from "../../../sim/navigation.ts";
import { h } from "../../dom.ts";
import { FADE_FALLBACK_MS, TAP_SLOP_PX } from "./constants.ts";

export interface WalkSurfaceHandlers {
  /** The held movement keys changed. */
  readonly onKeys: () => void;
  /** A movement key went down (also on key repeat), for the reduced-motion step. */
  readonly onStep: (input: WalkInput) => void;
  /** F, Space or Enter. */
  readonly onSearch: () => void;
  /** Q (-1) or E (+1): turn the camera one step (round 3 Requirement 24.6). */
  readonly onNudge: (direction: -1 | 1) => void;
  /** A press and release that moved TAP_SLOP_PX or less, in client coordinates. */
  readonly onTap: (clientX: number, clientY: number) => void;
}

type Axis = -1 | 0 | 1;
const MOVE_KEYS: Readonly<Record<string, readonly [Axis, Axis]>> = {
  arrowup: [0, -1],
  w: [0, -1],
  arrowdown: [0, 1],
  s: [0, 1],
  arrowleft: [-1, 0],
  a: [-1, 0],
  arrowright: [1, 0],
  d: [1, 0],
};
const SEARCH_KEYS = new Set(["f", " ", "enter", "spacebar"]);
const NUDGE_KEYS = new Set(["q", "e"]);
/** Elements that use these keys for themselves: the page guard never takes a key from them. */
const OWN_KEYS_SELECTOR = [
  "input", "textarea", "select", "button", "summary", "a[href]", "[contenteditable]:not([contenteditable=\"false\"])",
  "[role=\"button\"]", "[role=\"slider\"]", "[role=\"listbox\"]", "[role=\"menu\"]", "[role=\"tablist\"]", "[role=\"radiogroup\"]", "[role=\"dialog\"]", "[aria-modal=\"true\"]",
].join(",");

/** True while lane B's pause menu (or its settings) is open: Walk_Mode takes no input. */
export const pauseOpen = (): boolean => typeof document !== "undefined" && document.documentElement.hasAttribute("data-pause-open");

let surfaceCount = 0;
/** The newest Walk_Surface still alive; only it guards the page keys. */
let active: WalkSurface | null = null;

export class WalkSurface {
  readonly element: HTMLDivElement;
  readonly fade: HTMLDivElement;
  private readonly nearLine: HTMLParagraphElement;
  private readonly resultLine: HTMLParagraphElement;
  private readonly handlers: WalkSurfaceHandlers;
  private readonly down = new Set<string>();
  private shift = false;
  private pad: { dx: Axis; dz: Axis; run: boolean } = { dx: 0, dz: 0, run: false };
  private press: { x: number; y: number; id: number } | null = null;
  private fadeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(panel: HTMLElement, handlers: WalkSurfaceHandlers) {
    this.handlers = handlers;
    const n = ++surfaceCount;
    const hintId = `walk-hint-${n}`;
    const hint = h("p", { class: "walk-surface__hint", id: hintId, text: t("walk.hint") });
    this.nearLine = h("p", { class: "walk-surface__near", id: `walk-near-${n}`, "aria-hidden": "true", hidden: true });
    this.resultLine = h("p", { class: "walk-surface__result", id: `walk-result-${n}`, "aria-hidden": "true", hidden: true });
    this.element = h(
      "div",
      { class: "walk-surface", id: n === 1 ? "walk-surface" : `walk-surface-${n}`, tabindex: "0", role: "application", "aria-label": t("walk.surfaceLabel"), "aria-describedby": hintId, "data-testid": "walk-surface" },
      this.nearLine,
      this.resultLine,
      hint,
    );
    this.fade = h("div", { class: "walk-fade", "aria-hidden": "true", "data-on": "false" });
    if (getComputedStyle(panel).position === "static") panel.style.position = "relative";
    panel.append(this.fade, this.element);
    this.focus();
    this.element.addEventListener("keydown", this.onKeyDown);
    this.element.addEventListener("keyup", this.onKeyUp);
    this.element.addEventListener("blur", this.onBlur);
    this.element.addEventListener("pointerdown", this.onPointerDown);
    this.element.addEventListener("pointerup", this.onPointerUp);
    this.element.addEventListener("pointercancel", this.onPointerCancel);
    active = this;
    document.addEventListener("keydown", this.onPageKeyDown);
  }

  /** The held movement axes. Opposite keys cancel out. */
  held(): WalkInput {
    if (pauseOpen()) return { dx: 0, dz: 0 };
    let dx = 0;
    let dz = 0;
    for (const k of this.down) {
      const m = MOVE_KEYS[k];
      if (m) {
        dx += m[0];
        dz += m[1];
      }
    }
    if (dx === 0) dx = this.pad.dx;
    if (dz === 0) dz = this.pad.dz;
    return { dx: Math.sign(dx) as Axis, dz: Math.sign(dz) as Axis };
  }

  /** The controller held direction and run state (src/sim/gamepad.ts); keys win where both are held. */
  setPad(dx: Axis, dz: Axis, run: boolean): void {
    this.pad = { dx, dz, run };
  }

  /** True while Shift is held: the Player walks faster (WALK_RUN_SCALE). */
  running(): boolean {
    return (this.shift || this.pad.run) && !pauseOpen();
  }

  /** Show the Near_Spot line (visible text) or hide it. */
  setNear(text: string | null): void {
    this.nearLine.hidden = text === null;
    this.nearLine.textContent = text ?? "";
  }

  /** Show the visible result line of the last search, or hide it. */
  setResult(text: string | null): void {
    this.resultLine.hidden = text === null;
    this.resultLine.textContent = text ?? "";
  }

  /** Give the surface the keyboard focus, so the movement and search keys work at once. */
  focus(): void {
    this.element.focus({ preventScroll: true });
  }

  /** Fade the Scene_Panel to night blue (true) or back (false); resolves when the fade is done. */
  fadeTo(on: boolean, instant: boolean): Promise<void> {
    if (this.fadeTimer !== null) clearTimeout(this.fadeTimer);
    this.fade.dataset["on"] = String(on);
    if (instant) return Promise.resolve();
    return new Promise((resolve) => {
      const done = (): void => {
        this.fade.removeEventListener("transitionend", done);
        if (this.fadeTimer !== null) clearTimeout(this.fadeTimer);
        this.fadeTimer = null;
        resolve();
      };
      this.fade.addEventListener("transitionend", done);
      this.fadeTimer = setTimeout(done, FADE_FALLBACK_MS);
    });
  }

  dispose(): void {
    if (active === this) active = null;
    document.removeEventListener("keydown", this.onPageKeyDown);
    if (this.fadeTimer !== null) clearTimeout(this.fadeTimer);
    this.element.removeEventListener("keydown", this.onKeyDown);
    this.element.removeEventListener("keyup", this.onKeyUp);
    this.element.removeEventListener("blur", this.onBlur);
    this.element.removeEventListener("pointerdown", this.onPointerDown);
    this.element.removeEventListener("pointerup", this.onPointerUp);
    this.element.removeEventListener("pointercancel", this.onPointerCancel);
    this.element.remove();
    this.fade.remove();
  }

  /**
   * The page guard: when the keyboard focus has slipped to the page itself (after a click on the
   * background or a closed popup), a walk key must not scroll the page. The key goes to the surface
   * instead, which takes the focus back. Keys on inputs, buttons, links and dialogs are left alone.
   */
  private readonly onPageKeyDown = (event: KeyboardEvent): void => {
    if (pauseOpen() || active !== this || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target;
    if (target instanceof Node && this.element.contains(target)) return;
    const key = event.key.toLowerCase();
    if (!(key in MOVE_KEYS) && !SEARCH_KEYS.has(key) && !NUDGE_KEYS.has(key)) return;
    if (target instanceof Element && target.closest(OWN_KEYS_SELECTOR) !== null) return;
    if (document.querySelector("[role=\"dialog\"],[aria-modal=\"true\"]") !== null) return;
    this.focus();
    this.onKeyDown(event);
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (pauseOpen()) return;
    this.shift = event.shiftKey;
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    const move = MOVE_KEYS[key];
    if (move) {
      event.preventDefault();
      const fresh = !this.down.has(key);
      this.down.add(key);
      this.handlers.onStep({ dx: move[0], dz: move[1] });
      if (fresh) this.handlers.onKeys();
      return;
    }
    if (NUDGE_KEYS.has(key)) {
      event.preventDefault();
      if (!event.repeat) this.handlers.onNudge(key === "q" ? -1 : 1);
      return;
    }
    if (SEARCH_KEYS.has(key)) {
      event.preventDefault();
      if (!event.repeat) this.handlers.onSearch();
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.shift = event.shiftKey;
    const key = event.key.toLowerCase();
    if (this.down.delete(key)) this.handlers.onKeys();
  };

  private readonly onBlur = (): void => {
    this.shift = false;
    if (this.down.size === 0) return;
    this.down.clear();
    this.handlers.onKeys();
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 || pauseOpen()) return;
    this.focus();
    this.press = { x: event.clientX, y: event.clientY, id: event.pointerId };
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const p = this.press;
    this.press = null;
    if (p === null || p.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - p.x, event.clientY - p.y) <= TAP_SLOP_PX) this.handlers.onTap(event.clientX, event.clientY);
  };

  private readonly onPointerCancel = (): void => {
    this.press = null;
  };
}
